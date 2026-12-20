#!/usr/bin/env python3
"""Aktualisiert die Daten des Energie-Lagebilds.

Läuft stündlich in GitHub Actions. Jede Quelle wird einzeln abgefragt; schlägt
eine fehl, bleiben ihre letzten Daten stehen. Nur Standardbibliothek.
"""
import json, os, re, sys, html, time
import urllib.request, urllib.error
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

DATA = os.path.join(os.path.dirname(__file__), "..", "data")
BERLIN = ZoneInfo("Europe/Berlin")
NOW = datetime.now(timezone.utc)
TODAY = NOW.astimezone(BERLIN).date()
UA = {"User-Agent": "energie-lagebild/1.0 (+github pages dashboard)"}
EC = "https://api.energy-charts.info"
log = []


def get(url, headers=None, timeout=40):
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 2:
                raise
            time.sleep(8 * (attempt + 1))  # Energy-Charts drosselt bei vielen Abfragen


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


def fail(src, e):
    prev = meta["sources"].get(src, {})
    meta["sources"][src] = {**prev, "ok": False, "error": str(e)[:200], "tried": stamp()}
    log.append(f"FAIL {src}: {e}")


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
def power_today(country):
    d = TODAY.isoformat()
    return getjson(f"{EC}/public_power?country={country}&start={d}&end={d}")


GROUPS = {
    "wind": ["Wind onshore", "Wind offshore"], "solar": ["Solar"],
    "bio": ["Biomass", "Hydro Run-of-River", "Hydro water reservoir", "Geothermal"],
    "gas": ["Fossil gas"], "kohle": ["Fossil brown coal / lignite", "Fossil hard coal"],
    "rest": ["Fossil oil", "Fossil coal-derived gas", "Others", "Waste", "Hydro pumped storage", "Nuclear"],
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
                if v is not None and v > 0:
                    s += v; anyv = True
            row[g] = round(s / 1000, 2)
        lv = by.get("Load", [None] * (i + 1))[i]
        row["last"] = round(lv / 1000, 2) if lv is not None else None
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
        ts = [t for t, v in zip(pp["unix_seconds"], pp["production_types"][0]["data"]) if v is not None]
        bis = datetime.fromtimestamp(ts[-1], BERLIN).strftime("%H:%M") if ts else ""
        save("strommix", {"stand": stamp(), "zeitraum": f"heute 00:00–{bis} Uhr", "rows": mix, "series": series})
        if share is not None:
            setk("ee_heute", label="Erneuerbare an der Last heute", wert=round(share, 1), einheit="%",
                 kontext=f"Tagesmittel bis {bis} Uhr · zuletzt {de_num(share_now or share, 0)} %",
                 bewertung="gut" if share >= 50 else "schlecht", quelle="Energy-Charts (Fraunhofer ISE), live",
                 link="https://www.energy-charts.info/charts/power/chart.htm?l=de&c=DE")
        ok("energy-charts/public_power")
except Exception as e:
    fail("energy-charts/public_power", e)

# 2) Day-Ahead-Preis heute
try:
    d = TODAY.isoformat()
    pr = getjson(f"{EC}/price?bzn=DE-LU&start={d}&end={d}")
    rows = []
    for t, p in zip(pr["unix_seconds"], pr["price"]):
        if p is None:
            continue
        lt = datetime.fromtimestamp(t, BERLIN)
        if lt.date() != TODAY:
            continue
        rows.append({"zeit": lt.strftime("%H:%M"), "preis": p})
    if rows:
        ps = [r["preis"] for r in rows]
        avg = sum(ps) / len(ps)
        save("dayahead", {"stand": stamp(), "datum": TODAY.isoformat(), "rows": rows})
        setk("boerse", label="Börsenstrompreis heute (Day-Ahead)", wert=round(avg, 2), einheit="€/MWh",
             kontext=f"Spanne {de_num(min(ps),0)}–{de_num(max(ps),0)} €/MWh", bewertung="neutral",
             quelle=f"Energy-Charts / BNetzA SMARD, DE-LU, {TODAY.strftime('%d.%m.%Y')}",
             link="https://www.energy-charts.info/charts/price_spot_market/chart.htm?l=de&c=DE")
        ok("energy-charts/price")
except Exception as e:
    fail("energy-charts/price", e)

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
    if len(rows) >= 7:
        save("ee30", {"stand": stamp(), "rows": rows})
        ok("energy-charts/ren_share_daily_avg")
    else:
        raise ValueError(f"nur {len(rows)} Tage")
except Exception as e:
    fail("energy-charts/ren_share_daily_avg", e)

# 4) Europa live: EE-Anteil an der Last heute je Land
EU = [("de", "Deutschland"), ("fr", "Frankreich"), ("es", "Spanien"), ("it", "Italien"), ("pl", "Polen"),
      ("nl", "Niederlande"), ("at", "Österreich"), ("se", "Schweden"), ("no", "Norwegen"),
      ("ch", "Schweiz"), ("be", "Belgien"), ("cz", "Tschechien"), ("pt", "Portugal"),
      ("dk", "Dänemark"), ("fi", "Finnland"), ("hu", "Ungarn"), ("gr", "Griechenland"), ("ro", "Rumänien"),
      ("ie", "Irland"), ("sk", "Slowakei"), ("si", "Slowenien"), ("hr", "Kroatien"), ("bg", "Bulgarien"),
      ("ee", "Estland"), ("lt", "Litauen"), ("lv", "Lettland")]
try:
    out = []
    for code, name in EU:
        try:
            time.sleep(2.5)
            pp = power_today(code)
            sh = next((mean(p["data"]) for p in pp["production_types"] if p["name"] == "Renewable share of load"), None)
            if sh is not None:
                out.append({"land": name, "code": code.upper(), "anteil": round(min(sh, 100), 1)})
        except Exception as e:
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
]
KEYWORDS = re.compile(r"energ|strom|erdgas|gaspreis|gasspeicher|heizöl|ölpreis|\boil\b|crude|opec|\bgas\b|lng|windkraft|windenerg|offshore|solar|photovolt|kohle|coal|atomkraft|nuclear|kraftwerk|stromnetz|\bgrid\b|power|wärmepumpe|heizung|co2|emission|wasserstoff|hydrogen|batterie|battery|refiner|pipeline|electric", re.I)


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
def looks_english(t):
    words = re.findall(r"[A-Za-zÄÖÜäöüß]+", t)
    return len(words) >= 3 and len(EN_WORDS.findall(t)) / len(words) > 0.08 and not re.search(r"[äöüß]", t)

