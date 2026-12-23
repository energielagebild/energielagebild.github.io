"""Erzeugt assets/netz-strom.json: Leitungen und Umspannwerke des deutschen Stromnetzes ab 110 kV aus OpenStreetMap.

Selten nötig, etwa einmal im Jahr. Braucht osmium-tool und rund 5 GB Platz:
  curl -LO https://download.geofabrik.de/europe/germany-latest.osm.pbf
  osmium tags-filter germany-latest.osm.pbf w/power=line,cable nwr/power=substation -o strom.osm.pbf
  osmium export strom.osm.pbf -f geojsonseq -x print_record_separator=false -u type_id -o strom.geojsonseq
  osmium tags-filter -R germany-latest.osm.pbf r/route=power -o trassen.osm.pbf && osmium cat trassen.osm.pbf -o trassen.opl
  python3 scripts/build_netz.py strom.geojsonseq trassen.opl

Format: {stand, km: {hgue, 380, 220, 110}, ops: [...], l: [[maske, betreiber, kabel, name, [x0, y0, dx, dy, …]]], s: [[x, y, maske, name]]}
Koordinaten in Tausendstel Grad, ab dem zweiten Punkt als Differenz. Maske: 1 = Gleichstrom, 2 = 380 kV, 4 = 220 kV, 8 = 110 kV
(ein Mast kann mehrere Ebenen tragen).
"""
import collections, datetime, json, math, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOL = 0.0022          # Vereinfachung in Grad Breite, rund 250 m
HGUE, V380, V220, V110 = 1, 2, 4, 8
STUMMEL = 0.4         # km: kürzere lose Enden (Portale in Umspannwerken) entfallen

