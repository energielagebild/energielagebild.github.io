"""Erzeugt assets/netz-strom.json: Leitungen und Umspannwerke des deutschen Stromnetzes ab 110 kV aus OpenStreetMap.

Selten nötig, etwa einmal im Jahr. Braucht osmium-tool und rund 5 GB Platz:
  curl -LO https://download.geofabrik.de/europe/germany-latest.osm.pbf
  osmium tags-filter germany-latest.osm.pbf w/power=line,cable nwr/power=substation -o strom.osm.pbf
  osmium export strom.osm.pbf -f geojsonseq -x print_record_separator=false -u type_id -o strom.geojsonseq
  python3 scripts/build_netz.py strom.geojsonseq

Format: {stand, km: {hgue, 380, 220, 110}, ops: [...], l: [[maske, betreiber, kabel, name, [x0, y0, dx, dy, …]]], s: [[x, y, maske, name]]}
Koordinaten in Tausendstel Grad, ab dem zweiten Punkt als Differenz. Maske: 1 = Gleichstrom, 2 = 380 kV, 4 = 220 kV, 8 = 110 kV
(ein Mast kann mehrere Ebenen tragen).
"""
import collections, datetime, json, math, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOL = 0.0022          # Vereinfachung in Grad Breite, rund 250 m
HGUE, V380, V220, V110 = 1, 2, 4, 8


def zahlen(t):
    out = []
    for x in (t or "").replace(",", ".").split(";"):
        try:
            out.append(float(x))
        except ValueError:
            pass
    return out


def maske(tags):
    """Spannungsebenen einer Leitung; 0 = gehört nicht zum öffentlichen Drehstromnetz ab 110 kV."""
    v, f = zahlen(tags.get("voltage")), zahlen(tags.get("frequency"))
    op = tags.get("operator", "")
    if f and all(15 < x < 17 for x in f):
        return 0  # Bahnstrom: eigenes Netz mit 110 kV und 16,7 Hz
    if not f and "DB Energie" in op:
        return 0
    if len(f) == len(v) and any(15 < x < 17 for x in f):
        v = [a for a, b in zip(v, f) if not 15 < b < 17]
    m = 0
    if f and all(x == 0 for x in f):
        return HGUE if max(v, default=0) >= 100_000 else 0
    for x in v:
        m |= V380 if x >= 300_000 else V220 if x >= 200_000 else V110 if 100_000 <= x < 160_000 else 0
    return m


def km(p):
    s = 0
    for (a, b), (c, d) in zip(p, p[1:]):
        s += math.hypot((c - a) * math.cos(math.radians((b + d) / 2)), d - b) * 111.2
    return s


def rdp(p, tol):
    """Douglas-Peucker, Endpunkte bleiben erhalten."""
    keep, st = {0, len(p) - 1}, [(0, len(p) - 1)]
    k = math.cos(math.radians(p[0][1]))
    while st:
        a, b = st.pop()
        ax, ay, bx, by = p[a][0] * k, p[a][1], p[b][0] * k, p[b][1]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        best, bi = tol, None
        for i in range(a + 1, b):
            x, y = p[i][0] * k, p[i][1]
            t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / L)) if L else 0
            d = math.hypot(x - ax - t * dx, y - ay - t * dy)
            if d > best:
                best, bi = d, i
        if bi:
            keep.add(bi)
            st += [(a, bi), (bi, b)]
    return [p[i] for i in sorted(keep)]


def ketten(ways):
    """Hängt Teilstücke mit gleichen Eigenschaften an Punkten zusammen, an denen genau zwei enden."""
    ends = collections.defaultdict(list)
    for i, w in enumerate(ways):
        ends[w[0]].append(i)
        ends[w[-1]].append(i)
    used, out = set(), []
    for i in range(len(ways)):
        if i in used:
            continue
        used.add(i)
        line = list(ways[i])
        for _ in range(2):
            while True:
                nxt = [j for j in ends[line[-1]] if j not in used]
                if len(ends[line[-1]]) != 2 or not nxt:
                    break
                j = nxt[0]
                used.add(j)
                w = ways[j]
                line += w[1:] if w[0] == line[-1] else w[-2::-1]
            line.reverse()
        out.append(line)
    return out


def kodiere(p):
    q = []
    for x, y in p:
        a = [round(x * 1000), round(y * 1000)]
        if not q or q[-1] != a:
            q.append(a)
    if len(q) < 2:
        return None
    out = list(q[0])
    for a, b in zip(q, q[1:]):
        out += [b[0] - a[0], b[1] - a[1]]
    return out


