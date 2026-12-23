"""Erzeugt assets/netz-strom.json: Leitungen und Umspannwerke des deutschen Stromnetzes ab 110 kV aus OpenStreetMap.

Aufruf (selten nötig, etwa einmal im Jahr):  python3 scripts/build_netz.py
Ein Abruf je Bundesland über die Overpass-API, Zwischenstände liegen in .netz-cache/ (nicht im Repo).

Format: {stand, quelle, km: {hgue, 380, 220, 110}, ops: [...], l: [[maske, betreiber, kabel, name, [x0, y0, dx, dy, …]]], s: [[x, y, maske, name]]}
Koordinaten in Tausendstel Grad, ab dem zweiten Punkt als Differenz. Maske: 1 = Gleichstrom, 2 = 380 kV, 4 = 220 kV, 8 = 110 kV
(ein Mast kann mehrere Ebenen tragen).
"""
import collections, datetime, json, math, pathlib, sys, time, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / ".netz-cache"
API = "https://overpass-api.de/api/interpreter"
LAENDER = "BB BE BW BY HB HE HH MV NI NW RP SH SL SN ST TH".split()
HV = '["voltage"~"(^|;) *(1[0-5][0-9]{4}|[2-9][0-9]{5}) *(;|$)"]'
TOL = 0.0022          # Vereinfachung in Grad Breite, rund 250 m
HGUE, V380, V220, V110 = 1, 2, 4, 8


def overpass(name, q):
    CACHE.mkdir(exist_ok=True)
    f = CACHE / f"{name}.json"
    if f.exists():
        return json.loads(f.read_text())["elements"]
    for n in range(5):
        try:
            req = urllib.request.Request(API, urllib.parse.urlencode({"data": q}).encode(), {"User-Agent": "netzkarte-build/1.0"})
            d = json.loads(urllib.request.urlopen(req, timeout=600).read())
            if "error" in (d.get("remark") or ""):
                raise RuntimeError(d["remark"])
            f.write_text(json.dumps(d))
            time.sleep(4)
            return d["elements"]
        except Exception as e:  # Overpass ist oft kurz überlastet
            print(f"  {name}: {e}, neuer Versuch", file=sys.stderr)
            time.sleep(20 * (n + 1))
    raise SystemExit(f"{name}: Overpass antwortet nicht")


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


def schreibe(leitungen, werke, stand, quelle):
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
    d = {"stand": stand, "quelle": quelle, "km": {k: round(v) for k, v in sumkm.items()}, "ops": ops, "l": L,
         "s": [[round(x * 1000), round(y * 1000), m, n] for x, y, m, n in werke]}
    f = ROOT / "assets/netz-strom.json"
    f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    print(f"{f.name}: {len(L)} Linienzüge, {sum(len(x[4]) // 2 for x in L)} Punkte, {len(werke)} Umspannwerke, {f.stat().st_size // 1024} kB, km {dict(d['km'])}")


def main():
    ways, werke = {}, {}
    for l in LAENDER:
        a = f'area["ISO3166-2"="DE-{l}"]->.a;'
        for w in overpass(f"linien-{l}", f'[out:json][timeout:300];{a}way["power"~"^(line|cable)$"]{HV}(area.a);out tags geom;'):
            ways[w["id"]] = w
        for s in overpass(f"werke-{l}", f'[out:json][timeout:300];{a}nwr["power"="substation"]["voltage"~"(220|3[0-9]0|400)000"](area.a);out tags center;'):
            werke[(s["type"], s["id"])] = s
        print(l, len(ways), "Leitungsstücke", len(werke), "Umspannwerke")
    # Anbindungen der Windparks und Seekabel außerhalb der Küstengewässer
    for w in overpass("see", '[out:json][timeout:300];way["power"="cable"]["operator"~"TenneT|50Hertz|NordLink|Baltic Cable"]' + HV + "(53.2,5.8,55.95,14.9);out tags geom;"):
        ways[w["id"]] = w
    leitungen = []
    for w in ways.values():
        t = w["tags"]
        m = maske(t)
        g = [(p["lon"], p["lat"]) for p in w.get("geometry", []) if p]
        if m and len(g) > 1:
            name = (t.get("name") or t.get("ref") or "").split(";")[0].strip() if m & (HGUE | V380 | V220) else ""
            leitungen.append((m, betreiber(t.get("operator")), int(t["power"] == "cable"), name, g))
    print("Frequenzen", collections.Counter(w["tags"].get("frequency") for w in ways.values()).most_common(12))
    print("Spannungen", collections.Counter(w["tags"].get("voltage") for w in ways.values()).most_common(40))
    print("Gleichstrom", collections.Counter((w["tags"].get("name"), w["tags"].get("operator"), w["tags"].get("voltage")) for w in ways.values() if maske(w["tags"]) == HGUE).most_common(60))
    print("Betreiber", collections.Counter(x[1] for x in leitungen).most_common(60))
    W = []
    for s in werke.values():
        t, c = s["tags"], s.get("center") or s
        m = maske({"voltage": t.get("voltage"), "operator": t.get("operator", "")})
        if m & (V380 | V220):
            W.append((c["lon"], c["lat"], m, (t.get("name") or "").strip()))
    schreibe(leitungen, W, datetime.date.today().isoformat(), "OpenStreetMap")


if __name__ == "__main__":
    main()
