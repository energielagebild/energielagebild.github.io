#!/usr/bin/env python3
"""Aktualisiert die Daten des Energie-Lagebilds.

Läuft stündlich in GitHub Actions. Jede Quelle wird einzeln abgefragt; schlägt
eine fehl, bleiben ihre letzten Daten stehen. Nur Standardbibliothek.
"""
import json, math, os, re, sys, html, time
import urllib.request, urllib.error, urllib.parse
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

DATA = os.path.join(os.path.dirname(__file__), "..", "data")
BERLIN = ZoneInfo("Europe/Berlin")
NOW = datetime.now(timezone.utc)
TODAY = NOW.astimezone(BERLIN).date()
UA = {"User-Agent": "energie-lagebild/1.0 (+github pages dashboard)"}
EC = "https://api.energy-charts.info"
START = time.monotonic()
BUDGET = 12 * 60  # Sekunden: danach keine neuen Abfragen mehr, damit der Lauf vor der Zeitgrenze (20 min) speichert, was er schon hat


class Log(list):
    """Schreibt jede Zeile sofort mit Laufzeit ins Protokoll, damit man auch bei einem Abbruch sieht, wo es hing"""
    def append(self, zeile):
        super().append(zeile)
        print(f"{time.monotonic() - START:6.0f} s  {zeile}", flush=True)


log = Log()


def lies(r, frist):
    """Liest die Antwort in Stücken: timeout von urlopen gilt je Paket, eine tröpfelnde Quelle hielte sonst alles auf"""
    ende, teile = time.monotonic() + frist, []
    while True:
        b = r.read1(65536)
        if not b:
            return b"".join(teile)
        teile.append(b)
        if time.monotonic() > ende:
            raise TimeoutError(f"Antwort nach {frist} s noch unvollständig")


STUMM = {}  # Host -> Fehlschläge in Folge ohne Antwort; ab dreien gilt er für diesen Lauf als ausgefallen
LAHM = {}   # Host -> Zeitüberschreitungen im ganzen Lauf; ab fünf ebenso, sonst frisst eine Quelle, die nur manchmal antwortet, das Zeitbudget


def get(url, headers=None, timeout=40, mit_kopf=False):
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    host = urllib.parse.urlsplit(url).netloc
    for attempt in range(3):
        if STUMM.get(host, 0) >= 3 or LAHM.get(host, 0) >= 5:
            raise TimeoutError(f"{host} antwortet nicht, in diesem Lauf übersprungen")
        if time.monotonic() - START > BUDGET:
            raise TimeoutError("Zeitbudget des Laufs aufgebraucht")
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                body = lies(r, 2 * timeout)
            STUMM[host] = 0
            return (body, r.headers) if mit_kopf else body
        except urllib.error.HTTPError as e:
            STUMM[host] = 0
            if e.code != 429 or attempt == 2:
                raise
            time.sleep(8 * (attempt + 1))  # Energy-Charts drosselt bei vielen Abfragen
        except OSError:  # Zeitüberschreitung, keine Verbindung
            STUMM[host] = STUMM.get(host, 0) + 1
            LAHM[host] = LAHM.get(host, 0) + 1
            raise


def getjson(url, headers=None):
    return json.loads(get(url, headers))


def load(name):
    with open(os.path.join(DATA, name + ".json"), encoding="utf-8") as f:
        return json.load(f)