# Kabelabschnitte liegen teils schon, übertragen aber noch keinen Strom (Stand 12/2026)
IM_BAU = re.compile(r"s(ü|ue)d(ost)?link|bornholm|a-nord|neuconnect|balwin|lanwin|borwin ?[46]|dolwin ?4", re.I)
# Eingetragene Namen, die es nicht mehr gibt oder die nur anders geschrieben sind: (Muster, Name im Höchstspannungsnetz, Name bei 110 kV)
BETREIBER = [(re.compile(a, re.I), b, c) for a, b, c in [
    (r"tennet|transpower", "TenneT", "TenneT"), (r"amprion", "Amprion", "Amprion"), (r"50 ?hertz", "50Hertz", "50Hertz"),
    (r"transnet ?bw|enbw transport", "TransnetBW", "TransnetBW"),
    (r"^vattenfall.*(berlin)", "50Hertz", "Stromnetz Berlin"), (r"^vattenfall.*(hamburg)|^hew$", "50Hertz", "Hamburger Energienetze"), (r"^vattenfall", "50Hertz", ""),
    (r"stromnetz hamburg|hamburger energienetze", "Hamburger Energienetze", "Hamburger Energienetze"), (r"stromnetz berlin", "Stromnetz Berlin", "Stromnetz Berlin"),
    (r"^rwe|westnetz", "Amprion", "Westnetz"), (r"netze ?bw|^enbw|energieversorgung schwaben|^evs|neckarwerke", "TransnetBW", "Netze BW"),
    (r"e\.?dis|e\.?on.?edis", "50Hertz", "E.DIS"), (r"avacon", "TenneT", "Avacon Netz"), (r"schleswig-holstein|^hsn$", "TenneT", "Schleswig-Holstein Netz"),
    (r"bayernwerk", "TenneT", "Bayernwerk Netz"), (r"westfalen.?weser", "TenneT", "Westfalen Weser Netz"), (r"^e\.?on", "TenneT", ""),
    (r"mitnetz|enviam", "50Hertz", "Mitnetz Strom"), (r"th(ü|ue)ringer.energienetze", "50Hertz", "Thüringer Energienetze"), (r"wemag", "50Hertz", "WEMAG Netz"),
    (r"lechwerke|^lew\b", "Amprion", "LVN (Lechwerke)"), (r"enervie|mark-e", "Amprion", "Enervie Vernetzt"), (r"pfalzwerke", "Amprion", "Pfalzwerke Netz"),
    (r"n-energie|n-ergie", "TenneT", "N-ERGIE Netz"), (r"wesernetz|swb netz", "Wesernetz", "Wesernetz"), (r"^syna|s(ü|ue)wag", "Amprion", "Syna"),
    (r"sachsenenergie|drewag", "50Hertz", "SachsenNetze"), (r"wsw", "WSW Netz", "WSW Netz"), (r"mvv", "MVV Netze", "MVV Netze"),
    (r"^bahn$|^sbb$|^sma$|tr(ä|ae)ger|windkraft|windpower|gmbh & co", "", ""),
]]
HGUE_OP = {"ALEGrO": "Amprion, Elia", "Ultranet": "Amprion, TransnetBW", "Baltic Cable": "Baltic Cable", "Kontek": "50Hertz, Energinet",
           "NordLink": "TenneT, Statnett", "COBRAcable": "TenneT, Energinet"}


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
    for i, x in enumerate(v):
        dc = len(f) == len(v) and f[i] == 0 or x in (250_000, 300_000, 320_000, 450_000) or x > 500_000
        m |= (HGUE if x >= 100_000 else 0) if dc else V380 if x >= 300_000 else V220 if x >= 200_000 else V110 if 100_000 <= x < 130_000 else 0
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
    """ways: [(maske, betreiber, kabel, name, punkte)]. Legt doppelt gezeichnete Abschnitte zusammen und verbindet alles, was ohne
    Abzweig und mit gleichen Eigenschaften weiterläuft. Kurze lose Enden entfallen."""
    kanten = {}
    for m, op, kab, name, p in ways:
        for a, b in zip(p, p[1:]):
            if a == b:
                continue
            k = (a, b) if a < b else (b, a)
            alt = kanten.get(k)
            kanten[k] = (alt[0] | m, alt[1] or op, alt[2] & kab, alt[3] or name) if alt else (m, op, kab, name)
    nb = collections.defaultdict(list)
    for a, b in kanten:
        nb[a].append(b)
        nb[b].append(a)
    art = lambda a, b: kanten[(a, b) if a < b else (b, a)]
    durch = lambda q: len(nb[q]) == 2 and art(q, nb[q][0]) == art(q, nb[q][1])
    offen, out = set(kanten), []

    def lauf(a, b):
        line = [a, b]
        offen.discard((a, b) if a < b else (b, a))
        while durch(line[-1]):
            q = line[-1]
            c = nb[q][0] if nb[q][1] == line[-2] else nb[q][1]
            k = (q, c) if q < c else (c, q)
            if k not in offen:
                break
            offen.discard(k)
            line.append(c)
        return line
    for a in list(nb):
        if not durch(a):
            for b in nb[a]:
                if ((a, b) if a < b else (b, a)) in offen:
                    out.append((art(a, b), lauf(a, b)))
    while offen:  # Ringe
        a, b = next(iter(offen))
        out.append((art(a, b), lauf(a, b)))
    return [(e, p) for e, p in out if km(p) >= STUMMEL or len(nb[p[0]]) > 1 and len(nb[p[-1]]) > 1]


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


def betreiber(s, m):
    s = (s or "").split(";")[0].replace("_", " ").strip()
    if m == HGUE:
        return s
    for muster, hoch, mittel in BETREIBER:
        if muster.search(s):
            return hoch if m & (V380 | V220) else mittel
    return re.sub(r",? (GmbH|AG|SE)$", "", s)


def gleichstrom(name, op):
    """Einheitliche Namen der Gleichstromverbindungen."""
    w = re.search(r"(Bor|Dol|Hel|Syl)win ?(\d)( & 2)?", name, re.I)
    if w:
        return f"{w[1].capitalize()}Win{w[2]}" + (" und DolWin2" if w[3] else ""), "TenneT"
    for a, b in {"lüttich": "ALEGrO", "ultranet": "Ultranet", "baltic": "Baltic Cable", "kontek": "Kontek", "nordlink": "NordLink", "cobra": "COBRAcable"}.items():
        if a in name.lower():
            return b, HGUE_OP[b]
    return name, op