def translate(text):
    """Übersetzt Englisch → Deutsch über den freien Google-Übersetzer-Endpunkt (ohne Schlüssel)."""
    from urllib.parse import quote
    url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=de&dt=t&q=" + quote(text[:1800])
    js = json.loads(get(url, timeout=20))
    out = "".join(seg[0] for seg in js[0] if seg and seg[0]).strip()
    if not out:
        raise ValueError("leere Übersetzung")
    return out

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
items, feeds_ok = [], 0
for url, name, region, needs_filter in FEEDS:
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
            date = parse_date(it.findtext("pubDate") or it.findtext("a:updated", namespaces=ns) or "")
            if not title or not link.startswith("http") or not date:
                continue
            CE = "{http://purl.org/rss/1.0/modules/content/}encoded"
            desc = it.findtext("description") or it.findtext("a:summary", namespaces=ns) or it.findtext(CE) or it.findtext("a:content", namespaces=ns) or ""
            teaser = clean_text(desc)
            if needs_filter and not KEYWORDS.search(title + " " + teaser[:200]):
                continue
            if NOW - date > timedelta(days=10):
                continue
            items.append({"datum": date.astimezone(BERLIN).date().isoformat(), "ts": date.isoformat(),
                          "titel": html.unescape(re.sub(r"<[^>]+>", "", title)), "region": region, "quelle": name, "url": link, "teaser": teaser})
            n += 1
            if n >= 6:
                break
        feeds_ok += 1
        log.append(f"  feed {name}: {n}")
    except Exception as e:
        log.append(f"  feed {name}: {e}")
if feeds_ok and items:
    seen, rows = set(), []
    for it in sorted(items, key=lambda r: r["ts"], reverse=True):
        k = it["url"]
        if k in seen:
            continue
        seen.add(k)
        prev = old_by_url.get(k) or {}
        for f in ("zusammenfassung", "titel_de", "teaser_de"):
            if prev.get(f):
                it[f] = prev[f]
        rows.append(it)
    # Englische Meldungen ins Deutsche übersetzen (bereits übersetzte werden aus dem alten Stand übernommen)
    n_tr = 0
    for it in rows[:36]:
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
            break
    log.append(f"  übersetzt: {n_tr}")
    save("news", {"stand": stamp(), "rows": rows[:36]})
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


start14 = (TODAY - timedelta(days=13)).isoformat()
try:
    pr = getjson(f"{EC}/price?bzn=DE-LU&start={start14}&end={TODAY.isoformat()}")
    save("heat_preis", {"stand": stamp(), "einheit": "€/MWh", "rows": hourly_grid(pr["unix_seconds"], pr["price"])})
    ok("energy-charts/heat_preis")
except Exception as e:
    fail("energy-charts/heat_preis", e)
time.sleep(2.5)
try:
    pp = getjson(f"{EC}/public_power?country=de&start={start14}&end={TODAY.isoformat()}")
    share = next((p["data"] for p in pp["production_types"] if p["name"] == "Renewable share of load"), None)
    if share:
        save("heat_ee", {"stand": stamp(), "einheit": "%", "rows": hourly_grid(pp["unix_seconds"], share)})
        ok("energy-charts/heat_ee")
    else:
        fail("energy-charts/heat_ee", "kein Anteil in Antwort")
except Exception as e:
    fail("energy-charts/heat_ee", e)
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
        req = urllib.request.Request(EC + path, headers={**UA, "Origin": "https://toms865.github.io"})
        with urllib.request.urlopen(req, timeout=40) as r:
            cors = r.headers.get("Access-Control-Allow-Origin")
            vals = freq_values(json.loads(r.read()))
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
        req = urllib.request.Request(proxy + "/frequenz?s=300", headers={**UA, "Origin": "https://toms865.github.io"})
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

save("meta", meta)
print("\n".join(log))
