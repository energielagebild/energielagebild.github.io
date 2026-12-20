"""Einmalige Erkundung der Datenquellen (wird danach wieder entfernt)."""
import json, urllib.request, urllib.parse, collections
UA = {"User-Agent": "Mozilla/5.0 energie-lagebild"}
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120) as r: return r.read()
B = "https://www.marktstammdatenregister.de/MaStR/Einheit/EinheitJson/GetErweiterteOeffentlicheEinheitStromerzeugung"
q = urllib.parse.urlencode({"sort": "", "page": 1, "pageSize": 3000, "group": "", "filter": "Nettonennleistung der Einheit~gt~'99999'"})
d = json.loads(get(B + "?" + q)); D = d["Data"]; print("TOTAL", d["Total"], len(D))
print("ET", collections.Counter((x["EnergietraegerName"], x["BetriebsStatusName"]) for x in D).most_common(40))
print("KEYS", [k for k in D[0].keys()])
x = next(x for x in D if x["EnergietraegerName"] == "Wasser"); print("WASSER", {k: v for k, v in x.items() if v not in (None, "", False)})
print("PLZ fehlt", sum(1 for x in D if not x.get("Plz")), "KOORD", sum(1 for x in D if x.get("Breitengrad")))
