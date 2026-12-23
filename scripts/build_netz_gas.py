"""Erkundung: Was steht in OpenStreetMap zu Gasleitungen in Deutschland?"""
import collections, json, sys

from build_netz import in_deutschland, km

drin = in_deutschland()
C = collections.defaultdict(collections.Counter)
ges = 0
for z in open(sys.argv[1], encoding="utf-8"):
    f = json.loads(z.strip().lstrip("\x1e"))
    t, g = f["properties"], f["geometry"]
    if t.get("man_made") != "pipeline" or g["type"] != "LineString":
        C["andere"][(t.get("man_made"), t.get("pipeline"), t.get("substation"), t.get("substance"), t.get("industrial"), g["type"])] += 1
        continue
    s = (t.get("substance") or t.get("type") or "").lower()
    p = g["coordinates"]
    if not any(drin(*q) for q in (p[0], p[len(p) // 2], p[-1])) and p[0][1] < 53.6:
        continue
    k = km(p)
    C["substance"][s] += k
    if "gas" not in s:
        continue
    ges += k
    for a in ("usage", "operator", "owner", "diameter", "pressure", "location", "network", "intermittent", "disused", "abandoned"):
        C[a][t.get(a)] += k
    C["name"][(t.get("name"), t.get("ref"))] += k
    C["usage/operator"][(t.get("usage"), t.get("operator"))] += k
    for a in t:
        C["schluessel"][a] += k
print("Gas km", round(ges))
for a, c in C.items():
    print("##", a, len(c))
    print([(x, round(v)) for x, v in c.most_common(160 if a in ("operator", "name") else 60)])