def schreibe(leitungen, werke, stand):
    """leitungen: [(maske, betreiber, kabel, name, [(lon, lat), …])], werke: [(lon, lat, maske, name)]"""
    ops, L, sumkm = [], [], collections.Counter()
    for (m, op, kab, name), p in sorted(ketten(leitungen), key=lambda t: (-t[0][0], str(t[0]), t[1])):
        for b, k in ((HGUE, "hgue"), (V380, "380"), (V220, "220"), (V110, "110")):
            if m & b:
                sumkm[k] += km(p)
        c = kodiere(rdp(p, TOL))
        if c:
            if op not in ops:
                ops.append(op)
            L.append([m, ops.index(op), kab, name, c])
    d = {"stand": stand, "km": {k: round(v) for k, v in sumkm.items()}, "ops": ops, "l": L,
         "s": [[round(x * 1000), round(y * 1000), m, n] for x, y, m, n in werke]}
    f = ROOT / "assets/netz-strom.json"
    f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    print(f"{f.name}: {len(L)} Linienzüge, {sum(len(x[4]) // 2 for x in L)} Punkte, {len(werke)} Umspannwerke, {f.stat().st_size // 1024} kB, km {dict(d['km'])}")


def ultranet(datei):
    """Ultranet läuft über Masten bestehender Leitungen: seine Wege stehen in den Trassen-Relationen."""
    wege = set()
    for z in open(datei, encoding="utf-8") if datei else []:
        t = re.search(r" T(\S*)", z)
        if t and re.search("ultranet", t[1], re.I):
            print("Trasse", z.split()[0], t[1][:300])
            wege |= set(re.findall(r"w(\d+)@", z))
    return wege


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
    ultra = ultranet(sys.argv[2] if len(sys.argv) > 2 else None)
    print("Ultranet-Wege", len(ultra))
    for zeile in open(sys.argv[1], encoding="utf-8"):
        f = json.loads(zeile.strip().lstrip("\x1e"))
        t, g = f["properties"], f["geometry"]
        art = t.get("power")
        if art in ("line", "cable") and g["type"] == "LineString":
            m = maske(t)
            if str(f["id"]).lstrip("w") in ultra:
                m |= HGUE
            p = [tuple(q) for q in g["coordinates"]]
            name = (t.get("name") or t.get("ref") or "").split(";")[0].strip()
            # Leitungen im Land, dazu Seekabel vor der Küste
            see = (m & HGUE or art == "cable") and max(p[0][1], p[-1][1]) > 53.6
            if not m or f["id"] in gesehen or m & HGUE and IM_BAU.search(name) or not (see or any(drin(*q) for q in (p[0], p[len(p) // 2], p[-1]))):
                continue
            gesehen.add(f["id"])
            F[(t.get("frequency"), t.get("voltage"))] += 1
            op = betreiber(t.get("operator"), m)
            if m & HGUE:
                if m == HGUE or str(f["id"]).lstrip("w") in ultra:
                    name, op = gleichstrom("Ultranet" if str(f["id"]).lstrip("w") in ultra else name, op)
                DC[(m, name, op, t.get("voltage"), t.get("frequency"))] += km(p)
            elif m == V110:
                name = ""
            leitungen.append((m, op, int(art == "cable"), name, p))
        elif art == "substation" and g["type"] != "LineString":
            m = maske({"voltage": t.get("voltage"), "operator": t.get("operator", ""), "frequency": t.get("frequency")})
            x, y = mitte(g)
            if m & (V380 | V220) and drin(x, y) and not any(abs(x - a) < .004 and abs(y - b) < .003 for a, b, *_ in W):
                W.append((x, y, m, (t.get("name") or "").strip()))
    print("Frequenz, Spannung", F.most_common(40))
    print("Gleichstrom", [(k, round(v)) for k, v in DC.most_common(90)])
    print("Betreiber", collections.Counter(x[1] for x in leitungen).most_common(150))
    schreibe(leitungen, W, datetime.date.today().isoformat())


if __name__ == "__main__":
    main()
