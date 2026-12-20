"""Einmalige Erkundung der Datenquellen (wird danach wieder entfernt)."""
import json, urllib.request, urllib.parse
UA = {"User-Agent": "Mozilla/5.0 energie-lagebild"}
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=90) as r: return r.read()
B = "https://www.marktstammdatenregister.de/MaStR/Einheit/EinheitJson/GetErweiterteOeffentlicheEinheitStromerzeugung"
for flt in ["MaStR-Nr. der Einheit~eq~'SEE999966551940'", "MaStRNummer~eq~'SEE999966551940'", "Energieträger~eq~'2408'~and~Nettonennleistung der Einheit~gt~'300'"]:
    try:
        q = urllib.parse.urlencode({"sort": "", "page": 1, "pageSize": 3, "group": "", "filter": flt})
        d = json.loads(get(B + "?" + q)); print("FLT", flt, "TOTAL", d.get("Total"), d.get("Errors"))
        for x in (d.get("Data") or [])[:2]: print("  ", x.get("MaStRNummer"), x.get("EinheitName"), x.get("EnergietraegerName"), x.get("Nettonennleistung"), x.get("Breitengrad"), x.get("Laengengrad"), x.get("BetriebsStatusName"))
    except Exception as e: print("ERR", flt, e)