def betreiber(s):
    s = (s or "").split(";")[0].strip()
    for a, b in {"TenneT": "TenneT", "Amprion": "Amprion", "50Hertz": "50Hertz", "TransnetBW": "TransnetBW", "Transnet BW": "TransnetBW"}.items():
        if a.lower() in s.lower():
            return b
    return s


def schreibe(leitungen, werke, stand):
    """leitungen: [(maske, betreiber, kabel, name, [(lon, lat), …])], werke: [(lon, lat, maske, name)]"""
    grp = collections.defaultdict(list)
    for m, op, kab, name, p in leitungen:
        grp[(m, op, kab, name)].append([tuple(x) for x in p])
    ops, L, sumkm = [], [], collections.Counter()
    for (m, op, kab, name), ways in sorted(grp.items(), key=lambda t: (-t[0][0], str(t[0]))):
        if op not in ops:
            ops.append(op)
        for p in ketten(ways):
            for b, k in ((HGUE, "hgue"), (V380, "380"), (V220, "220"), (V110, "110")):
                if m & b:
                    sumkm[k] += km(p)
            c = kodiere(rdp(p, TOL))
            if c:
                L.append([m, ops.index(op), kab, name, c])
    d = {"stand": stand, "km": {k: round(v) for k, v in sumkm.items()}, "ops": ops, "l": L,
         "s": [[round(x * 1000), round(y * 1000), m, n] for x, y, m, n in werke]}
    f = ROOT / "assets/netz-strom.json"
    f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    print(f"{f.name}: {len(L)} Linienzüge, {sum(len(x[4]) // 2 for x in L)} Punkte, {len(werke)} Umspannwerke, {f.stat().st_size // 1024} kB, km {dict(d['km'])}")


def in_deutschland():
    """Prüft, ob ein Punkt innerhalb der Grenzen aus assets/geo.json liegt."""
    g = next(f for f in json.loads((ROOT / "assets/geo.json").read_text())["countries"] if f["id"] == "DE")["geometry"]
    ringe = [r for p in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]) for r in p]

    def drin(x, y):
        n = False
        for r in ringe:
            for (ax, ay), (bx, by) in zip(r, r[1:]):
                if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
                    n = not n
        return n
    return drin


def mitte(g):
    c = g["coordinates"]
    while isinstance(c[0], list) and isinstance(c[0][0], list):
        c = c[0]
    c = c if isinstance(c[0], list) else [c]
    return sum(p[0] for p in c) / len(c), sum(p[1] for p in c) / len(c)


def main():
    drin = in_deutschland()
    leitungen, W, gesehen, F, DC = [], [], set(), collections.Counter(), collections.Counter()
    for zeile in open(sys.argv[1], encoding="utf-8"):
        f = json.loads(zeile.strip().lstrip("\x1e"))
        t, g = f["properties"], f["geometry"]
        art = t.get("power")
        if art in ("line", "cable") and g["type"] == "LineString":
            m = maske(t)
            p = g["coordinates"]
            # Leitungen im Land, dazu Seekabel vor der Küste
            if not m or f["id"] in gesehen or not (any(drin(*q) for q in (p[0], p[len(p) // 2], p[-1])) or (m & HGUE or art == "cable") and p[0][1] > 53.6):
                continue
            gesehen.add(f["id"])
            F[(t.get("frequency"), t.get("voltage"))] += 1
            name = (t.get("name") or t.get("ref") or "").split(";")[0].strip() if m & (HGUE | V380 | V220) else ""
            if m == HGUE:
                DC[(t.get("name"), t.get("operator"), t.get("voltage"))] += km(p)
            leitungen.append((m, betreiber(t.get("operator")), int(art == "cable"), name, p))
        elif art == "substation" and g["type"] != "LineString":
            m = maske({"voltage": t.get("voltage"), "operator": t.get("operator", ""), "frequency": t.get("frequency")})
            x, y = mitte(g)
            if m & (V380 | V220) and drin(x, y) and not any(abs(x - a) < .004 and abs(y - b) < .003 for a, b, *_ in W):
                W.append((x, y, m, (t.get("name") or "").strip()))
    print("Frequenz, Spannung", F.most_common(40))
    print("Gleichstrom", [(k, round(v)) for k, v in DC.most_common(60)])
    print("Betreiber", collections.Counter(x[1] for x in leitungen).most_common(50))
    schreibe(leitungen, W, datetime.date.today().isoformat())


if __name__ == "__main__":
    main()