def save(name, obj):
    with open(os.path.join(DATA, name + ".json"), "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def stamp():
    return NOW.replace(microsecond=0).isoformat().replace("+00:00", "Z")


meta = {"updated": stamp(), "sources": {}}
try:
    meta["sources"] = load("meta").get("sources", {})
except Exception:
    pass


def ok(src):
    meta["sources"][src] = {"ok": True, "at": stamp()}
    log.append(f"OK   {src}")


GEHEIM = [w.strip() for k in ("AGSI_KEY", "ENTSOE_TOKEN", "NTP_CLIENT_ID", "NTP_CLIENT_SECRET") if len(w := os.environ.get(k, "")) > 5]


def ohne_schluessel(text):
    """meta.json ist öffentlich. Manche Dienste wiederholen in der Fehlermeldung den Zugangsschlüssel (AGSI am 24. und 28.12.2026)."""
    for w in GEHEIM:
        text = text.replace(w, "***").replace(urllib.parse.quote(w, safe=""), "***")
    return re.sub(r"(?i)((?:api[ _-]?key|token|secret)\W{1,4})[\w.~+/-]{12,}", r"\1***", text)


def fail(src, e):
    prev = meta["sources"].get(src, {})
    text = ohne_schluessel(str(e))
    meta["sources"][src] = {**prev, "ok": False, "error": text[:200], "tried": stamp()}
    log.append(f"FAIL {src}: {text}")


# Das Wetter (Abschnitte 16 bis 17b) steht vorn: Es hängt von nichts ab und braucht nur Sekunden. Am Ende fiel es aus, wenn Energy-Charts
# langsam antwortete und das Zeitbudget schon verbraucht war.

# 16) Wetter für Wind und Sonne: Rasterkarte und Orte aus dem ICON-Modell des Deutschen Wetterdienstes (über Open-Meteo, ohne Schlüssel).
#     Gespeichert werden 30 Stunden, damit der Browser immer den Wert für „jetzt“ findet, auch wenn ein Lauf ausfällt.
#     Das Modell rechnet alle 3 Stunden neu, daher höchstens so oft laden (jeder Punkt zählt bei Open-Meteo als Abruf, 10.000 am Tag frei).
WX_GRID = {"lon0": 5.25, "dlon": .7, "nx": 16, "lat0": 46.9, "dlat": .5, "ny": 18}
WX_ORTE = [("Nordsee", 54.05, 6.6), ("Ostsee", 54.8, 14.0), ("Kiel", 54.32, 10.13), ("Rostock", 54.09, 12.1), ("Hamburg", 53.55, 10.0),
           ("Berlin", 52.52, 13.4), ("Hannover", 52.37, 9.73), ("Dortmund", 51.51, 7.47), ("Kerken", 51.45, 6.43), ("Leipzig", 51.34, 12.37), ("Dresden", 51.05, 13.74),
           ("Aachen", 50.78, 6.08), ("Frankfurt", 50.11, 8.68), ("Nürnberg", 49.45, 11.08), ("Stuttgart", 48.78, 9.18), ("München", 48.14, 11.58),
           ("Freiburg", 48.0, 7.85)]
WX_VARS = {"t": "temperature_2m", "w10": "wind_speed_10m", "w": "wind_speed_120m", "d": "wind_direction_120m",
           "r": "shortwave_radiation_instant", "s": "direct_normal_irradiance_instant"}


def wx_fetch(points):
    out = []
    for i in range(0, len(points), 80):
        part = points[i:i + 80]
        q = {"latitude": ",".join(f"{a:.2f}" for a, _ in part), "longitude": ",".join(f"{o:.2f}" for _, o in part),
             "hourly": ",".join(WX_VARS.values()), "models": "icon_seamless", "wind_speed_unit": "ms", "timeformat": "unixtime",
             "past_hours": 1, "forecast_hours": 30}
        js = getjson("https://api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(q, safe=","))
        out += [p["hourly"] for p in (js if isinstance(js, list) else [js])]
    if len(out) != len(points):
        raise ValueError(f"{len(out)} von {len(points)} Punkten")
    return out


try:
    try:
        alt = load("wetter")
        # Kommt ein Ort neu dazu, wird sofort geladen
        frisch = [o["n"] for o in alt["orte"]] == [n for n, _, _ in WX_ORTE] and NOW.timestamp() - datetime.fromisoformat(alt["stand"].replace("Z", "+00:00")).timestamp() < 2.8 * 3600
    except Exception:
        frisch = False
    if not frisch:
        g = WX_GRID
        pts = [(g["lat0"] + y * g["dlat"], g["lon0"] + x * g["dlon"]) for y in range(g["ny"]) for x in range(g["nx"])]
        res = wx_fetch(pts + [(a, o) for _, a, o in WX_ORTE])
        zeit = res[0]["time"]; N = len(zeit); raster, orte = res[:len(pts)], res[len(pts):]
        if any(v is None for h in res for k in WX_VARS.values() for v in h[k]):
            raise ValueError("Lücken in den Modelldaten")
        # Wind in 0,1 m/s, Richtung in Grad, Strahlung in W/m², Temperatur in 0,1 °C; je Stunde eine Liste über alle Rasterpunkte
        fak = {"w": 10, "d": 1, "r": 1, "t": 10}
        wx = {"stand": stamp(), "quelle": "DWD ICON über Open-Meteo", "t0": zeit[0], "n": N, "raster": g,
              **{k: [[round(h[WX_VARS[k]][i] * f) for h in raster] for i in range(N)] for k, f in fak.items()},
              "orte": [{"n": n, "ll": [o, a], **{k: [round(h[WX_VARS[k]][i], 1 if k in ("t", "w", "w10") else 0) for i in range(N)] for k in WX_VARS}}
                       for (n, a, o), h in zip(WX_ORTE, orte)]}
        with open(os.path.join(DATA, "wetter.json"), "w", encoding="utf-8") as f:
            json.dump(wx, f, ensure_ascii=False, separators=(",", ":"))
        ok("wetter")
except Exception as e:
    fail("wetter", e)

# 17) Wetter in Aachen für die 3D-Modelle Solarpark und Windenergieanlage: ein Punkt, ab heute 0 Uhr (Ortszeit) drei Tage, höchstens stündlich.
#     gti = Einstrahlung auf 20° nach Süden geneigte Module, dni = direkte Sonnenstrahlung senkrecht zur Sonne, w10/w120/w180 = Wind in 10, 120 und 180 m über Grund, p = Luftdruck am Boden.
AC_VARS = {"t": "temperature_2m", "g": "shortwave_radiation_instant", "gti": "global_tilted_irradiance_instant", "dni": "direct_normal_irradiance_instant", "p": "surface_pressure",
           "w10": "wind_speed_10m", "w120": "wind_speed_120m", "w180": "wind_speed_180m", "d": "wind_direction_120m"}
try:
    try:
        alt = load("aachen")
        frisch = all(k in alt for k in AC_VARS) and NOW.timestamp() - datetime.fromisoformat(alt["stand"].replace("Z", "+00:00")).timestamp() < 50 * 60
    except Exception:
        frisch = False
    if not frisch:
        q = {"latitude": 50.78, "longitude": 6.08, "hourly": ",".join(AC_VARS.values()), "models": "icon_seamless", "tilt": 20, "azimuth": 0,
             "wind_speed_unit": "ms", "timeformat": "unixtime", "timezone": "Europe/Berlin", "forecast_days": 3}
        js = getjson("https://api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(q, safe=","))
        h = js["hourly"]; N = len(h["time"])
        if N < 48 or any(v is None for k in AC_VARS.values() for v in h[k]):
            raise ValueError("Lücken in den Modelldaten")
        ac = {"stand": stamp(), "quelle": "DWD ICON über Open-Meteo", "ort": "Aachen", "ll": [6.08, 50.78], "t0": h["time"][0], "n": N,
              **{k: [round(v, 1 if k in ("t", "p", "w10", "w120", "w180") else None) for v in h[n]] for k, n in AC_VARS.items()}}
        with open(os.path.join(DATA, "aachen.json"), "w", encoding="utf-8") as f:
            json.dump(ac, f, ensure_ascii=False, separators=(",", ":"))
        ok("aachen")
except Exception as e:
    fail("aachen", e)

# 17b) Mini-Wetterkarte der Startseite: alle Wetterwerte für Aachen und Kerken (Toms Wunsch, 27.12.2026), ab heute 0 Uhr drei Tage, höchstens stündlich.
#      gef = gefühlte Temperatur, code = Wetterzustand (WMO), tag = 1 bei Tageslicht, h = Luftfeuchte, wo = Bewölkung, n = Niederschlag der letzten Stunde,
#      nw = Niederschlagswahrscheinlichkeit (fehlt in manchen Läufen), w/b/d = Wind, Böen, Richtung in 10 m, r = Globalstrahlung, p = Luftdruck auf Meereshöhe.
SW_ORTE = [("Kerken", 51.45, 6.43), ("Aachen", 50.78, 6.08)]
SW_VARS = {"t": "temperature_2m", "gef": "apparent_temperature", "code": "weather_code", "tag": "is_day", "h": "relative_humidity_2m", "wo": "cloud_cover",
           "n": "precipitation", "nw": "precipitation_probability", "w": "wind_speed_10m", "b": "wind_gusts_10m", "d": "wind_direction_10m",
           "r": "shortwave_radiation_instant", "p": "pressure_msl"}
try:
    try:
        alt = load("startwetter")
        frisch = NOW.timestamp() - datetime.fromisoformat(alt["stand"].replace("Z", "+00:00")).timestamp() < 50 * 60
    except Exception:
        frisch = False
    if not frisch:
        q = {"latitude": ",".join(str(a) for _, a, _ in SW_ORTE), "longitude": ",".join(str(o) for _, _, o in SW_ORTE), "hourly": ",".join(SW_VARS.values()),
             "daily": "sunrise,sunset", "models": "icon_seamless", "wind_speed_unit": "kmh", "timeformat": "unixtime", "timezone": "Europe/Berlin", "forecast_days": 3}
        js = getjson("https://api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(q, safe=","))
        if len(js) != len(SW_ORTE):
            raise ValueError(f"{len(js)} von {len(SW_ORTE)} Orten")
        orte = []
        for (n, a, o), p in zip(SW_ORTE, js):
            h = p["hourly"]
            if len(h["time"]) < 48 or any(v is None for k, x in SW_VARS.items() if k != "nw" for v in h[x][:48]):
                raise ValueError(f"Lücken in den Modelldaten für {n}")
            orte.append({"ort": n, "ll": [o, a], "auf": p["daily"]["sunrise"], "unter": p["daily"]["sunset"],
                         **{k: [None if v is None else round(v, 1) if k in ("t", "gef", "n", "w", "b", "p") else round(v) for v in h[x]] for k, x in SW_VARS.items()}})
        with open(os.path.join(DATA, "startwetter.json"), "w", encoding="utf-8") as f:
            json.dump({"stand": stamp(), "quelle": "DWD ICON über Open-Meteo", "t0": js[0]["hourly"]["time"][0], "n": len(js[0]["hourly"]["time"]), "orte": orte}, f, ensure_ascii=False, separators=(",", ":"))
        ok("startwetter")
except Exception as e:
    fail("startwetter", e)

kenn = load("kennzahlen")


def setk(kid, **kw):
    for r in kenn:
        if r["id"] == kid:
            r.update(kw)
            return
    kenn.append({"id": kid, **kw})


def de_num(v, d=1):
    s = f"{v:,.{d}f}"
    return s.replace(",", "X").replace(".", ",").replace("X", ".")


DE_NAMES = {
    "Wind onshore": ("Wind an Land", "Erneuerbar"), "Wind offshore": ("Wind auf See", "Erneuerbar"),
    "Solar": ("Solar", "Erneuerbar"), "Biomass": ("Biomasse", "Erneuerbar"),
    "Hydro Run-of-River": ("Laufwasser", "Erneuerbar"), "Hydro water reservoir": ("Laufwasser", "Erneuerbar"),
    "Geothermal": ("Biomasse", "Erneuerbar"),
    "Fossil gas": ("Erdgas", "Fossil"), "Fossil brown coal / lignite": ("Braunkohle", "Fossil"),
    "Fossil hard coal": ("Steinkohle", "Fossil"), "Fossil oil": ("Öl & Sonstige", "Sonstige"),
    "Fossil coal-derived gas": ("Öl & Sonstige", "Sonstige"), "Others": ("Öl & Sonstige", "Sonstige"),
    "Waste": ("Müll", "Sonstige"), "Hydro pumped storage": ("Pumpspeicher", "Speicher"),
    "Nuclear": ("Kernkraft", "Fossil"),
}


def mean(xs):
    xs = [x for x in xs if x is not None]
    return sum(xs) / len(xs) if xs else None


def last_valid(xs):
    for x in reversed(xs):
        if x is not None:
            return x
    return None


# 1) Strommix + EE-Anteil heute (Energy-Charts)
SMARD_F = {410: "Load", 1223: "Fossil brown coal / lignite", 4069: "Fossil hard coal", 4071: "Fossil gas",
           4067: "Wind onshore", 1225: "Wind offshore", 4068: "Solar", 4066: "Biomass", 1226: "Hydro Run-of-River",
           1228: "Geothermal", 1227: "Others", 4070: "Hydro pumped storage"}
SMARD_EE = {"Wind onshore", "Wind offshore", "Solar", "Biomass", "Hydro Run-of-River", "Geothermal"}


def tag_unix(d):
    """Mitternacht (Berlin) eines Tages als Unix-Sekunden"""
    return int(datetime(d.year, d.month, d.day, tzinfo=BERLIN).timestamp())


def smard_reihe(f, start, end, gebiet="DE"):
    """Viertelstundenreihe eines SMARD-Filters als {Unix-Sekunden: Wert}. SMARD legt je Woche eine Datei ab.
    None, wenn es die Reihe in diesem Netzgebiet nicht gibt (z. B. Wind auf See bei Amprion)."""
    S = "https://www.smard.de/app/chart_data"
    try:
        idx = getjson(f"{S}/{f}/{gebiet}/index_quarterhour.json")["timestamps"]
    except urllib.error.HTTPError as e:
        if e.code == 404 and gebiet != "DE":
            return None
        raise
    first = [t for t in idx if t <= start * 1000]
    files = ([first[-1]] if first else []) + [t for t in idx if start * 1000 < t < end * 1000]
    m = {}
    for ts in files:
        for ms, v in getjson(f"{S}/{f}/{gebiet}/{f}_{gebiet}_quarterhour_{ts}.json").get("series", []):
            t = ms // 1000
            if start <= t < end and v is not None:
                m[t] = v
    return m


# Meldet ein Übertragungsnetzbetreiber nichts, lässt SMARD die Summe für ganz Deutschland leer (28.12.2026: TenneT, alles ab 04:15 Uhr).
# Dann werden die vier Netzgebiete einzeln addiert. Im fehlenden Gebiet gelten für Last, Wind und Solar die Prognosen vom Vortag, für alles
# andere der letzte gemeldete Wert, höchstens einen Tag lang. Dieselbe Rechnung steht als ergaenzen() in assets/app.js.
SMARD_ZONEN = ["50Hertz", "Amprion", "TenneT", "TransnetBW"]
SMARD_PROG = {"Load": 411, "Wind onshore": 123, "Wind offshore": 3791, "Solar": 125}
SMARD_KERN = ["Load", "Biomass", "Wind onshore", "Solar"]  # ohne diese vier ist eine Viertelstunde nicht vollständig
SMARD_FRISCH = 3 * 3600


def smard_ergaenzen(de, zonen, prog, ab):
    """Füllt Lücken in de ab dem Zeitpunkt ab. Alle Angaben als {Name: {Unix-Sekunden: Wert}}, zonen und prog je Netzgebiet.
    Gibt die geschätzten Stellen als {Gebiet: {Name: erster geschätzter Zeitpunkt}} und den geschätzten Anteil am Wert als {Name: {Unix-Sekunden: Wert}} zurück."""
    ende = {z: min(max(m.get(n) or {0: 0}) for n in ("Load", "Biomass")) for z, m in zonen.items()}
    aktiv = [e for e in ende.values() if e >= max(ende.values()) - SMARD_FRISCH and e > 0]
    if len(aktiv) < 2:
        return {}, {}
    bis, offen, teil = min(aktiv), {}, {}
    for n in de:
        for t in range(ab, bis + 1, 900):
            if t in de[n]:
                continue
            summe, gs, neu = 0.0, 0.0, []
            for z in zonen:
                m = zonen[z].get(n)
                if m is None:
                    continue
                v = m.get(t)
                if v is None:
                    neu.append(z)
                    v = prog[z].get(n, {}).get(t) if n in SMARD_PROG else next((m[u] for u in range(t - 900, t - 86401, -900) if u in m), None)
                if v is None:
                    summe = None
                    break
                summe += v
                if z in neu:
                    gs += max(0, v)
            if summe is None:
                continue
            de[n][t] = summe
            for z in neu:
                offen.setdefault(z, {}).setdefault(n, t)
            if neu:
                teil.setdefault(n, {})[t] = gs
    return offen, teil


def smard_luecken(series, start, end):
    """Prüft, ob in den letzten zwei Tagen etwas fehlt, und ergänzt es aus den Netzgebieten."""
    ab = max(start, tag_unix(TODAY - timedelta(days=2)))
    jetzt = min(end, int(NOW.timestamp()))
    soll = range(ab, jetzt - SMARD_FRISCH, 900)
    if all(t in series[n] for n in SMARD_KERN for t in soll):
        return {}, {}
    zonen, prog = smard_gebiete()
    return smard_ergaenzen(series, zonen, prog, ab)


ZONEN = None


def smard_gebiete():
    """Messwerte und Prognosen der vier Netzgebiete ab vorvorgestern, je Lauf höchstens einmal geladen (rund 130 kleine Dateien, acht gleichzeitig)"""
    global ZONEN
    if ZONEN is None:
        ab, bis = tag_unix(TODAY - timedelta(days=3)), tag_unix(TODAY + timedelta(days=1))
        with ThreadPoolExecutor(8) as pool:
            hol = lambda reihen, z: {n: pool.submit(smard_reihe, f, ab, bis, z) for n, f in reihen}
            ist = {z: hol([(n, f) for f, n in SMARD_F.items()], z) for z in SMARD_ZONEN}
            vor = {z: hol(SMARD_PROG.items(), z) for z in SMARD_ZONEN}
            ZONEN = ({z: {n: a.result() for n, a in m.items()} for z, m in ist.items()},
                     {z: {n: a.result() or {} for n, a in m.items()} for z, m in vor.items()})
    return ZONEN


def smard_mix(start, end):
    """Strommix aus SMARD (Bundesnetzagentur) im Format von Energy-Charts; Werte MWh/15 min -> MW."""
    with ThreadPoolExecutor(6) as pool:
        series = {name: a.result() for name, a in [(name, pool.submit(smard_reihe, f, start, end)) for f, name in SMARD_F.items()]}
    offen, teil = {}, {}
    try:
        offen, teil = smard_luecken(series, start, end)
    except Exception as e:
        fail("smard/netzgebiete", e)
    series = {name: {t: v * 4 for t, v in m.items()} for name, m in series.items()}
    times = sorted({t for m in series.values() for t in m})
    pts = [{"name": n, "data": [m.get(t) for t in times]} for n, m in series.items()]
    load = series.get("Load", {})
    share = []
    for t in times:
        # Ohne Wind oder Solar wäre der Anteil viel zu niedrig, dann lieber keiner
        voll = all(series[n].get(t) is not None for n in SMARD_KERN)
        ee = [series[n].get(t) for n in SMARD_EE if series[n].get(t) is not None]
        share.append(round(sum(ee) / load[t] * 100, 1) if voll and load.get(t) else None)
    pts.append({"name": "Renewable share of load", "data": share})
    return {"unix_seconds": times, "production_types": pts, "geschaetzt": offen,
            "teil": {n: {t: v * 4 for t, v in m.items()} for n, m in teil.items()}}


def last_load_t(pp):
    for p in pp.get("production_types", []):
        if p["name"] == "Load":
            ts = [t for t, v in zip(pp["unix_seconds"], p["data"]) if v is not None]
            return ts[-1] if ts else 0
    return 0


def last_voll_t(pp):
    """Letzter Zeitpunkt, bis zu dem Last, Biomasse, Wind und Solar vorliegen; 0, wenn eines davon ganz fehlt"""
    by = {p["name"]: p["data"] for p in pp.get("production_types", [])}
    return min(max((t for t, v in zip(pp["unix_seconds"], by.get(n, [])) if v is not None), default=0) for n in SMARD_KERN)


SMARD_30 = None


def smard_mix_30():
    """Strommix der letzten 30 Tage und von heute aus SMARD, je Lauf höchstens einmal geladen.
    Ersatz für Ökostrom-Anteil, Heatmap und Mixvergleich, wenn Energy-Charts ausfällt."""
    global SMARD_30
    if SMARD_30 is None:
        SMARD_30 = smard_mix(tag_unix(TODAY - timedelta(days=30)), tag_unix(TODAY + timedelta(days=1)))
    return SMARD_30


def ee_anteil(pp):
    return next((p["data"] for p in pp["production_types"] if p["name"] == "Renewable share of load"), None)


def ec_mix(von, bis):
    """Strommix für Deutschland aus Energy-Charts, von und bis einschließlich. Energy-Charts antwortet bei Störungen
    auch mit Daten, die Tage zu früh enden: fehlen die letzten sechs Stunden, gilt das als Ausfall."""
    pp = getjson(f"{EC}/public_power?country=de&start={von.isoformat()}&end={bis.isoformat()}")
    soll = min(tag_unix(bis + timedelta(days=1)), NOW.timestamp()) - 6 * 3600
    # Der Ökostrom-Anteil kann Tage vor der Last enden (27.12.2026), darum zählt der ältere von beiden
    anteil = [t for t, v in zip(pp["unix_seconds"], ee_anteil(pp) or []) if v is not None]
    ende = min(last_load_t(pp), anteil[-1] if anteil else 0)
    if ende < soll:
        raise ValueError(f"Daten enden schon {datetime.fromtimestamp(ende, BERLIN):%d.%m. %H:%M}")
    return pp


MIX_QUELLE = "Energy-Charts (Fraunhofer ISE)"


def power_today(country):
    """Energy-Charts und SMARD; genommen wird die Quelle mit den neueren Lastwerten."""
    global MIX_QUELLE
    d = TODAY.isoformat()
    cands = []
    try:
        cands.append((getjson(f"{EC}/public_power?country={country}&start={d}&end={d}"), "Energy-Charts (Fraunhofer ISE)"))
    except Exception as e:
        fail("energy-charts/public_power", e)
    try:
        if country != "de":
            raise LookupError("SMARD nur für DE")
        cands.append((smard_mix(tag_unix(TODAY), tag_unix(TODAY + timedelta(days=1))), "SMARD (Bundesnetzagentur)"))
        ok("smard/mix")
    except LookupError:
        pass
    except Exception as e:
        fail("smard/mix", e)
    if not cands:
        raise RuntimeError("keine Quelle für den Strommix")
    ende = last_voll_t if country == "de" else last_load_t  # nicht jedes Land hat Solar oder Biomasse
    pp, MIX_QUELLE = max(cands, key=lambda c: ende(c[0]))
    tl = ende(pp)
    if country == "de" and not tl:
        raise ValueError("Strommix unvollständig: Last, Biomasse, Wind oder Solar fehlt")
    if tl:
        keep = [i for i, t in enumerate(pp["unix_seconds"]) if t <= tl]
        pp = {"unix_seconds": [pp["unix_seconds"][i] for i in keep],
              "production_types": [{"name": p["name"], "data": [p["data"][i] for i in keep]} for p in pp["production_types"]],
              "geschaetzt": pp.get("geschaetzt") or {}, "teil": pp.get("teil") or {}}
    return pp


GROUPS = {
    "wind": ["Wind onshore", "Wind offshore"], "solar": ["Solar"],
    "bio": ["Biomass", "Hydro Run-of-River", "Hydro water reservoir", "Geothermal"],
    "gas": ["Fossil gas"], "kohle": ["Fossil brown coal / lignite", "Fossil hard coal"],
    "rest": ["Fossil oil", "Fossil coal-derived gas", "Others", "Waste", "Hydro pumped storage", "Nuclear"],
    # Unterteilungen für CO₂-Rechnung und Stromfluss (zusätzlich zu den Gruppen oben)
    "bk": ["Fossil brown coal / lignite"], "sk": ["Fossil hard coal"], "oel": ["Fossil oil", "Fossil coal-derived gas"],
    "pump": ["Hydro pumped storage"],
}


def build_series(pp):
    """15-Minuten-Reihe je Gruppe in GW, plus Last."""
    by = {p["name"]: p["data"] for p in pp["production_types"]}
    out = []
    for i, t in enumerate(pp["unix_seconds"]):
        row = {"t": datetime.fromtimestamp(t, BERLIN).strftime("%H:%M")}
        anyv = False
        for g, names in GROUPS.items():
            s = 0.0
            for n in names:
                v = by.get(n, [None] * (i + 1))[i]
                if g == "pump":  # Pumpspeicher beim Laden (negativ)
                    s += min(v or 0, 0)
                elif v is not None and v > 0:
                    s += v; anyv = True
            row[g] = round(s / 1000, 2)
        lv = by.get("Load", [None] * (i + 1))[i]
        row["last"] = round(lv / 1000, 2) if lv is not None else None
        # g: davon geschätzt, weil ein Netzbetreiber nichts gemeldet hat
        gs = {g: sum(pp.get("teil", {}).get(n, {}).get(t, 0) for n in names) for g, names in {**{k: GROUPS[k] for k in ("wind", "solar", "bio", "gas", "kohle", "rest")}, "last": ["Load"]}.items()}
        gs = {g: round(v / 1000, 2) for g, v in gs.items() if v >= 5}
        if gs:
            row["g"] = gs
        if anyv:
            out.append(row)
    return out


try:
    pp = power_today("de")
    agg, share, load_ = {}, None, None
    for pt in pp["production_types"]:
        n = pt["name"]
        if n == "Renewable share of load":
            share = mean(pt["data"]); share_now = last_valid(pt["data"])
        elif n == "Load":
            load_ = mean(pt["data"])
        elif n in DE_NAMES:
            m = mean(pt["data"])
            if m is None or m <= 0:
                continue
            q, g = DE_NAMES[n]
            a = agg.setdefault(q, {"quelle": q, "gw": 0.0, "gruppe": g})
            a["gw"] += m / 1000
    mix = [{**v, "gw": round(v["gw"], 2)} for v in agg.values() if v["gw"] >= 0.05]
    series = build_series(pp)
    if mix:
        ts = pp["unix_seconds"]
        bis = datetime.fromtimestamp(ts[-1], BERLIN).strftime("%H:%M") if ts else ""
        save("strommix", {"stand": stamp(), "zeitraum": f"heute 00:00–{bis} Uhr · {MIX_QUELLE.split(' (')[0]}", "rows": mix, "series": series, "quelle": MIX_QUELLE,
                          "ende": ts[-1] if ts else None, "geschaetzt": pp.get("geschaetzt") or {}})
        if share is not None:
            setk("ee_heute", label="Erneuerbare an der Last heute", wert=round(share, 1), einheit="%",
                 kontext=f"Tagesmittel bis {bis} Uhr · zuletzt {de_num(share_now or share, 0)} %",
                 bewertung="gut" if share >= 50 else "schlecht", quelle=MIX_QUELLE + (", teils geschätzt" if pp.get("geschaetzt") else ", live"),
                 link="https://www.energy-charts.info/charts/power/chart.htm?l=de&c=DE")
        ok("strommix " + MIX_QUELLE)
except Exception as e:
    fail("strommix", e)

# 2) Day-Ahead-Preise (DE-LU) der letzten 14 Tage, dazu morgen, sobald die Auktion veröffentlicht ist (ab etwa 13 Uhr).
#    SMARD zuerst, dort kommen auch die Preise von Energy-Charts her; Energy-Charts springt ein, wenn heute fehlt.
def dayahead(von, bis):
    """Preise je Viertelstunde als {Unix-Sekunden: €/MWh} und der Name der Quelle; von und bis sind Tage, bis einschließlich."""
    t0, t1, h0, h1 = tag_unix(von), tag_unix(bis + timedelta(days=1)), tag_unix(TODAY), tag_unix(TODAY + timedelta(days=1))
    soll = (h1 - h0) // 900
    beste, quelle = {}, None

    def ec_preise():
        pr = getjson(f"{EC}/price?bzn=DE-LU&start={von.isoformat()}&end={bis.isoformat()}")
        return {int(t): p for t, p in zip(pr["unix_seconds"], pr["price"]) if p is not None and t0 <= t < t1}

    heute = lambda m: sum(1 for t in m if h0 <= t < h1)
    for src, name, hole in (("smard/price", "SMARD (Bundesnetzagentur)", lambda: smard_reihe(4169, t0, t1)),
                            ("energy-charts/price", "Energy-Charts (Fraunhofer ISE)", ec_preise)):
        try:
            m = hole()
            if not heute(m):
                raise ValueError("keine Preise für heute")
            ok(src)
            if heute(m) > heute(beste):
                beste, quelle = m, name
            if heute(m) >= soll:
                break
        except Exception as e:
            fail(src, e)
    if not beste:
        raise RuntimeError("keine Quelle für den Day-Ahead-Preis")
    return beste, quelle


DA, DA_QUELLE = {}, None
try:
    DA, DA_QUELLE = dayahead(TODAY - timedelta(days=13), TODAY + timedelta(days=1))

    def preis_rows(tag):
        return [{"zeit": datetime.fromtimestamp(t, BERLIN).strftime("%H:%M"), "preis": DA[t]}
                for t in sorted(DA) if tag_unix(tag) <= t < tag_unix(tag + timedelta(days=1))]

    rows, morgen = preis_rows(TODAY), preis_rows(TODAY + timedelta(days=1))
    ps = [r["preis"] for r in rows]
    # "morgen" übernimmt die Website nach Mitternacht, bis der erste Datenlauf des Tages durch ist
    save("dayahead", {"stand": stamp(), "datum": TODAY.isoformat(), "quelle": DA_QUELLE, "rows": rows,
                      "morgen": {"datum": (TODAY + timedelta(days=1)).isoformat(), "rows": morgen} if len(morgen) >= 23 else None})
    setk("boerse", label="Börsenstrompreis heute (Day-Ahead)", wert=round(sum(ps) / len(ps), 2), einheit="€/MWh",
         kontext=f"Spanne {de_num(min(ps),0)}–{de_num(max(ps),0)} €/MWh", bewertung="neutral",
         quelle=f"{DA_QUELLE}, DE-LU, {TODAY.strftime('%d.%m.%Y')}",
         link="https://www.smard.de/home/marktdaten" if DA_QUELLE.startswith("SMARD") else "https://www.energy-charts.info/charts/price_spot_market/chart.htm?l=de&c=DE")
    log.append(f"  Day-Ahead {DA_QUELLE}: {len(DA)} Werte, heute {len(rows)}, morgen {len(morgen)}")
except Exception as e:
    log.append(f"FAIL Day-Ahead: {e}")

# 2b) Gemessene Leistung einzelner Kraftwerksblöcke für den Knopf „Aktuelle Last“ (assets/kraftwerk-last.js). Betreiber müssen sie erst
# fünf Tage nach dem Betrieb melden. Ob der Wert noch als aktuell gilt, entscheidet die Seite. Nummern: productionId je Block aus
# https://www.smard.de/app/power_plant_data/power_plant_metadata.json, Name dort = Block in kraftwerk-last.js (BLOECKE)
SMARD_BLOECKE = {"gas": 4030, "kohle": 970}  # Lausward Block Fortuna, Niederaußem Block K, beide im Netzgebiet Amprion
try:
    bl = {}
    for name, f in SMARD_BLOECKE.items():
        m = smard_reihe(f, tag_unix(TODAY - timedelta(days=14)), tag_unix(TODAY + timedelta(days=1)), "Amprion")
        if not m:
            raise ValueError(f"keine Messwerte für {name}")
        t = max(m)
        bl[name] = {"von": t, "bis": t + 900, "mw": round(m[t] * 4, 1)}  # MWh je Viertelstunde -> MW
    save("bloecke", {"stand": stamp(), "quelle": "SMARD (Bundesnetzagentur)", "bloecke": bl})
    ok("smard/bloecke")
except Exception as e:
    fail("smard/bloecke", e)

# 3) EE-Anteil, letzte 30 Tage
try:
    rows = []
    for yr in sorted({TODAY.year, (TODAY - timedelta(days=31)).year}):
        r = getjson(f"{EC}/ren_share_daily_avg?country=de&year={yr}")
        days, vals = r.get("days", []), r.get("data", [])
        for dd, v in zip(days, vals):
            if v is None:
                continue
            if isinstance(dd, (int, float)):
                dt = datetime.fromtimestamp(dd, BERLIN).date()
            else:
                m = re.match(r"(\d{2})\.(\d{2})\.(\d{4})", str(dd))
                if not m:
                    continue
                dt = datetime(int(m[3]), int(m[2]), int(m[1])).date()
            if TODAY - timedelta(days=30) <= dt < TODAY:
                rows.append({"datum": dt.isoformat(), "anteil": round(v, 1)})
    rows = sorted({r["datum"]: r for r in rows}.values(), key=lambda r: r["datum"])
    if rows and rows[-1]["datum"] < (TODAY - timedelta(days=1)).isoformat():
        raise ValueError(f"Daten enden schon am {rows[-1]['datum']}")
    if len(rows) >= 7:
        save("ee30", {"stand": stamp(), "quelle": "Energy-Charts (Fraunhofer ISE)", "rows": rows})
        ok("energy-charts/ren_share_daily_avg")
    else:
        raise ValueError(f"nur {len(rows)} Tage")
except Exception as e:
    fail("energy-charts/ren_share_daily_avg", e)
    try:  # Ersatz: Tagesmittel aus den Viertelstundenwerten von SMARD
        pp = smard_mix_30()
        tage = {}
        for t, v in zip(pp["unix_seconds"], ee_anteil(pp)):
            if v is not None:
                tage.setdefault(datetime.fromtimestamp(t, BERLIN).date(), []).append(v)
        rows = [{"datum": d.isoformat(), "anteil": round(mean(v), 1)} for d, v in sorted(tage.items()) if d < TODAY and len(v) >= 88]
        if len(rows) < 7:
            raise ValueError(f"nur {len(rows)} Tage")
        save("ee30", {"stand": stamp(), "quelle": "SMARD (Bundesnetzagentur)", "rows": rows})
        ok("smard/ee30")
    except Exception as e2:
        fail("smard/ee30", e2)

# 3b) Stromerzeugung des Jahres je Gruppe aus den Tageswerten von SMARD, für das Jahresmittel der CO₂-Uhr. Die Emissionsfaktoren stehen in app.js (EF).
#     Bis Anfang Februar gilt noch das Vorjahr, ein Mittel aus wenigen Wintertagen sagt nichts über ein Jahr. Höchstens einmal am Tag geladen.
def strom_jahr(jahr):
    keys = {n: g for g in ("wind", "solar", "bio", "gas", "kohle", "rest") for n in GROUPS[g]}
    filter_ = {f: n for f, n in SMARD_F.items() if n != "Load"}
    ms = tag_unix(datetime(jahr, 1, 1)) * 1000
    tage = {}
    for f in filter_:
        for t, v in getjson(f"https://www.smard.de/app/chart_data/{f}/DE/{f}_DE_day_{ms}.json")["series"]:
            d = datetime.fromtimestamp(t / 1000, BERLIN).date()
            if v is not None and d.year == jahr and d < TODAY:
                tage.setdefault(d, {})[f] = v
    voll = sorted(d for d, w in tage.items() if len(w) == len(filter_))
    soll = min(TODAY, datetime(jahr + 1, 1, 1).date()) - datetime(jahr, 1, 1).date()
    if len(voll) < soll.days * .95:  # einzelne Tage dürfen fehlen, wenn ein Netzbetreiber nichts meldet
        raise ValueError(f"nur {len(voll)} von {soll.days} Tagen vollständig")
    twh = dict.fromkeys([*dict.fromkeys(keys.values()), "bk", "sk"], 0.0)
    for d in voll:
        for f, n in filter_.items():
            v = tage[d][f] / 1e6
            twh[keys[n]] += v
            if n in GROUPS["bk"] + GROUPS["sk"]:
                twh["bk" if n in GROUPS["bk"] else "sk"] += v
    return {"jahr": jahr, "bis": voll[-1].isoformat(), "tage": len(voll), "twh": {k: round(v, 3) for k, v in twh.items()}}


try:
    try:
        alt = load("stromjahr")
    except Exception:
        alt = {}
    if alt.get("geprueft") != TODAY.isoformat():
        save("stromjahr", {"geprueft": TODAY.isoformat(), "quelle": "SMARD (Bundesnetzagentur)", **strom_jahr((TODAY - timedelta(days=32)).year)})
    ok("smard/stromjahr")
except Exception as e:
    fail("smard/stromjahr", e)

# 4) Europa live: EE-Anteil an der Last heute je Land
EU = [("de", "Deutschland"), ("fr", "Frankreich"), ("es", "Spanien"), ("it", "Italien"), ("pl", "Polen"),
      ("nl", "Niederlande"), ("at", "Österreich"), ("se", "Schweden"), ("no", "Norwegen"),
      ("ch", "Schweiz"), ("be", "Belgien"), ("cz", "Tschechien"), ("pt", "Portugal"),
      ("dk", "Dänemark"), ("fi", "Finnland"), ("hu", "Ungarn"), ("gr", "Griechenland"), ("ro", "Rumänien"),
      ("ie", "Irland"), ("sk", "Slowakei"), ("si", "Slowenien"), ("hr", "Kroatien"), ("bg", "Bulgarien"),
      ("ee", "Estland"), ("lt", "Litauen"), ("lv", "Lettland")]
try:
    out, fehlt = [], 0
    for code, name in EU:
        if fehlt >= 5:  # Energy-Charts ist gestört: die übrigen Länder kosten sonst fünf Minuten, die den Kursen und Grenzflüssen fehlen
            log.append("  europa: fünf Länder hintereinander ohne Daten, Rest übersprungen")
            break
        try:
            time.sleep(2.5)
            pp = power_today(code)
            fehlt = 0
            sh = next((mean(p["data"]) for p in pp["production_types"] if p["name"] == "Renewable share of load"), None)
            if sh is not None:
                out.append({"land": name, "code": code.upper(), "anteil": round(sh, 1)})
        except Exception as e:
            fehlt += 1
            log.append(f"  europa {code}: {e}")
    if len(out) >= 5:
        save("europa", {"stand": stamp(), "rows": sorted(out, key=lambda r: -r["anteil"])})
        ok("energy-charts/europa")
    else:
        raise ValueError(f"nur {len(out)} Länder")
except Exception as e:
    fail("energy-charts/europa", e)

# 5) Gasspeicher (GIE AGSI+). Ohne Schlüssel versucht, mit Secret AGSI_KEY zuverlässig.
try:
    h = {"x-key": os.environ["AGSI_KEY"]} if os.environ.get("AGSI_KEY") else {}
    res = {}
    for key, url in [("gas_de", "https://agsi.gie.eu/api?country=DE&size=2"), ("gas_eu", "https://agsi.gie.eu/api?type=eu&size=2")]:
        raw = get(url, h)
        j = json.loads(raw)
        if not j.get("data"):
            raise ValueError("leere Antwort: " + raw[:160].decode("utf-8", "replace"))
        d0 = j["data"][0]
        full = float(d0["full"])
        trend = float(d0.get("trend") or 0)
        res[key] = (full, trend, d0["gasDayStart"])
    for key, (full, trend, day) in res.items():
        dd = datetime.fromisoformat(day).strftime("%d.%m.%Y")
        setk(key, wert=round(full, 2), kontext=f"Tagesveränderung {'+' if trend>=0 else ''}{de_num(trend,2)} Pp.",
             bewertung="gut" if full >= 60 else "schlecht", quelle=f"GIE AGSI+, Gastag {dd}", link="https://agsi.gie.eu/")
    ok("agsi")
except Exception as e:
    fail("agsi", e)

# 6) Brent und TTF (Yahoo Finance, Frontmonat-Futures)
def yahoo(sym):
    j = getjson(f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?range=1mo&interval=1d")
    r = j["chart"]["result"][0]
    closes = [c for c in r["indicators"]["quote"][0]["close"] if c is not None]
    return r["meta"].get("regularMarketPrice") or closes[-1], closes[0], datetime.fromtimestamp(r["meta"]["regularMarketTime"], BERLIN)

for sym, kid, unit, lab in [("BZ=F", "brent", "$/bbl", "Ölpreis Brent"), ("TTF=F", "ttf", "€/MWh", "Gaspreis TTF (Frontmonat)")]:
    try:
        last, first, at = yahoo(sym)
        ch = (last / first - 1) * 100
        setk(kid, label=lab, wert=round(last, 2), einheit=unit, kontext=f"{'+' if ch>=0 else ''}{de_num(ch,1)} % in 30 Tagen",
             bewertung="schlecht" if ch > 5 else ("gut" if ch < -5 else "neutral"),
             quelle=f"ICE Future via Yahoo Finance, {at.strftime('%d.%m.%Y %H:%M')}", link=f"https://finance.yahoo.com/quote/{sym}")
        ok(f"yahoo/{sym}")
    except Exception as e:
        fail(f"yahoo/{sym}", e)

save("kennzahlen", kenn)

# 7) News aus RSS-Feeds
FEEDS = [
    ("https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml", "tagesschau", "Deutschland", True),
    ("https://www.tagesschau.de/wirtschaft/index~rss2.xml", "tagesschau", "Deutschland", True),
    ("https://www.pv-magazine.de/feed/", "pv magazine", "Deutschland", False),
    ("https://www.heise.de/rss/heise-atom.xml", "heise", "Deutschland", True),
    ("https://www.cleanenergywire.org/rss.xml", "Clean Energy Wire", "Europa", False),
    ("https://www.carbonbrief.org/feed/", "Carbon Brief", "Welt", False),
    ("https://oilprice.com/rss/main", "OilPrice.com", "Welt", True),
    # Industrie: Meldungen der großen Energieunternehmen über die Google-News-Suche (deutsch und international)
    ("https://news.google.com/rss/search?q=" + urllib.parse.quote('RWE OR EnBW OR Uniper OR "E.ON" OR Amprion OR TenneT OR 50Hertz OR TransnetBW OR "Siemens Energy" OR SEFE OR Vattenfall OR Ørsted OR Equinor when:7d') + "&hl=de&gl=DE&ceid=DE:de", "Google News", "Industrie", False),
    ("https://news.google.com/rss/search?q=" + urllib.parse.quote('ExxonMobil OR Shell OR BP OR Chevron OR TotalEnergies OR "Saudi Aramco" OR Equinor energy when:7d') + "&hl=en-US&gl=US&ceid=US:en", "Google News", "Industrie", False),
]
# Pressemeldungen direkt vom Herausgeber. Gezeigt wird nur, was presse_wert() für wichtig hält.
PRESSE = [
    ("https://www.bundesnetzagentur.de/SiteGlobals/Functions/RSSFeed/DE/RSSNewsfeed/RSSNewsfeed_Pressemitteilungen.xml", "Bundesnetzagentur", "Deutschland"),
    ("https://www.bundeswirtschaftsministerium.de/SiteGlobals/BMWI/Functions/RSSFeed/DE/RSSFeed-Pressemitteilung.xml", "Bundeswirtschaftsministerium", "Deutschland"),
    ("https://www.umweltbundesamt.de/rss/presse", "Umweltbundesamt", "Deutschland"),
    ("https://www.entsoe.eu/rss/news.xml", "ENTSO-E", "Europa"),
    ("https://www.presseportal.de/rss/pm_108695.rss2?langid=1", "E.ON", "Industrie"),
    ("https://www.presseportal.de/rss/pm_141412.rss2?langid=1", "TransnetBW", "Industrie"),
    ("https://www.presseportal.de/rss/pm_159634.rss2?langid=1", "en2x", "Industrie"),
    ("https://www.presseportal.de/rss/pm_51135.rss2?langid=1", "BEE", "Industrie"),
]
# Ohne eigenen Feed: Google-News-Suche nur im Pressebereich der Website (ohne Pfad kämen vor allem Stellenanzeigen und Ratgeber).
# TenneT, 50Hertz, EnBW, SEFE und Siemens Energy sind so nicht auffindbar, sie kommen nur über die Industrie-Suche in FEEDS.
PRESSEBEREICH = {
    "RWE": "site:rwe.com/presse", "Amprion": "site:amprion.net/Presse", "Vattenfall": "site:group.vattenfall.com/de/newsroom", "LEAG": "site:leag.de/de/news",
    "Uniper": "site:www.uniper.energy intitle:Uniper", "BDEW": "site:bdew.de/presse", "VKU": "site:vku.de/presse", "BSW-Solar": f"site:solarwirtschaft.de/{TODAY.year}",
}
PRESSE += [("https://news.google.com/rss/search?q=" + urllib.parse.quote(q + " when:10d") + "&hl=de&gl=DE&ceid=DE:de", n, "Industrie") for n, q in PRESSEBEREICH.items()]
# Forschungsinstitute melden sich seltener und selten mit Ereignissen wie Bau oder Auktion. Darum gelten bei ihnen 30 statt 10 Tage,
# jede Meldung zu Energie zählt (forschung_passt), und sie haben eigene Plätze neben PRESSE_GESAMT.
# Mit Zeitangabe lässt Google immer wieder Treffer aus, ohne sie endet die Liste bei 100 Treffern. Darum beide Suchen, das Alter wird erst hier geprüft.
FORSCHUNG = {"Fraunhofer ISE": "site:ise.fraunhofer.de/de/presse-und-medien", "Fraunhofer IEG": "site:ieg.fraunhofer.de/de/presse"}
PRESSE += [("https://news.google.com/rss/search?q=" + urllib.parse.quote(q + zeit) + "&hl=de&gl=DE&ceid=DE:de", n, "Deutschland") for n, q in FORSCHUNG.items() for zeit in (" when:90d", "")]
# Websites der Unternehmen selbst: Treffer der Industrie-Suche von dort müssen ebenfalls wichtig sein
HAEUSER = {
    "rwe.com": "RWE", "enbw.com": "EnBW", "eon.com": "E.ON", "uniper.energy": "Uniper", "vattenfall.com": "Vattenfall", "vattenfall.de": "Vattenfall", "sefe.eu": "SEFE",
    "siemens-energy.com": "Siemens Energy", "amprion.net": "Amprion", "tennet.eu": "TenneT", "50hertz.com": "50Hertz", "transnetbw.de": "TransnetBW",
}
PRESSE_JE_HAUS, PRESSE_GESAMT = 3, 10
KEYWORDS = re.compile(r"energ|strom|erdgas|gaspreis|gasspeicher|heizöl|ölpreis|\boil\b|crude|opec|\bgas\b|lng|windkraft|windenerg|offshore|solar|photovolt|kohle|coal|atomkraft|nuclear|kraftwerk|stromnetz|\bgrid\b|power|wärmepumpe|heizung|co2|emission|wasserstoff|hydrogen|batterie|battery|refiner|pipeline|electric", re.I)

# Sport heraushalten: „RWE“ ist auch Rot-Weiss Essen, „Shell Energy Stadium“ ein Fußballstadion.
SPORT_TITEL = re.compile(r"rot[- ]wei(?:ss|ß)|fu(?:ss|ß)ball|bundesliga|regionalliga|\b[1-4]\. liga|\bliga\b|dfb|pokalspiel|spieltag|hinrunde|rückrunde|"
                         r"hafenstra(?:ss|ß)e|\btrainer|\btorwart|\btorjäger|\bstürmer|\bmittelfeld|\bverteidiger\b|\bauswärtsspiel|\bheimspiel|\bheimsieg|\btransfer(?:markt|gerücht)|"
                         r"\bpyro(?:technik|show|-|\b)|stadium|\bstadion|\bsoccer|\bfootball|\bfc\b|\bmsv\b|\bvfl\b|\bbvb\b|\bbasketball|\bhandball|\beishockey|doubleheader", re.I)
SPORT_QUELLE = re.compile(r"kicker|(?<!tran)sport|transfermarkt|liga[- ]?drei|liga3|fu(?:ss|ß)ball|\bfc\b|soccer|football|\b11 ?freunde|goal\.com|onefootball", re.I)


def ist_sport(titel, quelle=""):
    return bool(SPORT_TITEL.search(titel) or SPORT_QUELLE.search(quelle))


# Wichtig ist eine Pressemeldung, wenn sie ein Ereignis (Bau, Genehmigung, Verkauf, Zahlen) oder ein Thema der Versorgung im Titel trägt.
PRESSE_NIE = re.compile(r"\([mwfdx](?:\s*/\s*[mwfdxž]){1,2}\)|\b[dmwf]/[dmwf]/[dmwfx]\b|stellendetails|\bjobs?\b|jobboard|werkstudent|praktik|\bvergleich\b|im überblick|\bihre?n?\b.*(?:kosten|rechnung)|berufung|warnung vor|"
                        r"sponsor|trikot|gewinnspiel|wettbewerb für|preisträger|auszeichnung|ausgezeichnet|\baward|jubiläum|ausbildung|azubi|karriere|girls.?day|spende|ehrenamt|\bmesse\b|"
                        r"webinar|podcast|interview|einladung|terminhinweis|pressetermin|save the date|tag der offenen|nachhaltigkeitsbericht|newsletter|ratgeber|\btipps?\b|so sparen|\bapp\b|"
                        r"neuer? (?:geschäftsführer|vorstand|pressesprecher|aufsichtsrat)|(?:mitglied|wechsel|verstärkung) (?:der|des|in der|im) (?:geschäftsführung|vorstand)|aufsichtsrat(?:s|smitglied)?\b|"
                        r"\b(?:vacancy|vacancies|webinar|workshop|register now)\b", re.I)
PRESSE_EREIGNIS = re.compile(r"in betrieb|inbetriebnahme|baustart|baubeginn|spatenstich|fertiggestellt|schließt .*\bab\b|leitungsbau|gleichstrom|genehmig|planfeststell|teilbeschluss|beschlie(?:ß|ss)t|festlegung|"
                             r"zuschl(?:a|ä)g|ausschreibung|auktion|stilllegung|stillgelegt|abschaltung|vom netz|übernahme|übernimmt|\bkauft|verkauf|erwirbt|anteile an|beteiligt sich|installiert|tunnelbau|investi|grünes licht|"
                             r"insolvenz|stellenabbau|großauftrag|quartal|halbjahr|geschäftsjahr|jahreszahlen|prognose|rekord|klage|urteil|sabotage|störung|"
                             r"\b(?:acquisition|acquires|divest|commission(?:ed|ing)|approv|auction|outage|incident|blackout|record)", re.I)
PRESSE_THEMA = re.compile(r"versorgungssicherheit|stromversorgung|gasversorgung|strompreis|gaspreis|kraftstoffpreis|spritpreis|netzentgelt|netzausbau|netzanschl|netzpaket|netzreserve|netzverstärkung|redispatch|gasspeicher|"
                          r"kraftwerksstrategie|kraftwerkssicherheit|kapazitätsmarkt|kohleausstieg|\beeg\b|\benwg\b|gebäudeenergiegesetz|gebäudemodernisierungsgesetz|wärmeplanung|energiewende-monitoring|"
                          r"emissionshandel|co[2₂]-preis|treibhausgas|emissionen|wasserstoff-?(?:kern)?netz|stromsteuer|umlage|\bkwkg|stromvkg|\bagnes\b|wasserstoffhochlauf|freifläche|preisdeckel|monitoringbericht|erneuerbare energien wachsen|grüner strom|großbatterie|batteriespeicher|"
                          r"\b(?:security of supply|energy security|adequacy|grid connection|grids package|winter outlook|summer outlook|tyndp|bidding zone|electricity prices?)\b", re.I)
PRESSE_MENGE = re.compile(r"\d[\d.,]*\s*(?:mw|gw|megawatt|gigawatt|gwh|twh|kilovolt|kv|mrd|milliarden?|billion)\b", re.I)


def presse_wert(titel, teaser="", behoerde=False):
    """Punkte für die Wichtigkeit einer Pressemeldung; ab 2 kommt sie in die Nachrichten.
    Behörden schreiben auch über Post, Abfall oder Mittelstand, bei ihnen muss es zusätzlich um Energie gehen."""
    if PRESSE_NIE.search(titel) or (behoerde and not (KEYWORDS.search(titel + " " + teaser[:200]) or PRESSE_THEMA.search(titel))):
        return 0
    return 2 * bool(PRESSE_EREIGNIS.search(titel)) + 2 * bool(PRESSE_THEMA.search(titel)) + bool(PRESSE_MENGE.search(titel)) + bool(PRESSE_MENGE.search(teaser))


FORSCHUNG_THEMA = re.compile(r"geotherm|thermie|wärme|grubenwasser|elektrolys|\bh2|biomethan|biogas|klimaneutral|bidirektional|wechselrichter|ladeinfra|speicher|brennstoffzell|perowskit|\bnetz", re.I)


def forschung_passt(titel):
    """Meldung eines Instituts: Energiethema und ein ganzer Titel (kurze Titel sind Projekt- und Übersichtsseiten)"""
    return len(titel.split()) >= 5 and not PRESSE_NIE.search(titel) and bool(KEYWORDS.search(titel) or PRESSE_THEMA.search(titel) or FORSCHUNG_THEMA.search(titel))


def haus(adresse):
    """Name des Unternehmens oder Verbands, dem die Website gehört, sonst None"""
    host = (urllib.parse.urlsplit(adresse or "").hostname or "").lower()
    return next((n for d, n in HAEUSER.items() if host == d or host.endswith("." + d)), None)


def titel_kern(t):
    """Dieselbe Meldung kommt oft über zwei Wege: Titel ohne Zeichen und Groß/Klein vergleichen"""
    return re.sub(r"[^a-z0-9äöüß]+", "", t.lower())[:90]


def clean_text(raw, limit=420):
    """Teasertext aus dem Feed: HTML entfernen, an Satzgrenze kürzen."""
    t = html.unescape(re.sub(r"<[^>]+>", " ", raw or ""))
    t = re.sub(r"\s+", " ", t).strip()
    t = re.sub(r"(The post|Der Beitrag) .* (appeared first on|erschien zuerst auf) .*$", "", t).strip()
    t = re.sub(r"\s*(Continue reading|Weiterlesen|mehr|\[…\]|\[\.\.\.\])\s*$", "", t).strip()
    if len(t) <= limit:
        return t
    cut = t[:limit]
    end = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    return (cut[:end + 1] if end > 120 else cut.rsplit(" ", 1)[0] + " …").strip()


EN_WORDS = re.compile(r"\b(the|and|of|to|in|for|is|are|with|on|as|by|from|that|will|has|its)\b", re.I)
DE_WORDS = re.compile(r"\b(der|die|das|den|dem|des|ein|eine|einen|einer|und|oder|von|vom|zu|zum|zur|im|am|auf|aus|bei|mit|nach|gegen|wegen|ist|sind|wird|werden|nicht|mehr|als|wie|sich|baut|will)\b", re.I)
def looks_english(t):
    words = re.findall(r"[A-Za-zÄÖÜäöüß]+", t)
    if len(words) < 3 or re.search(r"[äöüß]", t):
        return False
    # Knappe Schlagzeilen kommen oft ohne Füllwörter aus ("Shell Ditches More Renewable Energy Assets"): dann entscheidet, ob ein deutsches Wort vorkommt
    return len(EN_WORDS.findall(t)) / len(words) > 0.08 or (len(words) >= 5 and not DE_WORDS.search(t))

TR_STATE = {"google_aus": False}

def translate(text):
    """Übersetzt Englisch → Deutsch. Erst der freie Google-Endpunkt (mit kurzem Warten bei 429),
    sonst MyMemory (frei, ohne Schlüssel). Wirft, wenn beides scheitert."""
    from urllib.parse import quote
    text = text[:1800]
    if not TR_STATE["google_aus"]:
        for warte in (0, 4, 12):
            time.sleep(warte)
            try:
                js = json.loads(get("https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=de&dt=t&q=" + quote(text), timeout=20))
                out = "".join(seg[0] for seg in js[0] if seg and seg[0]).strip()
                if out:
                    return out
            except Exception as e:
                if "429" not in str(e):
                    break
        TR_STATE["google_aus"] = True  # in diesem Lauf nicht weiter probieren
    # MyMemory: höchstens 500 Zeichen je Anfrage, daher satzweise bündeln
    teile, cur = [], ""
    for satz in re.split(r"(?<=[.!?])\s+", text):
        if len(cur) + len(satz) > 480 and cur:
            teile.append(cur); cur = ""
        cur = (cur + " " + satz).strip()
    if cur:
        teile.append(cur)
    out = []
    for t in teile:
        js = json.loads(get("https://api.mymemory.translated.net/get?langpair=en|de&q=" + quote(t[:500]), timeout=20))
        tt = ((js or {}).get("responseData") or {}).get("translatedText") or ""
        if not tt or js.get("responseStatus") not in (200, "200") or "MYMEMORY WARNING" in tt.upper():
            raise ValueError(f"MyMemory: {js.get('responseStatus')} {tt[:60]}")
        out.append(html.unescape(tt))
        time.sleep(0.3)
    return " ".join(out).strip()

def parse_date(s):
    from email.utils import parsedate_to_datetime
    try:
        return parsedate_to_datetime(s).astimezone(timezone.utc)
    except Exception:
        try:
            return datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(timezone.utc)
        except Exception:
            return None


try:
    old = load("news")
    old = old.get("rows", old) if isinstance(old, dict) else old
except Exception:
    old = []
old_by_url = {r.get("url"): r for r in old if isinstance(r, dict)}
items, feeds_ok, presse = [], 0, []
for url, name, region, needs_filter in FEEDS + [(u, n, r, None) for u, n, r in PRESSE]:
    ist_presse = needs_filter is None
    try:
        root = ET.fromstring(get(url))
        ns = {"a": "http://www.w3.org/2005/Atom"}
        entries = root.findall(".//item") or root.findall(".//a:entry", ns)
        n = 0
        for it in entries:
            title = (it.findtext("title") or it.findtext("a:title", namespaces=ns) or "").strip()
            link = (it.findtext("link") or "").strip()
            if not link:
                le = it.find("a:link", ns)
                link = le.get("href") if le is not None else ""
            if link:
                link = urllib.parse.urljoin(url, link)
            date = parse_date(it.findtext("pubDate") or it.findtext("a:updated", namespaces=ns) or "")
            if not date and (m := re.search(r"/(20\d\d)(\d\d)(\d\d)_", link)):
                # Die Bundesnetzagentur nennt das Datum nur in der Adresse: …/20261223_Agnes.html
                date = parse_date(f"{m[1]}-{m[2]}-{m[3]}T00:00:00" + NOW.astimezone(BERLIN).strftime("%z"))
            if not title or not link.startswith("http") or not date:
                continue
            CE = "{http://purl.org/rss/1.0/modules/content/}encoded"
            desc = it.findtext("description") or it.findtext("a:summary", namespaces=ns) or it.findtext(CE) or it.findtext("a:content", namespaces=ns) or ""
            teaser = clean_text(desc)
            if needs_filter and not KEYWORDS.search(title + " " + teaser[:200]):
                continue
            if NOW - date > timedelta(days=30 if name in FORSCHUNG else 10):
                continue
            quelle, titel = name, re.sub("[\u00ad\u200b]", "", html.unescape(re.sub(r"<[^>]+>", "", title)))
            src = (it.findtext("source") or "").strip()
            if "news.google.com" in url:
                # Titel endet mit " - Quelle", der Teaser wiederholt nur Links
                if src:
                    quelle = name if ist_presse else src
                    titel = re.sub(r"\s+[-–]\s+" + re.escape(src) + r"\s*$", "", titel)
                teaser = ""
            if ist_sport(titel, quelle):
                continue
            if ist_presse:
                # Presseportal stellt dem Text Absender, Titel und "Berlin, 23. Dezember 2026 -" voran
                teaser = re.sub(r"^.{0,80}?" + re.escape(titel) + r"\s*(?:[A-ZÄÖÜ][^,–]{1,30}, \d[^–-]{4,20}[–-]\s*)?", "", teaser)
            eigen, se = None, it.find("source")
            if name == "Google News" and se is not None:
                eigen = haus(se.get("url"))
            elif "news.google.com" in url and (se is None or (urllib.parse.urlsplit(se.get("url") or "").hostname or "-").removeprefix("www.") not in urllib.parse.unquote(url)):
                continue  # Treffer stammt nicht von der gesuchten Website
            row = {"datum": date.astimezone(BERLIN).date().isoformat(), "ts": date.isoformat(),
                   "titel": titel, "region": region, "quelle": eigen or quelle, "url": re.sub(r"^http://", "https://", link) if ist_presse else link, "teaser": teaser}
            if ist_presse and re.match(r"[-–]\s", titel):
                continue  # Google kennt nur den Namen der Website, keinen Titel
            if ist_presse or eigen:
                wert = 2 * forschung_passt(titel) if name in FORSCHUNG else presse_wert(titel, teaser, region == "Deutschland")
                if wert < 2:
                    continue
                if ist_presse:
                    presse.append((wert + (region == "Deutschland"), {**row, "art": "presse"}))  # Behörden vor Unternehmen
                    n += 1
                    continue
            items.append(row)
            n += 1
            if n >= 6 and not ist_presse:
                break
        feeds_ok += 1
        log.append(f"  feed {name}: {n}")
    except Exception as e:
        # Fällt ein Feed aus (Google News antwortet GitHub zeitweise mit 503), bleiben seine letzten Meldungen stehen, bis sie zu alt sind
        frist = timedelta(days=30 if name in FORSCHUNG else 10)
        alt = [r for r in old if isinstance(r, dict) and (r.get("art") == "presse") == ist_presse
               and (r.get("region") == "Industrie" if name == "Google News" else r.get("quelle") == name)
               and NOW - (parse_date(r.get("ts") or "") or NOW - frist * 2) <= frist]
        if ist_presse:
            presse += [(max(2, presse_wert(r["titel"], r.get("teaser") or "", region == "Deutschland")), r) for r in alt]
        else:
            items += alt
        log.append(f"  feed {name}: {e}, {len(alt)} frühere Meldungen behalten")
# Google findet die Meldungen der Institute nicht bei jeder Abfrage: bereits gezeigte bleiben, bis sie 30 Tage alt sind
presse += [(2, r) for r in old if isinstance(r, dict) and r.get("quelle") in FORSCHUNG and r.get("art") == "presse"
           and NOW - (parse_date(r["ts"]) or NOW) <= timedelta(days=30) and forschung_passt(r["titel"])]
# Je Herausgeber die wichtigsten Pressemeldungen, insgesamt gedeckelt; dieselbe Meldung nur einmal
auswahl, je_haus, kerne, uebrige = [], {}, set(), 0
for w, it in sorted(presse, key=lambda x: (x[0], x[1]["ts"]), reverse=True):
    kern = titel_kern(it["titel"])
    if kern in kerne or je_haus.get(it["quelle"], 0) >= PRESSE_JE_HAUS or (it["quelle"] not in FORSCHUNG and uebrige >= PRESSE_GESAMT):
        continue
    uebrige += it["quelle"] not in FORSCHUNG
    kerne.add(kern)
    je_haus[it["quelle"]] = je_haus.get(it["quelle"], 0) + 1
    auswahl.append(it)
items = auswahl + items
log.append(f"  Pressemeldungen: {len(auswahl)} von {len(presse)} wichtigen übernommen")
if feeds_ok and items:
    seen, rows = set(), []
    for it in sorted(items, key=lambda r: r["ts"], reverse=True):
        k = it["url"]
        if k in seen or (it.get("art") != "presse" and titel_kern(it["titel"]) in kerne):
            continue
        seen.add(k)
        prev = old_by_url.get(k) or {}
        for f in ("zusammenfassung", "titel_de", "teaser_de"):
            if prev.get(f):
                it[f] = prev[f]
        rows.append(it)
    # Höchstens 60 Meldungen, ausgewählte Pressemeldungen fallen dabei nicht heraus
    rows = [r for i, r in enumerate(rows) if i < 60 or r.get("art") == "presse"]
    # Englische Meldungen ins Deutsche übersetzen (bereits übersetzte werden aus dem alten Stand übernommen)
    n_tr, fehler = 0, 0
    for it in rows:
        if it.get("region") == "Deutschland" or (it.get("titel_de") and (it.get("teaser_de") or not it.get("teaser"))):
            continue
        if not looks_english(it["titel"] + " " + (it.get("teaser") or "")):
            continue
        try:
            if not it.get("titel_de"):
                it["titel_de"] = translate(it["titel"])[:200]
            if it.get("teaser") and not it.get("teaser_de"):
                it["teaser_de"] = translate(it["teaser"])
            n_tr += 1
            time.sleep(0.4)
        except Exception as e:
            log.append(f"  übersetzen: {e}")
            fehler += 1
            if fehler >= 3:
                break
    log.append(f"  übersetzt: {n_tr}")
    save("news", {"stand": stamp(), "rows": rows})
    ok("news")
else:
    fail("news", "keine Feeds erreichbar")

# 9) Heatmaps: Stunde x Tag für Börsenpreis und Ökostrom-Anteil, letzte 14 Tage
def hourly_grid(unix, vals):
    """Mittelt Werte je Berliner Datum und Stunde."""
    acc = {}
    for t, v in zip(unix, vals):
        if v is None:
            continue
        dt = datetime.fromtimestamp(t, BERLIN)
        k = (dt.date().isoformat(), dt.hour)
        a = acc.setdefault(k, [0.0, 0])
        a[0] += v; a[1] += 1
    days = sorted({k[0] for k in acc})
    return [{"datum": d, "h": [round(acc[(d, h)][0] / acc[(d, h)][1], 1) if (d, h) in acc else None for h in range(24)]} for d in days]


start14 = TODAY - timedelta(days=13)
heute_bis = tag_unix(TODAY + timedelta(days=1))
if DA:
    ts = [t for t in sorted(DA) if t < heute_bis]
    save("heat_preis", {"stand": stamp(), "einheit": "€/MWh", "quelle": DA_QUELLE, "rows": hourly_grid(ts, [DA[t] for t in ts])})


def heat_ee(pp, quelle):
    share = ee_anteil(pp)
    if not share or all(v is None for v in share):
        raise ValueError("kein Anteil in Antwort")
    ab = tag_unix(start14)
    paare = [(t, v) for t, v in zip(pp["unix_seconds"], share) if t >= ab]
    save("heat_ee", {"stand": stamp(), "einheit": "%", "quelle": quelle, "rows": hourly_grid(*zip(*paare))})


try:
    heat_ee(ec_mix(start14, TODAY), "Energy-Charts (Fraunhofer ISE)")
    ok("energy-charts/heat_ee")
except Exception as e:
    fail("energy-charts/heat_ee", e)
    try:
        heat_ee(smard_mix_30(), "SMARD (Bundesnetzagentur)")
        ok("smard/heat_ee")
    except Exception as e2:
        fail("smard/heat_ee", e2)
time.sleep(2.5)

# 8) Netzfrequenz (Energy-Charts, Sekundenwerte). Der Browser holt sie live;
#    hier nur eine Rückfallreihe der letzten 15 Minuten und ein CORS-Check.
def freq_values(js):
    out = []
    if isinstance(js, dict) and "unix_seconds" in js:
        vals = js.get("data") or js.get("frequency") or []
        out = [(t, v) for t, v in zip(js["unix_seconds"], vals) if v is not None]
    elif isinstance(js, dict) and isinstance(js.get("data"), list):
        for d in js["data"]:
            vs = [v for v in (d.get("values") or {}).values() if isinstance(v, (int, float))]
            if vs and d.get("timestamp"):
                out.append((int(datetime.fromisoformat(d["timestamp"]).timestamp()), vs[0]))
    return [(t, v) for t, v in out if 49 < v < 51]


t1 = int(NOW.timestamp()); t0 = t1 - 900
freq_ok = False
for path in (f"/v2/frequency?start={t0}&end={t1}", f"/frequency?region=DE-Freiburg&start={t0}&end={t1}", "/v2/frequency"):
    try:
        body, kopf = get(EC + path, {"Origin": "https://energielagebild.github.io"}, mit_kopf=True)
        cors = kopf.get("Access-Control-Allow-Origin")
        vals = freq_values(json.loads(body))
        if vals:
            vals = vals[-900:]
            step = max(1, len(vals) // 180)
            save("frequenz", {"stand": stamp(), "endpoint": path.split("?")[0] + ("?region=DE-Freiburg" if "region" in path else ""),
                              "cors": cors, "rows": [{"t": t, "hz": round(v, 4)} for t, v in vals[::step]]})
            ok("energy-charts/frequency"); log.append(f"  frequency via {path.split('&')[0]}, CORS={cors}, n={len(vals)}, Alter letzter Wert {int(time.time()) - vals[-1][0]} s")
            freq_ok = True
            break
        log.append(f"  frequency {path}: keine Werte")
    except Exception as e:
        log.append(f"  frequency {path}: {e}")
    time.sleep(2.5)
if not freq_ok:
    fail("energy-charts/frequency", "keine Daten")

# 10) Kontrolle des Live-Proxys (Cloudflare Worker), dessen Adresse in index.html steht.
try:
    with open(os.path.join(DATA, "..", "index.html"), encoding="utf-8") as f:
        m = re.search(r'name="live-proxy" content="([^"]*)"', f.read())
    proxy = m.group(1).rstrip("/") if m else ""
    if proxy:
        req = urllib.request.Request(proxy + "/frequenz?s=300", headers={**UA, "Origin": "https://energielagebild.github.io"})
        vals, err = [], ""
        for versuch in range(4):  # frisch gestarteter Worker: Quelle kann kurz drosseln
            try:
                with urllib.request.urlopen(req, timeout=20) as r:
                    cors = r.headers.get("Access-Control-Allow-Origin")
                    vals = freq_values(json.loads(r.read()))
                if vals:
                    break
            except urllib.error.HTTPError as he:
                err = f"HTTP {he.code}: {he.read()[:300].decode('utf-8', 'replace')}"
            time.sleep(15)
        if not vals and err:
            raise ValueError(err)
        if not vals:
            raise ValueError("keine Werte")
        ok("live-proxy"); log.append(f"  live-proxy: n={len(vals)}, CORS={cors}, Alter letzter Wert {int(time.time()) - vals[-1][0]} s")
except Exception as e:
    fail("live-proxy", e)

# 11) Strommix im Vergleich: letzte 7 und 30 Tage (stündlich neu), frühere Jahre (einmal berechnet, dann gespeichert)
VGL = {"Braunkohle": ["Fossil brown coal / lignite"], "Steinkohle": ["Fossil hard coal"], "Erdgas": ["Fossil gas"],
       "Kernkraft": ["Nuclear"], "Wind": ["Wind onshore", "Wind offshore"], "Solar": ["Solar"],
       "Biomasse": ["Biomass", "Geothermal"], "Wasser": ["Hydro Run-of-River", "Hydro water reservoir"],
       "Sonstige": ["Fossil oil", "Fossil coal-derived gas", "Others", "Waste", "Hydro pumped storage"]}


def mix_twh(pp, twh, ab=0, bis=float("inf")):
    """Addiert die erzeugte Energie je Gruppe (TWh) aus einer Mix-Antwort, nur Zeitpunkte ab <= t < bis."""
    ts = pp["unix_seconds"]
    step_h = (ts[1] - ts[0]) / 3600 if len(ts) > 1 else 0.25
    by = {p["name"]: p["data"] for p in pp["production_types"]}
    for k, names in VGL.items():
        for n in names:
            twh[k] += sum(v for t, v in zip(ts, by.get(n, [])) if v is not None and v > 0 and ab <= t < bis) * step_h / 1e6


def als_anteile(twh):
    tot = sum(twh.values()) or 1
    return {"twh": round(tot, 1), "anteile": {k: round(v / tot * 100, 1) for k, v in twh.items()}}


def mix_anteile(start, end):
    """Erzeugte Energie je Gruppe (TWh) und Anteile (%) zwischen zwei Tagen, in Quartalsstücken abgefragt."""
    twh = {k: 0.0 for k in VGL}
    a = start
    while a <= end:
        b = min(end, (a.replace(day=1) + timedelta(days=95)).replace(day=1) - timedelta(days=1))
        mix_twh(ec_mix(a, b), twh)
        a = b + timedelta(days=1)
        time.sleep(2)
    return als_anteile(twh)


def mix_anteile_smard(tage):
    """Dasselbe für die letzten Tage (ohne heute) aus SMARD"""
    twh = {k: 0.0 for k in VGL}
    mix_twh(smard_mix_30(), twh, tag_unix(TODAY - timedelta(days=tage)), tag_unix(TODAY))
    return als_anteile(twh)


try:
    try:
        vgl = load("mixvergleich")
    except Exception:
        vgl = {"jahre": {}}
    jahre = vgl.get("jahre", {})
    for y in (2025, 2024, 2020, 2015, 2023):  # höchstens ein Jahr pro Lauf, damit der Lauf kurz bleibt
        if str(y) not in jahre and y < TODAY.year:
            t_ = time.time()
            jahre[str(y)] = mix_anteile(datetime(y, 1, 1).date(), datetime(y, 12, 31).date())
            log.append(f"  Mixvergleich: Jahr {y} berechnet ({time.time() - t_:.0f} s)")
            break
    vgl = {"stand": stamp(), "quelle": "Energy-Charts (Fraunhofer ISE), öffentliche Nettostromerzeugung",
           "tage7": mix_anteile(TODAY - timedelta(days=7), TODAY - timedelta(days=1)),
           "tage30": mix_anteile(TODAY - timedelta(days=30), TODAY - timedelta(days=1)),
           "jahre": jahre}
    save("mixvergleich", vgl)
    ok("energy-charts/mixvergleich")
except Exception as e:
    fail("energy-charts/mixvergleich", e)
    try:
        save("mixvergleich", {**vgl, "stand": stamp(), "quelle": "SMARD (Bundesnetzagentur), Nettostromerzeugung; Jahre: Energy-Charts (Fraunhofer ISE)",
                              "tage7": mix_anteile_smard(7), "tage30": mix_anteile_smard(30)})
        ok("smard/mixvergleich")
    except Exception as e2:
        fail("smard/mixvergleich", e2)


# 12) Kraftwerke ab 100 MW: Liste aus dem Marktstammdatenregister (monatlich), Standorte über
#     OpenStreetMap/Nominatim (einmal je Ort, gespeichert), Leistung je Block live über ENTSO-E,
#     wenn das Secret ENTSOE_TOKEN gesetzt ist. Ohne Schlüssel schätzt die Website die Auslastung je Kraftwerksart.
KW_TYP = {"Braunkohle": "braunkohle", "Steinkohle": "steinkohle", "Erdgas": "gas", "Mineralölprodukte": "oel",
          "andere Gase": "gas", "Wärme": "sonst", "Speicher": None}
EC_TYP = {"braunkohle": "Fossil brown coal / lignite", "steinkohle": "Fossil hard coal", "gas": "Fossil gas",
          "oel": "Fossil oil", "pumpspeicher": "Hydro pumped storage", "batterie": "Battery storage (power)"}


def norm(t):
    t = (t or "").lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        t = t.replace(a, b)
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


def mastr_gross():
    q = urllib.parse.urlencode({"sort": "", "page": 1, "pageSize": 3000, "group": "",
                                "filter": "Nettonennleistung der Einheit~gt~'99999'"})
    d = getjson("https://www.marktstammdatenregister.de/MaStR/Einheit/EinheitJson/GetErweiterteOeffentlicheEinheitStromerzeugung?" + q,
                headers={"User-Agent": "Mozilla/5.0 (energie-lagebild)"})
    out = []
    for x in d.get("Data", []):
        if x.get("BetriebsStatusName") not in ("In Betrieb", "Vorübergehend stillgelegt"):
            continue
        et = x.get("EnergietraegerName")
        if et not in KW_TYP:
            continue
        typ = KW_TYP[et]
        if et == "Speicher":
            st = (x.get("StromspeichertechnologieBezeichnung") or "").lower()
            typ = "pumpspeicher" if "pump" in st else "batterie"
        out.append({"id": x.get("MaStRNummer"), "name": x.get("EinheitName") or "", "kw": x.get("KraftwerkName") or "",
                    "typ": typ, "mw": round((x.get("Nettonennleistung") or 0) / 1000, 1), "plz": x.get("Plz") or "",
                    "ort": x.get("Ort") or x.get("Gemeinde") or "", "kreis": x.get("Landkreis") or "",
                    "land": x.get("Bundesland") or "", "status": x.get("BetriebsStatusName"),
                    "betreiber": (x.get("AnlagenbetreiberName") or x.get("AnlagenbetreiberMaskedName") or "").strip()})
    if d.get("Data"):
        x = d["Data"][0]
        log.append("  MaStR Ortsfelder Beispiel: " + str({k: x.get(k) for k in ("Plz", "Ort", "Gemeinde", "Landkreis", "Bundesland", "Strasse")}))
    return out


GENERISCH = {"kraftwerk", "heizkraftwerk", "hkw", "gkw", "kw", "block", "gaskraftwerk", "kohlekraftwerk", "dampfkraftwerk",
             "gud", "gasturbine", "gt", "dt", "einheit", "anlage", "kraftwerke", "pumpspeicherwerk", "psw", "werk", "ag", "gmbh",
             "trianel", "energie", "stadtwerke", "swm", "rwe", "leag", "uniper", "enbw", "steag", "vattenfall", "der", "die", "und"}
OPSD = None


def sig_tokens(t):
    return {w for w in norm(t).split() if len(w) >= 3 and w not in GENERISCH and not w.isdigit()}


def opsd_rows():
    global OPSD
    if OPSD is None:
        import csv, io
        raw = get("https://data.open-power-system-data.org/conventional_power_plants/latest/conventional_power_plants_DE.csv", timeout=90)
        OPSD = []
        for r in csv.DictReader(io.StringIO(raw.decode("utf-8"))):
            try:
                lat, lon = float(r["lat"]), float(r["lon"])
            except Exception:
                continue
            OPSD.append({"land": norm(r["state"]), "t": sig_tokens(" ".join([r["name_bnetza"], r["name_uba"], r["city"], r["company"]])),
                         "tn": sig_tokens(" ".join([r["name_bnetza"], r["name_uba"]])), "ll": [round(lon, 4), round(lat, 4)]})
    return OPSD


def in_de(ll):
    return ll and 5.5 <= ll[0] <= 15.5 and 47.2 <= ll[1] <= 55.2


def nominatim_raw(params):
    q = urllib.parse.urlencode({**params, "countrycodes": "de", "format": "json", "limit": 1})
    res = getjson("https://nominatim.openstreetmap.org/search?" + q,
                  headers={"User-Agent": "energie-lagebild/1.0 (github.com/energielagebild/energielagebild.github.io)"})
    time.sleep(1.1)  # Nominatim: höchstens eine Anfrage pro Sekunde
    return res[0] if res else None


def nominatim(params):
    r = nominatim_raw(params)
    return [round(float(r["lon"]), 4), round(float(r["lat"]), 4)] if r else None


def locate(site, cache):
    """1) Open Power System Data nach Namen, 2) OpenStreetMap nach Kraftwerksnamen, 3) Gemeinde/Landkreis."""
    key = f"v9|{site['typ']}|{norm(site['name'])}|{norm(site.get('kreis'))}"
    if cache.get(key):
        return cache[key], False
    names = [site["name"]] + [b["name"] for b in site["bloecke"]]
    tok = set().union(*[sig_tokens(n) for n in names])
    best, bs = None, 0
    land = norm(site.get("land"))
    for r in opsd_rows():
        if land and r["land"] and land.replace(" ", "") != r["land"].replace(" ", ""):
            continue
        sc = len(tok & r["tn"]) * 2 + len(tok & r["t"])
        if sc > bs:
            best, bs = r, sc
    ll = best["ll"] if best and bs >= 2 else None
    used_net = False
    kreis = site.get("kreis") or ""
    kc = None
    if kreis:  # Landkreis als Prüfstein
        land_ = site.get("land", "")
        lk = f"land|{norm(land_)}"
        if land_ and lk not in cache:
            try:
                r = nominatim_raw({"q": land_})
                cache[lk] = [float(x) for x in r["boundingbox"]] if r else None  # lat_min, lat_max, lon_min, lon_max
            except Exception:
                cache[lk] = None
            used_net = True
        lb = cache.get(lk)
        in_land = lambda p: p and (not lb or (lb[0] - .05 <= p[1] <= lb[1] + .05 and lb[2] - .05 <= p[0] <= lb[3] + .05))
        kk = f"kreis5|{norm(kreis)}|{norm(land_)}"
        if kk not in cache:
            kname = re.sub(r"\ba\.\s?d\.\s?", "an der ", kreis).replace("i.d.", "in der ")
            cache[kk] = None
            for q in (f"Landkreis {kname}, {land_}", f"Kreis {kname}, {land_}", f"{kname}, {land_}"):
                try:
                    r = nominatim({"q": q})
                except Exception:
                    r = None
                if in_de(r) and in_land(r):
                    cache[kk] = r
                    break
            used_net = True
        kc = cache[kk]
    # Treffer muss nah am Mittelpunkt des Landkreises liegen (höchstens 38 km)
    near = lambda p: not kc or not p or (abs(p[0] - kc[0]) * 68) ** 2 + (abs(p[1] - kc[1]) * 111) ** 2 < 38 ** 2
    if ll and not near(ll):
        ll = None
    if not ll:
        used_net = True
        qs = ([{"q": f"{site['name']}, {kreis}"}] if kreis else [{"q": site["name"]}])
        for q in qs:
            try:
                ll = nominatim(q)
            except Exception:
                ll = None
            if in_de(ll) and near(ll):
                break
            ll = None
        if not ll and kc:
            ll = kc
    cache[key] = ll if in_de(ll) else None
    return cache[key], used_net


def entsoe_live(token):
    """Erzeugung je Kraftwerksblock (A73) der letzten Stunden, je Block der neueste Wert in MW."""
    end = NOW.replace(minute=0, second=0, microsecond=0)
    start = end - timedelta(hours=6)
    f = lambda t: t.strftime("%Y%m%d%H%M")
    out = {}
    for dom in ("10YDE-VE-------2", "10YDE-RWENET---I", "10YDE-EON------1", "10YDE-ENBW-----N"):
        url = ("https://web-api.tp.entsoe.eu/api?" + urllib.parse.urlencode({
            "securityToken": token, "documentType": "A73", "processType": "A16", "in_Domain": dom,
            "periodStart": f(start), "periodEnd": f(end)}))
        try:
            root = ET.fromstring(get(url, timeout=90))
        except Exception as e:
            log.append(f"  ENTSO-E {dom}: {e}")
            continue
        ns = {"n": root.tag.split("}")[0].strip("{")}
        for ts in root.findall("n:TimeSeries", ns):
            name = ts.findtext(".//n:PowerSystemResources/n:name", default="", namespaces=ns)
            eic = ts.findtext(".//n:PowerSystemResources/n:mRID", default="", namespaces=ns)
            pts = ts.findall(".//n:Point", ns)
            if not pts:
                continue
            v = float(pts[-1].findtext("n:quantity", default="0", namespaces=ns))
            out[eic or name] = {"name": name, "mw": v}
        time.sleep(1)
    return out


try:
    try:
        kw = load("kraftwerke")
    except Exception:
        kw = {}
    inst_alt = kw.get("installiert_gw")
    try:
        gcache = load("geocache")
        gcache = {k: v for k, v in gcache.items() if k.startswith(("v9|", "kreis5|", "land|"))}  # ältere Schlüssel verwerfen
    except Exception:
        gcache = {}
    alt = kw.get("liste_stand", "")
    if (not alt or (NOW - datetime.fromisoformat(alt.replace("Z", "+00:00"))).days >= 30 or not kw.get("standorte")
            or kw.get("ohne_ort") or kw.get("version") != 10):
        units = mastr_gross()
        sites = {}
        for u in units:
            base = re.sub(r"(?i)\s+(block|einheit|maschine|turbine)?\s*[A-Z0-9]{1,3}$", "", u["kw"] or u["name"]).strip()
            base = re.sub(r"(?i)\s+(block|einheit)\s*\w*$", "", base).strip() or u["name"]
            key = (u["typ"], norm(base))
            s = sites.setdefault(key, {"name": base, "typ": u["typ"], "ort": u["ort"] or u["kreis"], "kreis": u["kreis"],
                                       "land": u["land"], "mw": 0, "bloecke": []})
            s["mw"] = round(s["mw"] + u["mw"], 1)
            s["bloecke"].append({"name": u["name"], "mw": u["mw"], "status": u["status"], "betreiber": u["betreiber"]})
        merged = {}
        for s in sites.values():
            first = (sorted(sig_tokens(s["name"]), key=lambda w: s["name"].lower().find(w)) or [norm(s["name"])])[0]
            k2 = (s["typ"], norm(s["kreis"]), first)
            if k2 in merged:
                m = merged[k2]
                m["mw"] = round(m["mw"] + s["mw"], 1)
                m["bloecke"] += s["bloecke"]
                if len(s["name"]) < len(m["name"]):
                    m["name"] = s["name"]
            else:
                merged[k2] = s
        sites = merged
        out, neu, offen = [], 0, 0
        for s in sites.values():
            if neu >= 90:  # Nominatim schonen: Rest im nächsten Lauf
                if not gcache.get(f"v9|{s['typ']}|{norm(s['name'])}|{norm(s.get('kreis'))}"):
                    offen += 1
                    continue
            try:
                s["lonlat"], net = locate(s, gcache)
                neu += 1 if net else 0
            except Exception as e:
                s["lonlat"] = None
                log.append(f"  Ort {s['name']}: {e}")
            if s["lonlat"]:
                out.append(s)
            else:
                log.append(f"  ohne Ort: {s['name']} ({s['typ']}, {s['mw']} MW)")
        save("geocache", gcache)
        kw = {"liste_stand": stamp(), "liste_quelle": "Marktstammdatenregister (Bundesnetzagentur), Einheiten ab 100 MW",
              "standorte": sorted(out, key=lambda s: -s["mw"]), "ohne_ort": offen, "version": 10}
        log.append(f"  Kraftwerke: {len(units)} Blöcke, {len(out)} Standorte mit Koordinaten, {sum(1 for u in units if u['betreiber'])} mit Betreiber")
    # installierte Leistung je Art (für die Schätzung der Auslastung)
    try:
        ipw = getjson(f"{EC}/installed_power?country=de&time_step=yearly&installation_decommission=false")
        yi = max(i for i, t in enumerate(ipw["time"]) if int(t) <= TODAY.year)
        inst = {p["name"]: p["data"][yi] for p in ipw["production_types"]}
        kw["installiert_gw"] = {k: inst.get(v) for k, v in EC_TYP.items()}
    except Exception as e:  # Jahreswerte: der letzte Stand bleibt gültig
        if not inst_alt:
            raise
        kw["installiert_gw"] = inst_alt
        log.append(f"  installierte Leistung unverändert: {e}")
    token = os.environ.get("ENTSOE_TOKEN", "").strip()
    kw["live"] = None
    if token:
        live = entsoe_live(token)
        idx = {norm(v["name"]): v for v in live.values()}
        n = 0
        for s in kw["standorte"]:
            for b in s["bloecke"]:
                cand = [v for k, v in idx.items() if k and (k in norm(b["name"]) or norm(b["name"]) in k)]
                b["live_mw"] = round(cand[0]["mw"], 1) if cand else None
                n += 1 if cand else 0
        kw["live"] = {"stand": stamp(), "quelle": "ENTSO-E Transparency Platform (A73)", "zugeordnet": n, "bloecke": len(live)}
        log.append(f"  ENTSO-E: {len(live)} Blöcke, {n} zugeordnet")
    kw["stand"] = stamp()
    save("kraftwerke", kw)
    ok("kraftwerke")
except Exception as e:
    fail("kraftwerke", e)

# 13) Intraday und Regelenergie (Netztransparenz.de, Web-API der Übertragungsnetzbetreiber).
#     Nur mit den Secrets NTP_CLIENT_ID und NTP_CLIENT_SECRET (kostenlose Registrierung).
def ntp_rows(text):
    out = []
    for ln in text.strip().splitlines()[1:]:
        c = ln.split(";")
        if len(c) < 4:
            continue
        try:
            if "-" in c[0]:            # 2026-12-19;13:00;UTC;13:15;UTC;93,89
                d, hm = c[0], c[1]
                rest = c[5:]
            else:                      # 19.12.2026;UTC;13:00;13:15;Kat;Typ;Einheit;Werte…
                dd, mm, yy = c[0].split(".")
                d, hm = f"{yy}-{mm}-{dd}", c[2]
                rest = c[7:]
            t = int(datetime.fromisoformat(f"{d}T{hm}:00+00:00").timestamp())
            out.append((t, [float(v.replace(",", ".")) if v.strip() not in ("", "N.A.") else None for v in rest]))
        except Exception:
            continue
    return out


ntp_id = os.environ.get("NTP_CLIENT_ID", "").strip()
ntp_sec = os.environ.get("NTP_CLIENT_SECRET", "").strip()
if ntp_id and ntp_sec:
    try:
        body = urllib.parse.urlencode({"grant_type": "client_credentials", "client_id": ntp_id, "client_secret": ntp_sec}).encode()
        tok = json.loads(urllib.request.urlopen(urllib.request.Request(
            "https://identity.netztransparenz.de/users/connect/token", data=body, headers=UA), timeout=30).read())["access_token"]
        H = {"Authorization": "Bearer " + tok}
        NB = "https://ds.netztransparenz.de/api/v1/data/"
        fmt = lambda d: d.strftime("%Y-%m-%dT%H:%M:%S")
        jetzt = NOW.replace(minute=0, second=0, microsecond=0)
        mk = {"stand": stamp(), "quelle": "Netztransparenz.de (Übertragungsnetzbetreiber)"}
        # Intraday-Durchschnittspreis (ID-AEP) der letzten Tage neben dem Day-Ahead-Preis
        von = datetime.combine(TODAY - timedelta(days=4), datetime.min.time(), BERLIN).astimezone(timezone.utc)
        ida = ntp_rows(get(NB + f"IdAep/{fmt(von)}/{fmt(jetzt)}", H, timeout=60).decode("utf-8", "replace"))
        ida = [(t, v[0]) for t, v in ida if v and v[0] is not None]
        try:  # fehlen neue Day-Ahead-Preise, die schon gespeicherten behalten
            da_alt = {r["t"]: r["da"] for r in load("markt_ntp")["intraday"] if r["da"] is not None}
        except Exception:
            da_alt = {}

        def da_at(t):  # Day-Ahead in Stunden- oder Viertelstundenauflösung
            return DA.get(t, DA.get(t - t % 3600, da_alt.get(t)))
        mk["intraday"] = [{"t": t, "id": round(v, 2), "da": da_at(t)} for t, v in ida]
        # Ungleichgewicht im Netz (NRV-Saldo) und aktivierte Sekundärregelleistung (aFRR), letzte 24 Stunden
        v24 = jetzt - timedelta(hours=24)
        nrv = ntp_rows(get(NB + f"NrvSaldo/NRVSaldo/Betrieblich/{fmt(v24)}/{fmt(jetzt + timedelta(hours=1))}", H, timeout=60).decode("utf-8", "replace"))
        srl = dict(ntp_rows(get(NB + f"NrvSaldo/AktivierteSRL/Betrieblich/{fmt(v24)}/{fmt(jetzt + timedelta(hours=1))}", H, timeout=60).decode("utf-8", "replace")))
        mk["ausgleich"] = [{"t": t, "nrv": v[0], "srl_pos": (srl.get(t) or [None] * 10)[4], "srl_neg": (srl.get(t) or [None] * 10)[9]}
                           for t, v in nrv if v and v[0] is not None]
        # Monatliche Marktwerte (Grundlage der Marktprämie im EEG)
        mw = []
        for jahr in (TODAY.year - 1, TODAY.year):
            txt = get(NB + f"marktpraemie/01/{jahr}/12/{jahr}", H, timeout=60).decode("utf-8", "replace")
            for ln in txt.strip().splitlines()[1:]:
                c = ln.split(";")
                f = lambda v: float(v.replace(",", ".")) if v.strip() else None
                try:
                    mo, yy = c[0].split("/")
                    mw.append({"monat": f"{yy}-{int(mo):02d}", "epex": f(c[1]), "wind_an": f(c[2]), "wind_see": f(c[4]), "solar": f(c[6])})
                except Exception:
                    continue
        mk["marktwerte"] = mw
        save("markt_ntp", mk)
        ok("netztransparenz")
        log.append(f"  Netztransparenz: {len(mk['intraday'])} ID-AEP, {len(mk['ausgleich'])} NRV, {len(mw)} Monate")
    except Exception as e:
        fail("netztransparenz", e)

# 14) Sprit- und Heizölpreise (EU Weekly Oil Bulletin, wöchentlich montags, Landesdurchschnitt inkl. Steuern).
#     Die Dateien ändern sich nur einmal pro Woche, daher höchstens alle 12 Stunden laden.
OB_HIST = "https://energy.ec.europa.eu/document/download/906e60ca-8b6a-44e7-8589-652854d2fd3f_en?filename=Weekly_Oil_Bulletin_Prices_History_maticni_4web.xlsx"
OB_CUR = "https://energy.ec.europa.eu/document/download/264c2d0f-f161-4ea3-a777-78faae59bea0_en?filename=Weekly%20Oil%20Bulletin%20Weekly%20prices%20with%20Taxes%20-%202026-09-21.xlsx"
LAND_DE = {"Austria": "Österreich", "Belgium": "Belgien", "Bulgaria": "Bulgarien", "Croatia": "Kroatien", "Cyprus": "Zypern",
           "Czechia": "Tschechien", "Czech Republic": "Tschechien", "Denmark": "Dänemark", "Estonia": "Estland", "Finland": "Finnland",
           "France": "Frankreich", "Germany": "Deutschland", "Greece": "Griechenland", "Hungary": "Ungarn", "Ireland": "Irland",
           "Italy": "Italien", "Latvia": "Lettland", "Lithuania": "Litauen", "Luxembourg": "Luxemburg", "Malta": "Malta",
           "Netherlands": "Niederlande", "Poland": "Polen", "Portugal": "Portugal", "Romania": "Rumänien", "Slovakia": "Slowakei",
           "Slovenia": "Slowenien", "Spain": "Spanien", "Sweden": "Schweden"}
try:
    alt = None
    try:
        alt = load("kraftstoff")
    except Exception:
        pass
    frisch = alt and alt.get("v") == 2 and (NOW - datetime.fromisoformat(alt["abgerufen"].replace("Z", "+00:00"))).total_seconds() < 12 * 3600
    if not frisch:
        import io
        import openpyxl

        def ob_reihe(ws, land):
            kopf = next(ws.iter_rows(min_row=1, max_row=1, values_only=True))
            idx = {k: kopf.index(f"{land}_price_{'with_tax' if 'with' in ws.title else 'wo_tax'}_{k}") for k in ("euro95", "diesel", "heating_oil")}
            out = {}
            for row in ws.iter_rows(min_row=4, values_only=True):
                if not isinstance(row[0], datetime):
                    continue
                out[row[0].date().isoformat()] = {k: (row[i] / 1000 if isinstance(row[i], (int, float)) else None) for k, i in idx.items()}
                if row[0].year < TODAY.year - 10:
                    break
            return out
        wb = openpyxl.load_workbook(io.BytesIO(get(OB_HIST, {"User-Agent": "Mozilla/5.0"}, timeout=120)), read_only=True, data_only=True)
        brutto, netto, eu = ob_reihe(wb["Prices with taxes"], "DE"), ob_reihe(wb["Prices wo taxes"], "DE"), ob_reihe(wb["Prices with taxes"], "EU")
        reihe = []
        for d in sorted(brutto):
            b, n, e = brutto[d], netto.get(d, {}), eu.get(d, {})
            reihe.append({"datum": d, "super": b["euro95"], "diesel": b["diesel"], "heizoel": b["heating_oil"],
                          "super_netto": n.get("euro95"), "diesel_netto": n.get("diesel"), "heizoel_netto": n.get("heating_oil"),
                          "super_eu": e.get("euro95"), "diesel_eu": e.get("diesel")})
        # Ländervergleich aus der aktuellen Wochendatei
        wc = openpyxl.load_workbook(io.BytesIO(get(OB_CUR, {"User-Agent": "Mozilla/5.0"}, timeout=60)), read_only=True, data_only=True).worksheets[0]
        laender, stichtag = [], None
        for i, row in enumerate(wc.iter_rows(values_only=True)):
            if i == 1:
                stichtag = str(row[0])[:10]
            name = str(row[0] or "").strip()
            if name in LAND_DE and isinstance(row[1], (int, float)):
                laender.append({"land": LAND_DE[name], "super": round(row[1] / 1000, 3),
                                "diesel": round(row[2] / 1000, 3) if isinstance(row[2], (int, float)) else None})
        save("kraftstoff", {"v": 2, "stand": reihe[-1]["datum"] if reihe else stichtag, "abgerufen": stamp(), "stichtag_laender": stichtag,
                            "quelle": "EU-Kommission, Weekly Oil Bulletin (Landesdurchschnitt inkl. Steuern)",
                            "mwst": 0.19, "reihe": reihe, "laender": laender})
        log.append(f"  Kraftstoff: {len(reihe)} Wochen, {len(laender)} Länder, Stand {reihe[-1]['datum'] if reihe else '?'}")
    ok("oil-bulletin")
except Exception as e:
    fail("oil-bulletin", e)

# 15) Stromaustausch mit den Nachbarländern (physikalische Flüsse). Positiv = Import nach Deutschland.
#     SMARD zuerst (etwa 30–60 min Verzug), Energy-Charts als Ersatz.
LAND_CB = {"Austria": ("AT", "Österreich"), "Belgium": ("BE", "Belgien"), "Czech Republic": ("CZ", "Tschechien"), "Denmark": ("DK", "Dänemark"),
           "France": ("FR", "Frankreich"), "Luxembourg": ("LU", "Luxemburg"), "Netherlands": ("NL", "Niederlande"), "Norway": ("NO", "Norwegen"),
           "Poland": ("PL", "Polen"), "Sweden": ("SE", "Schweden"), "Switzerland": ("CH", "Schweiz")}
# SMARD-Filter „Physikalischer Stromfluss“, Region DE: (Export, Import); Export positiv, Import negativ, MWh je Viertelstunde
SMARD_CB = {"AT": (4740, 4884), "BE": (4992, 4994), "CZ": (4744, 4888), "DK": (4736, 4880), "FR": (4737, 4881), "LU": (4738, 4882),
            "NL": (4739, 4883), "NO": (4988, 4990), "PL": (4741, 4885), "SE": (4742, 4886), "CH": (4743, 4887)}


def grenz_ergebnis(fluss, art, quelle):
    """fluss: {Land: {t: GW}}. Nimmt den neuesten Zeitpunkt, zu dem alle Grenzen Werte haben. Fehlt eine Grenze
    länger als 6 Stunden, bleibt sie weg; für „gerade“ und das Tagesmittel zählen dieselben Länder."""
    neu = {c: max(m) for c, m in fluss.items() if m}
    if not neu:
        raise ValueError("keine Grenzflüsse")
    da = [c for c in neu if neu[c] >= max(neu.values()) - 6 * 3600]
    if len(da) < 8:
        raise ValueError(f"nur {len(da)} Grenzen")
    gemeinsam = set.intersection(*[set(fluss[c]) for c in da])
    if not gemeinsam:
        raise ValueError("kein gemeinsamer Zeitpunkt")
    k = max(gemeinsam)
    if NOW.timestamp() - k > 12 * 3600:
        raise ValueError("Grenzflüsse älter als 12 Stunden")
    tag = datetime.fromtimestamp(k, BERLIN).date()
    zeiten = [t for t in gemeinsam if t >= tag_unix(tag)]
    namen = dict(LAND_CB.values())
    return {"stand": datetime.fromtimestamp(k, BERLIN).strftime("%H:%M"), "datum": tag.isoformat(), "art": art, "quelle": quelle,
            "laender": [{"code": c, "land": namen[c], "gw": round(fluss[c][k], 3),
                         "tag_gw": round(sum(fluss[c][t] for t in zeiten) / len(zeiten), 3)} for c in sorted(da)]}


def grenz_smard():
    t0, t1 = tag_unix(TODAY - timedelta(days=1)), tag_unix(TODAY + timedelta(days=1))
    fluss = {}
    for c, (ex, im) in SMARD_CB.items():
        e, i = smard_reihe(ex, t0, t1), smard_reihe(im, t0, t1)
        fluss[c] = {t: -(e[t] + i[t]) * 4 / 1000 for t in e.keys() & i.keys()}
    return grenz_ergebnis(fluss, "physikalische Flüsse", "SMARD (Bundesnetzagentur), ENTSO-E")


def grenz_ec():
    cb = getjson(f"{EC}/cbpf?country=de&start={(TODAY - timedelta(days=1)).isoformat()}&end={TODAY.isoformat()}")
    fluss = {LAND_CB[c["name"]][0]: {t: v for t, v in zip(cb["unix_seconds"], c["data"]) if v is not None}
             for c in cb["countries"] if c["name"] in LAND_CB}
    return grenz_ergebnis(fluss, "physikalische Flüsse", "Energy-Charts (Fraunhofer ISE), ENTSO-E")


for src, hole in (("smard/grenzfluss", grenz_smard), ("energy-charts/grenzfluss", grenz_ec)):
    try:
        save("grenzfluss", hole())
        ok(src)
        break
    except Exception as e:
        fail(src, e)

# 18) Aktienkurse der Energiebranche (Yahoo Finance, Heimatbörse, etwa 15 Minuten verzögert).
#     aktien_liste.json: je Firma Kurs, Vortag und die Vergleichskurse aller Zeiträume, für Liste, Startseite und Laufband.
#     kurse/<Kürzel>.json: Verläufe einer Firma, lädt die Seite erst bei Auswahl. kurz = fünf Handelstage (heute in 5-, davor in 15-Minuten-Schritten),
#     tag = ein Jahr täglich, woche = zehn Jahre wöchentlich, alle = Monatsschlüsse, so weit die Aufzeichnung der jeweiligen Börse zurückreicht.
#     Zeiten stehen platzsparend als Abstände: t0 = erster Zeitpunkt, dt = Schritte (Minuten bzw. Tage).
#     Dieselben Kürzel stehen in worker/live-proxy.js. Spalten: Kürzel, Name, Gruppe, Land, Bereich, wichtig (Laufband und kurze Liste am Handy)
AKTIEN = [
    # Deutschland
    ("RWE.DE", "RWE", "de", "Deutschland", "Versorger", True),
    ("EOAN.DE", "E.ON", "de", "Deutschland", "Netze und Vertrieb", True),
    ("EBK.DE", "EnBW", "de", "Deutschland", "Versorger", True),
    ("UN0.DE", "Uniper", "de", "Deutschland", "Versorger", True),
    ("MVV1.DE", "MVV Energie", "de", "Deutschland", "Versorger", False),
    ("ENR.DE", "Siemens Energy", "de", "Deutschland", "Energietechnik", True),
    ("SIE.DE", "Siemens", "de", "Deutschland", "Energietechnik", True),
    ("NDX1.DE", "Nordex", "de", "Deutschland", "Windkraft", True),
    ("S92.DE", "SMA Solar", "de", "Deutschland", "Solartechnik", True),
    ("NCH2.DE", "thyssenkrupp nucera", "de", "Deutschland", "Wasserstoff", False),
    ("F3C.DE", "SFC Energy", "de", "Deutschland", "Wasserstoff", False),
    ("2GB.DE", "2G Energy", "de", "Deutschland", "Energietechnik", False),
    ("VH2.DE", "Friedrich Vorwerk", "de", "Deutschland", "Netzbau", False),
    ("VBK.DE", "Verbio", "de", "Deutschland", "Biokraftstoffe", False),
    ("ETG.DE", "EnviTec Biogas", "de", "Deutschland", "Biogas", False),
    ("EKT.DE", "Energiekontor", "de", "Deutschland", "Wind und Solar", False),
    ("PNE3.DE", "PNE", "de", "Deutschland", "Wind und Solar", False),
    ("HRPK.DE", "7C Solarparken", "de", "Deutschland", "Wind und Solar", False),
    ("LEC.F", "Lechwerke", "de", "Deutschland", "Versorger", False),
    ("MNV6.F", "Mainova", "de", "Deutschland", "Versorger", False),
    ("WWG.F", "Gelsenwasser", "de", "Deutschland", "Versorger", False),
    ("AB9.DE", "ABO Energy", "de", "Deutschland", "Wind und Solar", False),
    ("ABO.DE", "Clearvise", "de", "Deutschland", "Wind und Solar", False),
    ("H2O.DE", "Enapter", "de", "Deutschland", "Wasserstoff", False),
    ("H2A.DE", "H2Apex", "de", "Deutschland", "Wasserstoff", False),
    ("PFS0.DE", "Pfisterer", "de", "Deutschland", "Netztechnik", False),
    ("GBF.DE", "Bilfinger", "de", "Deutschland", "Kraftwerksservice", False),
    ("KSB3.DE", "KSB", "de", "Deutschland", "Pumpen", False),
    ("DEZ.DE", "Deutz", "de", "Deutschland", "Motoren", False),
    ("IFX.DE", "Infineon", "de", "Deutschland", "Leistungshalbleiter", False),
    ("WCH.DE", "Wacker Chemie", "de", "Deutschland", "Solarsilizium", False),
    ("NDA.DE", "Aurubis", "de", "Deutschland", "Kupfer", False),
    ("SGL.DE", "SGL Carbon", "de", "Deutschland", "Graphit", False),
    ("IBU.DE", "IBU-tec", "de", "Deutschland", "Batteriematerial", False),
    ("4DS.DE", "Daldrup & Söhne", "de", "Deutschland", "Geothermie", False),
    ("DR0.DE", "Deutsche Rohstoff", "de", "Deutschland", "Öl und Gas", False),
    ("HMU.DE", "HMS Bergbau", "de", "Deutschland", "Kohlehandel", False),
    # Europa
    ("ENEL.MI", "Enel", "eu", "Italien", "Versorger", True),
    ("IBE.MC", "Iberdrola", "eu", "Spanien", "Versorger", True),
    ("ENGI.PA", "Engie", "eu", "Frankreich", "Versorger", True),
    ("ORSTED.CO", "Ørsted", "eu", "Dänemark", "Wind und Solar", True),
    ("VWS.CO", "Vestas", "eu", "Dänemark", "Windkraft", True),
    ("SHELL.AS", "Shell", "eu", "Großbritannien", "Öl und Gas", True),
    ("TTE.PA", "TotalEnergies", "eu", "Frankreich", "Öl und Gas", True),
    ("BP.L", "BP", "eu", "Großbritannien", "Öl und Gas", True),
    ("EQNR.OL", "Equinor", "eu", "Norwegen", "Öl und Gas", True),
    ("ENI.MI", "Eni", "eu", "Italien", "Öl und Gas", False),
    ("REP.MC", "Repsol", "eu", "Spanien", "Öl und Gas", False),
    ("OMV.VI", "OMV", "eu", "Österreich", "Öl und Gas", False),
    ("GALP.LS", "Galp", "eu", "Portugal", "Öl und Gas", False),
    ("PKN.WA", "Orlen", "eu", "Polen", "Öl und Gas", False),
    ("SSE.L", "SSE", "eu", "Großbritannien", "Versorger", False),
    ("CNA.L", "Centrica", "eu", "Großbritannien", "Versorger", False),
    ("DRX.L", "Drax", "eu", "Großbritannien", "Versorger", False),
    ("NG.L", "National Grid", "eu", "Großbritannien", "Netze", False),
    ("ELE.MC", "Endesa", "eu", "Spanien", "Versorger", False),
    ("NTGY.MC", "Naturgy", "eu", "Spanien", "Versorger", False),
    ("RED.MC", "Redeia", "eu", "Spanien", "Netze", False),
    ("ENG.MC", "Enagás", "eu", "Spanien", "Netze", False),
    ("ANE.MC", "Acciona Energía", "eu", "Spanien", "Wind und Solar", False),
    ("SLR.MC", "Solaria", "eu", "Spanien", "Wind und Solar", False),
    ("EDP.LS", "EDP", "eu", "Portugal", "Versorger", False),
    ("EDPR.LS", "EDP Renováveis", "eu", "Portugal", "Wind und Solar", False),
    ("A2A.MI", "A2A", "eu", "Italien", "Versorger", False),
    ("TRN.MI", "Terna", "eu", "Italien", "Netze", False),
    ("SRG.MI", "Snam", "eu", "Italien", "Netze", False),
    ("VER.VI", "Verbund", "eu", "Österreich", "Versorger", False),
    ("EVN.VI", "EVN", "eu", "Österreich", "Versorger", False),
    ("BKW.SW", "BKW", "eu", "Schweiz", "Versorger", False),
    ("NEAG.SW", "Naturenergie", "eu", "Schweiz", "Versorger", False),
    ("CEZ.PR", "ČEZ", "eu", "Tschechien", "Versorger", False),
    ("PGE.WA", "PGE", "eu", "Polen", "Versorger", False),
    ("FORTUM.HE", "Fortum", "eu", "Finnland", "Versorger", False),
    ("ELI.BR", "Elia", "eu", "Belgien", "Netze", False),
    ("VIE.PA", "Veolia", "eu", "Frankreich", "Versorger", False),
    ("SU.PA", "Schneider Electric", "eu", "Frankreich", "Energietechnik", False),
    ("ABBN.SW", "ABB", "eu", "Schweiz", "Energietechnik", False),
    ("LAND.SW", "Landis+Gyr", "eu", "Schweiz", "Energietechnik", False),
    ("PRY.MI", "Prysmian", "eu", "Italien", "Stromkabel", False),
    ("NEX.PA", "Nexans", "eu", "Frankreich", "Stromkabel", False),
    ("NKT.CO", "NKT", "eu", "Dänemark", "Stromkabel", False),
    ("AI.PA", "Air Liquide", "eu", "Frankreich", "Wasserstoff", False),
    ("NEL.OL", "Nel", "eu", "Norwegen", "Wasserstoff", False),
    ("ITM.L", "ITM Power", "eu", "Großbritannien", "Wasserstoff", False),
    ("ALFEN.AS", "Alfen", "eu", "Niederlande", "Ladetechnik", False),
    # Welt
    ("NEE", "NextEra Energy", "welt", "USA", "Versorger", True),
    ("CEG", "Constellation Energy", "welt", "USA", "Kernkraft", False),
    ("DUK", "Duke Energy", "welt", "USA", "Versorger", False),
    ("SO", "Southern Company", "welt", "USA", "Versorger", False),
    ("VST", "Vistra", "welt", "USA", "Versorger", False),
    ("XOM", "ExxonMobil", "welt", "USA", "Öl und Gas", True),
    ("CVX", "Chevron", "welt", "USA", "Öl und Gas", False),
    ("COP", "ConocoPhillips", "welt", "USA", "Öl und Gas", False),
    ("LNG", "Cheniere Energy", "welt", "USA", "Öl und Gas", False),
    ("ENB.TO", "Enbridge", "welt", "Kanada", "Öl und Gas", False),
    ("2222.SR", "Saudi Aramco", "welt", "Saudi-Arabien", "Öl und Gas", False),
    ("0857.HK", "PetroChina", "welt", "China", "Öl und Gas", False),
    ("GEV", "GE Vernova", "welt", "USA", "Energietechnik", True),
    ("7011.T", "Mitsubishi Heavy", "welt", "Japan", "Energietechnik", False),
    ("6501.T", "Hitachi", "welt", "Japan", "Energietechnik", False),
    ("BE", "Bloom Energy", "welt", "USA", "Wasserstoff", False),
    ("PLUG", "Plug Power", "welt", "USA", "Wasserstoff", False),
    ("FSLR", "First Solar", "welt", "USA", "Solartechnik", False),
    ("ENPH", "Enphase Energy", "welt", "USA", "Solartechnik", False),
    ("601012.SS", "Longi", "welt", "China", "Solartechnik", False),
    ("300274.SZ", "Sungrow", "welt", "China", "Solartechnik", False),
    ("2208.HK", "Goldwind", "welt", "China", "Windkraft", False),
    ("CCJ", "Cameco", "welt", "Kanada", "Kernkraft", False),
    ("OKLO", "Oklo", "welt", "USA", "Kernkraft", False),
    ("TSLA", "Tesla", "welt", "USA", "Batterien, E-Autos", True),
    ("1211.HK", "BYD", "welt", "China", "Batterien, E-Autos", False),
    ("300750.SZ", "CATL", "welt", "China", "Batterien, E-Autos", False),
]


def reihe(r):
    k = r["indicators"]["quote"][0].get("close") or []
    f = .01 if r["meta"]["currency"] == "GBp" else 1  # London notiert in Pence
    return [(t, v * f) for t, v in zip(r.get("timestamp") or [], k) if v]


def aktien_holen(syms, spanne, schritt):
    """Sammelabfrage, höchstens 20 Firmen je Aufruf: {Kürzel: Antwort}"""
    aus = {}
    for i in range(0, len(syms), 20):
        j = getjson(f"https://query1.finance.yahoo.com/v7/finance/spark?symbols={','.join(syms[i:i + 20])}&range={spanne}&interval={schritt}")
        aus.update({x["symbol"]: x["response"][0] for x in j["spark"]["result"] if x.get("response")})
        time.sleep(.5)
    return aus


def kurs_rund(v):
    return round(v, 3 if v < 10 else 2)


# Kapitalmaßnahmen, die Yahoo in alten Kursen nicht umrechnet: (von, bis vor, Faktor)
KORREKTUR = {
    # Royal Dutch: Teilung 4:1 am 30.6.1997; im Juli 2005 zwei Aktien von Royal Dutch Shell je Aktie
    "SHELL.AS": [("1900-01-01", "1997-07-01", 1 / 4), ("1900-01-01", "2005-07-18", 1 / 2)],
    # Dezember 2010 steht ohne die Teilung 5:1 von 2021 in den Monatskursen
    "VWS.CO": [("2010-12-01", "2011-01-01", 1 / 5)],
    # Vier Aktien statt einer, Umstellung am 7.11.2001 (Geschäftsbericht 2001)
    "EKT.DE": [("1900-01-01", "2001-11-07", 1 / 4)],
    # Vor der Zusammenlegung 2:1 vom 9.7.2001 zieht Yahoo die Kapitalerhöhung von 2009 doppelt ab. Faktor aus den Geschäftsberichten 2000 und 2001
    # (Kurs Ende März 2001 rund 3,60 Euro, Ende März 2002 rund 6,40 Euro)
    "ENEL.MI": [("1900-01-01", "2001-07-09", 1.145)],
    # Kapitalerhöhung September 2025, 15 neue Aktien zu 66,60 DKK auf 7 alte. Yahoo rechnet erst ab dem 8.9. um.
    # Kurs ohne Bezugsrecht 106,21 = (7 x 191,10 + 15 x 66,60) / 22, Faktor 106,21 / 191,10
    "ORSTED.CO": [("1900-01-01", "2025-09-08", .5558)],
}

# Erst ab diesem Tag gehören die Kurse zum heutigen Unternehmen. Davor stand unter demselben Kürzel eine andere Firma oder es gab noch keinen regulären Handel.
BEGINN = {
    "F3C.DE": "2007-05-24",  # Börsengang
    "H2O.DE": "2020-10-12",  # vorher die Mantelgesellschaft S&O Beteiligungen
    "H2A.DE": "2024-02-01",  # vorher der Elektronikhersteller exceet
    "HRPK.DE": "2014-12-01",  # vorher Colexon Energy
    "NEL.OL": "2014-11-01",  # vorher das Biotechunternehmen DiaGenic
    "OKLO": "2024-05-10",  # vorher die Mantelgesellschaft AltC
    "LNG": "1996-07-01",  # vorher das Filmunternehmen Bexy Communications
}


def bereinigt(sym, punkte, spanne):
    """punkte = [(Zeit, Kurs)], spanne = Tage vom Zeitstempel bis zum Schlusskurs. Umgerechnet wird nur, solange der Sprung noch in den Daten steht."""
    ab = BEGINN.get(sym, "")
    punkte = [(t, v) for t, v in punkte if (datetime.fromtimestamp(t, timezone.utc) + timedelta(days=spanne)).strftime("%Y-%m-%d") >= ab]
    roh, neu = [v for _, v in punkte], [v for _, v in punkte]
    tage = [(datetime.fromtimestamp(t, timezone.utc) + timedelta(days=spanne)).strftime("%Y-%m-%d") for t, _ in punkte]
    for von, bis, faktor in KORREKTUR.get(sym, []):
        drin = [i for i, d in enumerate(tage) if von <= d < bis]
        if not drin or drin[-1] + 1 >= len(roh):
            continue
        sprung = roh[drin[-1] + 1] / roh[drin[-1]]
        if abs(math.log(sprung / faktor)) < abs(math.log(sprung)):
            for i in drin:
                neu[i] *= faktor
    return [(t, v) for (t, _), v in zip(punkte, neu)]


def kurven(punkte, teiler):
    """[(Zeit, Kurs)] -> t0, dt, k; teiler 60 = Minuten, 86400 = Tage"""
    z = [int(t // teiler) for t, _ in punkte]
    return {"t0": z[0], "dt": [b - a for a, b in zip(z[:1] + z, z)], "k": [kurs_rund(v) for _, v in punkte]}


def vor_jahren(d, n):
    return d.replace(year=d.year - n, day=28) if (d.month, d.day) == (2, 29) else d.replace(year=d.year - n)


def ab_kurse(tage, tag):
    """Schlusskurs vom oder vor dem Stichtag und die der nächsten Tage, damit die Seite auch mit neueren Live-Kursen den richtigen Vergleich findet: [[Tag, Kurs], ...]"""
    n = tag.toordinal() - 719163
    d = [[int((t + 7200) // 86400), kurs_rund(v)] for t, v in tage]
    vor = [x for x in d if x[0] <= n]
    return vor[-1:] + [x for x in d if n < x[0] <= n + 7]


KURSE = os.path.join(DATA, "kurse")
os.makedirs(KURSE, exist_ok=True)
try:
    alt_k = {f["sym"]: f for f in load("aktien_liste")["firmen"]}
except Exception:
    alt_k = {}
alt_v = {}
for a in AKTIEN:
    try:
        alt_v[a[0]] = load("kurse/" + a[0])
    except Exception:
        pass
liste, fehler, neu = [], [], 0
try:
    alle_sym = [a[0] for a in AKTIEN]
    letzter = lambda q: q["t0"] + sum(q["dt"])
    vormonat = (NOW.replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
    monat_utc = lambda t: datetime.fromtimestamp(t, timezone.utc).strftime("%Y-%m")
    r5, rt = aktien_holen(alle_sym, "5d", "5m"), aktien_holen(alle_sym, "2y", "1d")
    # Wochen- und Monatskurse nur neu holen, wenn eine Woche bzw. ein Monat dazugekommen ist
    rw = aktien_holen([s for s in alle_sym if s not in alt_v or NOW.timestamp() // 86400 - letzter(alt_v[s]["woche"]) > 13], "10y", "1wk")
    rm = aktien_holen([s for s in alle_sym if s not in alt_v or monat_utc(letzter(alt_v[s]["alle"]) * 86400) != vormonat], "max", "1mo")
except Exception as e:
    fehler.append(str(e))
    r5 = {}
for sym, name, gruppe, land, art, haupt in AKTIEN:
    kopf = {"sym": sym, "name": name, "gruppe": gruppe, "land": land, "art": art, **({"haupt": 1} if haupt else {})}
    try:
        if not r5:
            raise ValueError("keine Antwort")
        m, p5, tage = r5[sym]["meta"], reihe(r5[sym]), reihe(rt[sym])
        ort = ZoneInfo(m.get("exchangeTimezoneName") or "Europe/Berlin")
        tag_von = lambda t: datetime.fromtimestamp(t, ort).date()
        pence = m["currency"] == "GBp"
        kurs, zeit = m["regularMarketPrice"] * (.01 if pence else 1), m["regularMarketTime"]
        heute = tag_von(zeit)
        # Der laufende Tag gehört noch nicht zu den Tagesschlusskursen
        tage = [(t, v) for t, v in tage if tag_von(t) < heute and tag_von(t) >= vor_jahren(heute, 1) - timedelta(days=10)]
        if not tage or not p5:
            raise ValueError("keine Kurse")
        p5 = [(t, v) for i, (t, v) in enumerate(p5) if tag_von(t) == heute or t % 900 == 0 or i == 0 or tag_von(p5[i - 1][0]) != tag_von(t)]
        if zeit > p5[-1][0]:
            p5.append((zeit, kurs))
        v = {"kurz": kurven(p5, 60), "tag": kurven([(t + 7200, k) for t, k in tage], 86400)}
        if sym in rw:
            wo = [(t, k) for t, k in reihe(rw[sym]) if tag_von(t) <= heute - timedelta(days=7)]
            # Mittag statt Mitternacht, damit der Kalendertag in jeder Zeitzone derselbe bleibt
            v["woche"] = kurven(bereinigt(sym, [(t + 43200, k) for t, k in wo], 6), 86400)
        else:
            v["woche"] = alt_v[sym]["woche"]
        # Der ganze Verlauf in Monatsschlüssen. Der laufende Monat fehlt, dort steht der aktuelle Kurs.
        if sym in rm:
            r = rm[sym]
            if r["meta"].get("dataGranularity") == "3mo":  # sehr lange Reihen kommen in der Sammelabfrage nur vierteljährlich
                r = getjson(f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?period1=-1000000000&period2={int(NOW.timestamp())}&interval=1mo")["chart"]["result"][0]
                time.sleep(.5)
            monat = lambda t: tag_von(t).strftime("%Y-%m")
            schluss = {monat(t + 7200): k for t, k in reihe(r) if monat(t + 7200) < monat(zeit)}  # je Monat der letzte Kurs, junge Aktien kommen wochenweise
            v["alle"] = kurven(bereinigt(sym, [(datetime.strptime(k, "%Y-%m").replace(hour=12, tzinfo=timezone.utc).timestamp(), x) for k, x in sorted(schluss.items())], 27), 86400)
        else:
            v["alle"] = alt_v[sym]["alle"]
        # Vergleichskurse je Zeitraum, gleiche Regeln wie akReihe() in app.js
        std = [k for t, k in p5 if t <= zeit - 3600]
        ultimo = heute.replace(day=1) - timedelta(days=1)
        vor_monat = ultimo.replace(day=min(heute.day, ultimo.day))
        b = {"std": kurs_rund(std[-1]) if std else None, "woche": ab_kurse(tage, heute - timedelta(days=7)), "monat": ab_kurse(tage, vor_monat),
             "jahr": ab_kurse(tage, vor_jahren(heute, 1)), "zehn": v["woche"]["k"][0], "alle": v["alle"]["k"][0]}
        liste.append({**kopf, "waehrung": "GBP" if pence else m["currency"], "kurs": kurs_rund(kurs), "zeit": zeit, "vortag": kurs_rund(tage[-1][1]), "b": b})
        neu += 1
        if v != alt_v.get(sym):
            with open(os.path.join(KURSE, sym + ".json"), "w", encoding="utf-8") as f:
                json.dump(v, f, separators=(",", ":"))
    except Exception as e:
        fehler.append(f"{name}: {e}")
        if sym in alt_k and sym in alt_v:  # letzter Stand bleibt stehen
            liste.append({**alt_k[sym], **kopf})
if neu:
    for datei in os.listdir(KURSE):  # Firmen, die nicht mehr auf der Liste stehen
        if datei[:-5] not in alle_sym:
            os.remove(os.path.join(KURSE, datei))
    with open(os.path.join(DATA, "aktien_liste.json"), "w", encoding="utf-8") as f:
        json.dump({"stand": stamp(), "firmen": liste}, f, ensure_ascii=False, separators=(",", ":"))
if fehler:
    fail("yahoo/aktien", "; ".join(fehler[:5]))
else:
    ok("yahoo/aktien")

# 18b) Verzeichnis aller in Frankfurt und auf Xetra gehandelten Aktien für die Suche, einmal in der Woche (scripts/aktien_suche.py)
try:
    try:
        alt = datetime.fromisoformat(load("aktien_suche")["stand"].replace("Z", "+00:00"))
    except Exception:
        alt = None
    if not alt or (NOW - alt).days >= 7:
        import aktien_suche
        n = aktien_suche.lauf(get, [(a[0], a[1]) for a in AKTIEN], os.path.join(DATA, "aktien_suche.json"), stamp())
        ok("boerse-frankfurt/verzeichnis")
        log.append(f"     {n} Aktien im Verzeichnis")
except Exception as e:
    fail("boerse-frankfurt/verzeichnis", e)

# 19) Energie der Welt: Primärenergie, Strommix und CO₂ (Our World in Data), Zubau von Solar und Wind (IRENA über Our World in Data).
#     Die Quellen ändern sich nur ein paar Mal im Jahr, daher höchstens einmal in der Woche laden. Fällt eine aus, bleibt ihr letzter Stand stehen.
OWID_GH = "https://raw.githubusercontent.com/owid"
OWID_CH = "https://ourworldindata.org/grapher"
PRIM = {"World": "welt", "Europe": "europa", "Germany": "de"}
MIX_LAND = {"Germany": "Deutschland", "China": "China", "India": "Indien", "United States": "USA", "European Union (27)": "EU", "France": "Frankreich",
            "Poland": "Polen", "United Kingdom": "Großbritannien", "Norway": "Norwegen", "Spain": "Spanien", "Italy": "Italien", "Austria": "Österreich",
            "Denmark": "Dänemark", "Japan": "Japan", "Brazil": "Brasilien", "South Africa": "Südafrika", "Australia": "Australien", "Russia": "Russland", "World": "Welt"}
CO2_LAND = {"China": "China", "United States": "USA", "India": "Indien", "Russia": "Russland", "Japan": "Japan", "Germany": "Deutschland", "United Kingdom": "Großbritannien"}
ZUBAU_LAND = {"China": "china", "United States": "usa", "India": "indien", "Germany": "de", "World": "welt"}


def csv_zeilen(url, timeout=60):
    import csv, io
    return list(csv.DictReader(io.StringIO(get(url, timeout=timeout).decode("utf-8"))))


def zahl(v):
    return float(v) if v not in (None, "") else None


def welt_energie():
    z = csv_zeilen(f"{OWID_GH}/energy-data/master/owid-energy-data.csv")
    prim, mix, strom = {k: [] for k in PRIM.values()}, {}, []
    for r in z:
        land, jahr = r["country"], int(r["year"])
        if land in PRIM and jahr >= 1965 and zahl(r["primary_energy_consumption"]):
            # TWh; dazu die Bevölkerung in Millionen für die Pro-Kopf-Ansicht
            prim[PRIM[land]].append([jahr, *(round(zahl(r[k + "_consumption"]) or 0, 1) for k in ("coal", "oil", "gas", "nuclear", "renewables")),
                                     round(float(r["population"]) / 1e6, 2)])
        if land in MIX_LAND and zahl(r["coal_share_elec"]) is not None and zahl(r["solar_share_elec"]) is not None:
            a = [round(zahl(r[k + "_share_elec"]) or 0, 1) for k in ("coal", "oil", "gas", "nuclear", "hydro", "wind", "solar")]
            mix[MIX_LAND[land]] = {"jahr": jahr, "a": a + [round(max(0, 100 - sum(a)), 1)]}  # die Zeilen sind nach Jahren sortiert, das letzte bleibt stehen
        if land == "World" and jahr >= 2000 and zahl(r["coal_electricity"]) and zahl(r["renewables_electricity"]):
            strom.append([jahr, *(round(zahl(r[k + "_electricity"])) for k in ("coal", "renewables", "gas", "nuclear")), round(zahl(r["electricity_generation"]))])
    if len(prim["welt"]) < 50 or len(mix) < 10 or len(strom) < 20:
        raise ValueError(f"unvollständig: {len(prim['welt'])} Jahre, {len(mix)} Länder, {len(strom)} Jahre Strom")
    return {"primaer": prim, "mix": mix, "strom": strom}


def welt_co2():
    z = csv_zeilen(f"{OWID_GH}/co2-data/master/owid-co2-data.csv")
    jahr = max(int(r["year"]) for r in z if r["country"] == "World" and zahl(r["co2"]))
    welt = [[int(r["year"]), round(zahl(r["co2"]) / 1000, 3)] for r in z if r["country"] == "World" and int(r["year"]) >= 1959 and zahl(r["co2"])]
    laender = {CO2_LAND[r["country"]]: [round(zahl(r[k]), 2) for k in ("share_global_co2", "co2_per_capita", "share_global_cumulative_co2")]
               for r in z if r["country"] in CO2_LAND and int(r["year"]) == jahr}
    kopf = next(round(zahl(r["co2_per_capita"]), 2) for r in z if r["country"] == "World" and int(r["year"]) == jahr)
    if len(welt) < 50 or len(laender) < len(CO2_LAND):
        raise ValueError(f"unvollständig: {len(welt)} Jahre, {len(laender)} Länder")
    return {"co2": {"jahr": jahr, "welt": welt, "laender": laender, "welt_kopf": kopf}}


def welt_zubau():
    out = {}
    for art, datei in (("solar", "installed-solar-pv-capacity"), ("wind", "cumulative-installed-wind-energy-capacity-gigawatts")):
        best = {}
        for r in csv_zeilen(f"{OWID_CH}/{datei}.csv"):
            if r["Entity"] in ZUBAU_LAND:
                wert = next((zahl(v) for k, v in r.items() if k not in ("Entity", "Code", "Year") and re.fullmatch(r"[\d.]+", v or "")), None)
                if wert is not None:
                    best.setdefault(ZUBAU_LAND[r["Entity"]], {})[int(r["Year"])] = wert
        if set(best) != set(ZUBAU_LAND.values()):
            raise ValueError(f"{art}: Länder fehlen, vorhanden {sorted(best)}")
        ende = max(best["welt"])
        jahre = range(ende - 9, ende + 1)
        zu = {k: [round(max(0, b[y] - b[y - 1]), 1) for y in jahre] for k, b in best.items()}
        zu["rest"] = [round(max(0, w - sum(zu[k][i] for k in ("china", "usa", "indien", "de"))), 1) for i, w in enumerate(zu["welt"])]
        out[art] = {"jahre": list(jahre), **zu, "bestand_de": round(best["de"][ende], 1)}
    return {"zubau": out}


try:
    try:
        wd = load("weltdaten")
    except Exception:
        wd = {"geholt": {}}
    for name, f in (("energie", welt_energie), ("co2", welt_co2), ("zubau", welt_zubau)):
        zuletzt = wd["geholt"].get(name)
        if zuletzt and NOW - datetime.fromisoformat(zuletzt.replace("Z", "+00:00")) < timedelta(days=7):
            continue
        try:
            wd.update(f())
            wd["geholt"][name] = stamp()
            ok("owid/" + name)
        except Exception as e:
            fail("owid/" + name, e)
    with open(os.path.join(DATA, "weltdaten.json"), "w", encoding="utf-8") as f:
        json.dump(wd, f, ensure_ascii=False, separators=(",", ":"))
except Exception as e:
    fail("owid", e)

# 20) Eine Woche Strom, damals und heute (SMARD, Stundenwerte in GW). Sommer: Kalenderwoche 22, 2015 und zuletzt.
#     Winter: die Woche mit dem kleinsten Anteil von Wind und Solar am Verbrauch, 2015 und in den letzten zwölf Monaten. Höchstens einmal am Tag geprüft.
WO_F = {"kern": [1224], "bk": [1223], "sk": [4069], "gas": [4071], "sonst": [1227, 1228, 4070], "bio": [4066], "wasser": [1226],
        "wind": [4067, 1225], "solar": [4068], "last": [410]}
SMARD_CD = "https://www.smard.de/app/chart_data"


def ms_berlin(tag):
    return int(datetime(tag.year, tag.month, tag.day, tzinfo=BERLIN).timestamp() * 1000)


def woche_stunden(montag):
    """Stundenwerte einer Woche. Kernenergie fehlt nach dem Ausstieg im April 2023, sonst muss alles da sein."""
    n = (ms_berlin(montag + timedelta(days=7)) - ms_berlin(montag)) // 3600000
    out = {}
    for k, filter_ in WO_F.items():
        summe = [0.0] * n
        for f in filter_:
            try:
                werte = [v for _, v in getjson(f"{SMARD_CD}/{f}/DE/{f}_DE_hour_{ms_berlin(montag)}.json")["series"]][:n]
            except urllib.error.HTTPError as e:
                if f == 1224 and montag.year >= 2023 and e.code == 404:
                    continue
                raise
            if f == 1224 and montag.year >= 2023:
                werte = [v or 0 for v in werte]
            if len(werte) < n or any(v is None for v in werte):
                raise ValueError(f"Woche ab {montag}: Reihe {f} unvollständig")
            summe = [a + b for a, b in zip(summe, werte)]
        out[k] = [round(v / 1000, 1) for v in summe]
    return {"montag": montag.isoformat(), "kw": montag.isocalendar()[1], "jahr": montag.isocalendar()[0], **out}


def dunkelste_woche(von, bis):
    """Montag der vollen Winterwoche (November bis Februar) mit dem kleinsten Anteil von Wind und Solar am Verbrauch, aus Tageswerten"""
    tage = {}
    for f in (4067, 1225, 4068, 410):
        for y in range(von.year, bis.year + 1):
            for ms, v in getjson(f"{SMARD_CD}/{f}/DE/{f}_DE_day_{ms_berlin(datetime(y, 1, 1))}.json")["series"]:
                if v is not None:
                    tage.setdefault(datetime.fromtimestamp(ms / 1000, BERLIN).date(), {})[f] = v
    best = None
    m = von + timedelta(days=-von.weekday() % 7)
    while m + timedelta(days=6) <= bis:
        w = [tage.get(m + timedelta(days=i), {}) for i in range(7)]
        if all(len(t) == 4 for t in w) and all((m + timedelta(days=i)).month in (11, 12, 1, 2) for i in (0, 6)):
            anteil = sum(t[4067] + t[1225] + t[4068] for t in w) / sum(t[410] for t in w)
            if best is None or anteil < best[0]:
                best = (anteil, m)
        m += timedelta(days=7)
    if not best:
        raise ValueError("keine volle Winterwoche gefunden")
    return best[1]


try:
    try:
        wo = load("wochen")
    except Exception:
        wo = {}
    if wo.get("geprueft") != TODAY.isoformat():
        tag = lambda y, w: datetime.fromisocalendar(y, w, 1).date()
        kw22 = tag(TODAY.year, 22)
        if TODAY < kw22 + timedelta(days=9):  # SMARD braucht nach Wochenende noch, bis alle Reihen vollständig sind
            kw22 = tag(TODAY.year - 1, 22)
        ziele = {"sommer_alt": lambda: tag(2015, 22), "sommer_neu": lambda: kw22,
                 "winter_alt": lambda: dunkelste_woche(datetime(2015, 1, 1).date(), datetime(2015, 12, 31).date()),
                 "winter_neu": lambda: dunkelste_woche(TODAY - timedelta(days=365), TODAY - timedelta(days=3))}
        for k, ziel in ziele.items():
            if k.endswith("alt") and k in wo:
                continue  # 2015 ändert sich nicht mehr
            m = ziel()
            if (wo.get(k) or {}).get("montag") != m.isoformat():
                wo[k] = woche_stunden(m)
        wo["geprueft"] = TODAY.isoformat()
        with open(os.path.join(DATA, "wochen.json"), "w", encoding="utf-8") as f:
            json.dump(wo, f, ensure_ascii=False, separators=(",", ":"))
    ok("smard/wochen")
except Exception as e:
    fail("smard/wochen", e)

save("meta", meta)
print(f"fertig nach {time.monotonic() - START:.0f} s", flush=True)
