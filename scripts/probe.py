"""Einmalige Erkundung der Datenquellen (wird danach wieder entfernt)."""
import csv, io, json, urllib.request
UA = {"User-Agent": "energie-lagebild/1.0"}
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60) as r: return r.read()
def show(name, f):
    try: f()
    except Exception as e: print(name, "FEHLER", e)
def opsd():
    b = get("https://data.open-power-system-data.org/conventional_power_plants/latest/conventional_power_plants_DE.csv")
    rows = list(csv.DictReader(io.StringIO(b.decode("utf-8"))))
    print("OPSD", len(rows), list(rows[0].keys())); print(rows[0]); print(rows[200])
def bnetza():
    b = get("https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/Versorgungssicherheit/Erzeugungskapazitaeten/Kraftwerksliste/_DL/Kraftwerksliste_CSV.csv?__blob=publicationFile&v=11")
    for enc in ("utf-8-sig", "cp1252"):
        try: t = b.decode(enc); break
        except Exception: pass
    lines = t.splitlines(); print("BNETZA lines", len(lines)); [print(repr(l[:600])) for l in lines[:14]]; print(repr(lines[200][:600]))
def smard():
    idx = json.loads(get("https://www.smard.de/app/chart_data/410/DE/index_quarterhour.json"))["timestamps"]
    d = json.loads(get(f"https://www.smard.de/app/chart_data/410/DE/410_DE_quarterhour_{idx[-1]}.json"))["series"]
    last = [p for p in d if p[1] is not None][-1]; print("SMARD last load", last, "n", len(d))
    for fid in (4067, 4068, 4071, 1223):
        i2 = json.loads(get(f"https://www.smard.de/app/chart_data/{fid}/DE/index_quarterhour.json"))["timestamps"]
        s = json.loads(get(f"https://www.smard.de/app/chart_data/{fid}/DE/{fid}_DE_quarterhour_{i2[-1]}.json"))["series"]
        print("SMARD", fid, [p for p in s if p[1] is not None][-1])
def fc():
    for pt in ("load", "wind_onshore", "solar"):
        d = json.loads(get(f"https://api.energy-charts.info/public_power_forecast?country=de&production_type={pt}&forecast_type=current"))
        print("FC", pt, list(d.keys()), len(d.get("unix_seconds", [])), d.get("unix_seconds", [None])[:1], d.get("unix_seconds", [None])[-1:])
def ipw():
    d = json.loads(get("https://api.energy-charts.info/installed_power?country=de&time_step=yearly&installation_decommission=false"))
    print("IPW", list(d.keys()), d.get("time", [])[-3:], [p["name"] for p in d.get("production_types", [])])
for n, f in (("opsd", opsd), ("bnetza", bnetza), ("smard", smard), ("fc", fc), ("ipw", ipw)): show(n, f)
