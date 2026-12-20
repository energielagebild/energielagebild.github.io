"""Einmalige Erkundung der Datenquellen (wird danach wieder entfernt)."""
import json, urllib.request, urllib.parse
UA = {"User-Agent": "Mozilla/5.0 energie-lagebild"}
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=90) as r: return r.read()
B = "https://www.marktstammdatenregister.de/MaStR/Einheit/EinheitJson/GetErweiterteOeffentlicheEinheitStromerzeugung"
for flt in ["Nettonennleistung der Einheit~gt~'99'", "Bruttoleistung der Einheit~gt~'99'"]:
    try:
        q = urllib.parse.urlencode({"sort": "", "page": 1, "pageSize": 5, "group": "", "filter": flt})
        d = json.loads(get(B + "?" + q)); print("TOTAL", d.get("Total"), "KEYS", list(d.keys()))
        if d.get("Data"): print(json.dumps(d["Data"][0], ensure_ascii=False)[:3000]); break
        print(str(d)[:500])
    except Exception as e: print("ERR", flt, e)
