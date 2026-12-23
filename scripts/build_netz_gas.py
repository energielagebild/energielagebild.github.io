"""Erzeugt assets/netz-gas.json: das deutsche Ferngasnetz (Fernleitungsnetz für Erdgas) mit Verlauf, Gasart und Betreiber.

Quellen
  OpenStreetMap (Geofabrik-Auszug Deutschland, ODbL): genauer Verlauf der eingetragenen Leitungen
  Netzentwicklungsplan Gas und Wasserstoff 2025, Entwurf vom 3. März 2026, Abbildung 13 (Stand 1. September 2025): alle Leitungen als
    Vektorlinien nach H-Gas und L-Gas. Schließt die Lücken in OpenStreetMap, rund 2 km genau, parallele Leitungen liegen dort nebeneinander.
  LKD-EU, DIW Data Documentation 92 (zenodo.org/record/1044463, CC BY 4.0): Betreiber je Abschnitt, wo OpenStreetMap keinen nennt
  Druck: Strecken mit Auslegungsdruck aus den Anhängen 5 und 6 des Netzentwicklungsplans (scripts/netz_gas_druck.json: Strecke, Anfang, Ende, km,
    bar, Eigentümer; Orte von Hand verortet), OpenStreetMap (pressure), GASCADE (Verdichterstationen), ersatzweise ungefähr aus LKD-EU

Selten nötig, etwa mit jedem neuen Netzentwicklungsplan:
  osmium tags-filter germany-latest.osm.pbf w/man_made=pipeline -o gas.osm.pbf
  osmium export gas.osm.pbf -f geojsonseq -x print_record_separator=false -u type_id -o gas.geojsonseq
  pip install pymupdf pyproj shapely pyshp numpy networkx
  python3 scripts/build_netz_gas.py gas.geojsonseq <Netzentwicklungsplan.pdf> <pipelines.shp>

Format: {stand, ops: [...], l: [[maske, betreiber, name, [x0, y0, dx, dy, …], druck]], s: [[x, y, art, name]]}, mehrere Betreiber mit Komma getrennt
Koordinaten in Tausendstel Grad, ab dem zweiten Punkt als Differenz. Maske: 1 = H-Gas, 2 = L-Gas, 4 = Pipeline durch die Nordsee.
druck: höchster zulässiger Druck in bar, [von, bis] bei zwei Werten, negativ = nur ungefähr, fehlt = kein verlässlicher Wert
s: 1 = Speicher am Fernleitungsnetz, 2 = LNG-Terminal in Betrieb
"""
import collections, json, math, pathlib, re, sys

import networkx as nx, numpy as np, pymupdf, pyproj, shapefile, shapely, shapely.ops
from shapely.geometry import LineString, shape

from build_netz import ketten, kodiere, rdp

ROOT = pathlib.Path(__file__).resolve().parent.parent
SEITE = 60  # Abbildung 13
# Karte (Punkte) nach UTM 32 (Meter): aus 22 Städtepunkten, danach an den OSM-Leitungen ausgerichtet
KARTE = np.array([[1999.2045967846302, -5.36869912295848], [1.4507736505946376, -1993.1111294429768], [14876.733844264794, 6730599.613299432]])
FARBE = {((0, .23, .46), .46): 1, ((.45, .7, 1), .46): 2}
H, L, SEE = 1, 2, 4
NACH_M = pyproj.Transformer.from_crs(4326, 25832, always_xy=True).transform
NACH_GRAD = pyproj.Transformer.from_crs(25832, 4326, always_xy=True).transform

# Eingetragene Betreiber, auch frühere Namen und Leitungsgesellschaften. Leitungen anderer Unternehmen gehören nicht zum Fernleitungsnetz.
BETREIBER = [(re.compile(a, re.I), b) for a, b in [
    (r"megal", "OGE, NaTran Deutschland"), (r"tenp", "Fluxys TENP, OGE"), (r"nordrheinische|^netg", "Thyssengas, OGE"),
    (r"nel gas", "Gasunie Deutschland, Fluxys Deutschland, NEL Gastransport"), (r"fluxys deutschland.*gasunie", "GASCADE, Fluxys Deutschland, Gasunie Deutschland, ONTRAS"),
    (r"opal", "GASCADE, Lubmin-Brandov Gastransport"), (r"dänische", "Gasunie Deutschland, OGE"), (r"opengrideurope;thyssengas", "OGE, Thyssengas"),
    (r"open ?grid|\boge\b|e\.?on ruhrgas|^ruhrgas", "OGE"), (r"ontras", "ONTRAS"), (r"gascade|wingas", "GASCADE"), (r"thyssengas", "Thyssengas"),
    (r"terranets", "terranets bw"), (r"gasu(ni|in)e", "Gasunie Deutschland"), (r"bayernets|^bayerngas", "bayernets"), (r"nowega|erdgas münster", "Nowega"),
    (r"natran d|grtgaz d", "NaTran Deutschland"), (r"gastransport nord|^gtg", "GTG Nord"), (r"ferngas netz", "Ferngas"), (r"gassco", "Gassco"),
]]
NAMEN = [(re.compile(a, re.I), n, b) for a, n, b in [
    (r"^nel\b|nordeuropäische", "NEL", "Gasunie Deutschland, Fluxys Deutschland, NEL Gastransport"), (r"eugal", "EUGAL", "GASCADE, Fluxys Deutschland, Gasunie Deutschland, ONTRAS"),
    (r"^opal", "OPAL", "GASCADE, Lubmin-Brandov Gastransport"), (r"jamal|jagal", "JAGAL", "GASCADE"), (r"midal|mitte-deutschland", "MIDAL", "GASCADE"), (r"wedal|westdeutsche an", "WEDAL", "GASCADE"),
    (r"stegal", "STEGAL", "GASCADE"), (r"megal nord", "MEGAL Nord", None), (r"megal süd", "MEGAL Süd", None), (r"trans europa", "TENP", None), (r"zeelink", "ZEELINK", "OGE, Thyssengas"),
    (r"deudan|fockbek", "DEUDAN", "Gasunie Deutschland, OGE"), (r"netra", "NETRA", "OGE, Gasunie Deutschland"), (r"^netg", "NETG", None), (r"monaco", "MONACO", "bayernets"),
    (r"^europipe ii", "Europipe II", None), (r"^europipe", "Europipe I", None), (r"^statpipe", "Norpipe", None)]]
LKD = {"OpenGridEurope": "OGE", "Thyssengas GmbH": "Thyssengas", "gasunie": "Gasunie Deutschland", "Gascade": "GASCADE", "Bayernets GmbH": "bayernets", "GRT gaz /OpenGridEurope": "OGE, NaTran Deutschland",
       "OPAL/Fluxys TENP": "Fluxys TENP, OGE", "OPAL/Lubmin-Brandov": "GASCADE, Lubmin-Brandov Gastransport", "Fluxys Deutschland/gasunie/NEL": "Gasunie Deutschland, Fluxys Deutschland, NEL Gastransport",
       "Bayernets GmbH/OpenGridEurope": "bayernets, OGE", "ONTRAS/OpenGridEurope": "ONTRAS, OGE", "gasunie/OpenGridEurope": "Gasunie Deutschland, OGE", "gasunie/jordgas": "Gasunie Deutschland",
       "OpenGridEurope/jordgas": "OGE", "OpenGridEurope/Gascade": "OGE, GASCADE", "ONTRAS": "ONTRAS", "terranets bw": "terranets bw", "Nowega": "Nowega", "GTG Nord": "GTG Nord"}

# Speicher am Fernleitungsnetz: Quadrate in Abbildung 13 (Punkte auf der Seite), Namen laut Beschriftung
SPEICHER = [("Allmenhausen", 298.3, 528.1), ("Bad Lauchstädt", 338.3, 514.6), ("Bernburg", 333.4, 497.4), ("Katharina", 334.4, 499.7), ("Staßfurt", 329.3, 491.0), ("Bierwang", 369.2, 699.2),
            ("Breitbrunn", 370.7, 710.6), ("Inzenham", 360.4, 713.3), ("Wolfersberg", 346.9, 705.1), ("Empelde", 264.9, 466.9), ("Frankenthal", 218.9, 623.4), ("Hähnlein", 226.8, 612.2),
            ("Stockstadt", 222.8, 608.3), ("Sandhausen", 229.9, 634.3), ("Harsefeld", 259.0, 404.9), ("Huntorf", 221.9, 419.2), ("Lesum", 231.7, 421.2), ("Nüttermoor und Jemgum", 189.2, 415.4),
            ("Etzel", 204.2, 402.7), ("Kraak", 318.7, 404.6), ("Peckensen", 313.4, 438.4), ("Rehden", 224.9, 451.7), ("Kalle", 170.3, 452.1), ("Uelsen", 170.4, 457.4), ("Epe", 173.3, 476.0),
            ("Xanten", 154.1, 503.4), ("Reckrod", 274.3, 556.7)]
# In Betrieb, Stand 12/2026 (Stade seit November 2026; Rostock ist nur geplant)
LNG = [("Wilhelmshaven", 8.1, 53.64), ("Brunsbüttel", 9.17, 53.89), ("Stade", 9.51, 53.65), ("Mukran", 13.59, 54.48)]


def betreiber(s):
    s = (s or "").strip()
    return "" if not s else next((b for a, b in BETREIBER if a.search(s)), None)


def deutschland():
    g = next(f for f in json.loads((ROOT / "assets/geo.json").read_text())["countries"] if f["id"] == "DE")["geometry"]
    return shapely.transform(shape(g), lambda p: np.column_stack(NACH_M(p[:, 0], p[:, 1]))).buffer(0)


def osm(datei):
    """Leitungen aus OpenStreetMap: [(betreiber oder '', name, LineString)]"""
    out, da = [], set()
    for zeile in open(datei, encoding="utf-8"):
        f = json.loads(zeile.strip().lstrip("\x1e"))
        t, g = f["properties"], f["geometry"]
        if f["id"] in da:
            continue
        da.add(f["id"])
        if t.get("man_made") != "pipeline" or g["type"] != "LineString" or t.get("substance") not in ("gas", "cng", "natural_gas", "natural gas"):
            continue
        name, op = (t.get("name") or t.get("short_name") or t.get("ref") or "").split(";")[0].strip(), betreiber(t.get("operator"))
        if re.search(r"nord ?stream", name + (t.get("operator") or ""), re.I) and "Anbindung" not in (t.get("operator") or "") or t.get("disused") == "yes" or t.get("usage") == "distribution" and not op:
            continue
        for a, n, b in NAMEN:
            if a.search(name):
                name, op = n, b or op
        if op is None:
            continue
        if op == "Gasunie Deutschland" and g["coordinates"][0][0] < 6.3:
            continue  # niederländisches Netz im Selfkant
        x, y = NACH_M(*zip(*g["coordinates"]))
        out.append((op, name if re.search(r"[A-Za-zÄÖÜäöü]{3}", name) else "", LineString(list(zip(x, y)))))
    return out


def plan(datei):
    out = []
    for d in pymupdf.open(datei)[SEITE].get_drawings():
        m = d["type"] == "s" and FARBE.get((tuple(round(v, 2) for v in d["color"]), round(d["width"], 2)))
        if not m or d["rect"].x0 > 410 and 570 < d["rect"].y0 < 660 and len(d["items"]) == 1:
            continue  # Linienmuster der Legende
        z = []
        for _, a, b, *_ in d["items"]:
            if z and abs(z[-1][-1][0] - a.x) + abs(z[-1][-1][1] - a.y) < 1e-3:
                z[-1].append((b.x, b.y))
            else:
                z.append([(a.x, a.y), (b.x, b.y)])
        out += [(m, LineString(np.c_[np.array(p), np.ones(len(p))] @ KARTE)) for p in z]
    # Der Plan besteht teils aus vielen kurzen Strichen
    return [(m, g) for m in (H, L) for g in shapely.get_parts(shapely.line_merge(shapely.MultiLineString([l for w, l in out if w == m])))]


def lkd(datei):
    r = shapefile.Reader(datei, encoding="latin1")
    um = pyproj.Transformer.from_crs(pyproj.CRS.from_wkt(open(datei[:-3] + "prj").read()), 25832, always_xy=True).transform
    return [(LKD[s.record["OPERATOR"]], LineString(list(zip(*um(*zip(*s.shape.points)))))) for s in r.shapeRecords() if s.record["OPERATOR"] in LKD]


class Naehe:
    """Sucht zu einem Punkt mit Richtung die nahen, etwa gleich laufenden Linien."""

    def __init__(self, linien):
        self.seg, self.wert = [], []
        for w, l in linien:
            c = list(l.coords)
            for a, b in zip(c, c[1:]):
                if a != b:
                    self.seg.append(LineString([a, b]))
                    self.wert.append(w)
        self.baum = shapely.STRtree(self.seg)

    def __call__(self, p, r, weit, frei=0, cos=.8, quer=1e9):
        """[(abstand, wert)]: bis weit bei ähnlicher Richtung, bis frei in jeder Richtung. Mit quer zählt nur, was neben dem Punkt liegt, nicht davor oder dahinter."""
        q, out = shapely.Point(p), []
        for i in self.baum.query(q, predicate="dwithin", distance=weit):
            (ax, ay), (bx, by) = self.seg[i].coords
            d, n = q.distance(self.seg[i]), math.hypot(bx - ax, by - ay)
            if d < frei or abs((bx - ax) * r[0] + (by - ay) * r[1]) / n > cos and (quer > weit or self._vor(i, q, r) < quer):
                out.append((d, self.wert[i]))
        return sorted(out, key=lambda t: t[0])

    def _vor(self, i, q, r):
        f = self.seg[i].interpolate(self.seg[i].project(q))
        return abs((f.x - q.x) * r[0] + (f.y - q.y) * r[1])


def proben(l, schritt=500):
    s = np.linspace(0, l.length, max(2, round(l.length / schritt) + 1))
    p = shapely.get_coordinates(shapely.line_interpolate_point(l, s))
    a, b = (shapely.get_coordinates(shapely.line_interpolate_point(l, np.clip(s + v, 0, l.length))) for v in (-1500, 1500))
    r = b - a
    return p, r / np.maximum(np.hypot(*r.T), 1e-9)[:, None]


def laeufe(w):
    out = []
    for i, x in enumerate(w):
        if out and out[-1][2] == x:
            out[-1][1] = i
        else:
            out.append([i, i, x])
    return out


def glatt(w, mind):
    """Kurze Abschnitte (weniger als mind Proben) gehen im längeren Nachbarn auf."""
    while True:
        R = laeufe(w)
        kurz = [i for i, r in enumerate(R) if r[1] - r[0] + 1 < mind]
        if len(R) < 2 or not kurz:
            return w
        i = min(kurz, key=lambda i: R[i][1] - R[i][0])
        n = max((R[j] for j in (i - 1, i + 1) if 0 <= j < len(R)), key=lambda r: r[1] - r[0])
        w = [n[2] if R[i][0] <= k <= R[i][1] else x for k, x in enumerate(w)]


def main():
    leitungen = osm(sys.argv[1])
    P, K = plan(sys.argv[2]), lkd(sys.argv[3])
    land = deutschland()
    # Deutschland samt der Leitung vom Terminal Mukran nach Lubmin durch den Bodden
    rand = land.buffer(1500).union(shapely.transform(shapely.box(13.4, 54.1, 13.85, 54.55), lambda p: np.column_stack(NACH_M(p[:, 0], p[:, 1]))))
    nP, nK, baum_p = Naehe(P), Naehe(K), shapely.STRtree([l for _, l in P])
    print("km Plan", {m: round(sum(l.length for w, l in P if w == m) / 1e3) for m in (H, L)}, "km OSM", round(sum(l.length for *_, l in leitungen) / 1e3))

    # 1. Leitungen aus OpenStreetMap, im Land und durch die Nordsee
    fest = []
    for op, name, l in leitungen:
        if op == "Gassco":
            if name in ("Europipe I", "Europipe II", "Norpipe"):
                fest.append([SEE, op, name, l])
            continue
        for g in shapely.get_parts(l.intersection(rand)):
            if g.geom_type != "LineString" or g.length < 1:
                continue
            p, r = proben(g)
            nah = [nP(a, b, 5000, 2500) for a, b in zip(p, r)]
            anteil = sum(bool(n) for n in nah) / len(nah)
            if op in ("", "Ferngas") and anteil < .7 or g.length < 300 and g.length < .9 * l.length:
                continue  # ohne Betreiber nur, was auch der Netzentwicklungsplan zeigt; Ferngas betreibt auch Verteilnetze
            c = collections.Counter(w for n in nah for w in {w for d, w in n if d < n[0][0] + 1500})
            m = sum(w for w, k in c.items() if k > .5 * len(nah)) or (c or collections.Counter({P[int(baum_p.nearest(g))][0]: 1})).most_common(1)[0][0]
            fest.append([m, op, name, g])
    print("aus OSM km", round(sum(l.length for m, *_, l in fest if m != SEE) / 1e3))

    # 2. Was der Plan darüber hinaus zeigt. Parallele Leitungen derselben Trasse werden dabei zu einer.
    neu, roh = [], []
    plan_segmente = shapely.STRtree(nP.seg)

    def nachbarn(p, r):
        """Punkte auf gleich laufenden Planlinien im Umkreis von 6 km, quer zur eigenen"""
        q = shapely.Point(p)
        for i in plan_segmente.query(q, predicate="dwithin", distance=6000):
            (ax, ay), (bx, by) = nP.seg[i].coords
            n = nP.seg[i].interpolate(nP.seg[i].project(q))
            if q.distance(n) > 300 and abs((bx - ax) * r[0] + (by - ay) * r[1]) / math.hypot(bx - ax, by - ay) > .95:
                yield n.x, n.y

    for m, l in sorted(P, key=lambda t: -t[1].length):
        for l in shapely.get_parts(l.intersection(rand)):
            if l.geom_type != "LineString" or l.length < 1000:
                continue
            nah = Naehe([(m, g) for m, *_, g in fest + roh if g.distance(l) < 6000])
            p, r = proben(l)
            roh_da = [bool(nah(a, b, 5500, 1200, .8, 1500)) for a, b in zip(p, r)]
            # Mehrfachtrassen sind im Plan auseinandergezogen: zählt auch, wenn eine Nachbarlinie des Plans schon abgedeckt ist
            for i, (a, b) in enumerate(zip(p, r)):
                if not roh_da[i]:
                    roh_da[i] = any(nah(q, b, 3500, 0, .8, 1500) for q in nachbarn(a, b))
            da = glatt(glatt(roh_da, 5), 9)
            s = np.linspace(0, l.length, len(p))
            for a, b, x in laeufe(da):
                if x or s[b] - s[a] < 2500:
                    continue
                g = anschluss(shapely.ops.substring(l, s[a], s[b]), [g for *_, g in fest + roh], a > 0, b < len(p) - 1)
                pp, rr = proben(g)
                arten = {w for u, v in zip(pp[::4], rr[::4]) for d, w in nP(u, v, 3000)[:2]}
                neu.append([m | (sum(arten) if arten else 0), g])
                roh.append([m, "", "", g])
    print("aus dem Plan ergänzt km", round(sum(g.length for _, g in neu) / 1e3), len(neu))

    # 3. Betreiber, wo keiner eingetragen ist: gleich laufende benannte Leitung in der Nähe, sonst LKD
    benannt = Naehe([(op, g) for m, op, _, g in fest if op and m != SEE])
    fertig = [list(x) for x in fest if x[1]]
    for m, name, g in [(m, n, g) for m, op, n, g in fest if not op] + [(m, "", g) for m, g in neu]:
        p, r = proben(g, 1000)
        w = []
        for a, b in zip(p, r):
            n = nK(a, b, 9000, 0, .75) or nK(a, b, 5000, 5000) or [(0, "")]
            w.append(n[0][1])
        w = glatt(w, 8)
        # Setzt das Stück an beiden Enden dieselbe benannte Leitung fort, gehört es zu ihr
        an = [{o for m2, o, _, g2 in fest if o and m2 != SEE and shapely.Point(q).distance(g2) < 800} for q in (g.coords[0], g.coords[-1])]
        if len(an[0] & an[1]) == 1:
            w = [next(iter(an[0] & an[1]))] * len(w)
        s = np.linspace(0, g.length, len(p))
        R = laeufe(w)
        for i, (a, b, op) in enumerate(R):
            von, bis = 0 if i == 0 else (s[R[i - 1][1]] + s[a]) / 2, g.length if i == len(R) - 1 else (s[b] + s[R[i + 1][0]]) / 2
            fertig.append([m, op, name, shapely.ops.substring(g, von, bis)])
    # Rest: grenzt ein Stück nur an Leitungen eines einzigen Betreibers, gehört es dazu
    for _ in range(4):
        for x in [x for x in fertig if not x[1]]:
            enden = [shapely.Point(x[3].coords[i]) for i in (0, -1)]
            um = collections.Counter(y[1] for y in fertig if y[1] and y[0] != SEE and any(q.distance(y[3]) < 1500 for q in enden))
            if len(um) == 1:
                x[1] = next(iter(um))
    # Frühere Gas-Union-Leitung Göttingen – Kassel – Reckrod, seit 2021 terranets bw ("von Niedersachsen bis zum Bodensee"); in OSM nur stückweise benannt
    (ax, ay), (bx, by) = NACH_M(9.2, 50.7), NACH_M(10.3, 51.75)
    for x in fertig:
        if not x[1] and ax < x[3].centroid.x < bx and ay < x[3].centroid.y < by:
            x[1] = "terranets bw"
    # Mukran – Lubmin durch den Greifswalder Bodden: Ostsee-Anbindungs-Leitung von GASCADE
    ox, oy = NACH_M(13.6, 54.22)
    for x in fertig:
        if not x[1] and x[3].centroid.y > oy and x[3].centroid.x > ox - 15000:
            x[1:3] = "GASCADE", "Ostsee-Anbindungs-Leitung"
    # OPAL bis Radeland und JAGAL bis Bobbau führen seit Dezember 2025 Wasserstoff (GASCADE, 11.12.2025)
    rx, ry = NACH_M(13.55, 52.05)
    fertig = [x for x in fertig if not (x[2] == "OPAL" and x[3].centroid.y > ry - 3000 or x[2] == "JAGAL" and x[3].centroid.x < rx + 3000)]
    # Kurze Stücke ohne Anschluss (halb eingetragene Leitungen) entfallen
    baum = shapely.STRtree([g for *_, g in fertig])
    a, b = baum.query([g for *_, g in fertig], predicate="dwithin", distance=400)
    gr = list(range(len(fertig)))
    wurzel = lambda i: i if gr[i] == i else wurzel(gr[i])
    for i, j in zip(a, b):
        gr[wurzel(i)] = wurzel(j)
    lang = collections.Counter()
    for i, x in enumerate(fertig):
        lang[wurzel(i)] += x[3].length
    fertig = [x for i, x in enumerate(fertig) if lang[wurzel(i)] > 12000]
    # Jede L-Gas-Leitung des Plans soll auch auf der genauen Trasse als solche erscheinen
    for _ in range(2):
        nah_l, nah_h = Naehe([(1, x[3]) for x in fertig if x[0] & L]), Naehe([(i, x[3]) for i, x in enumerate(fertig) if x[0] == H])
        fehlt = collections.Counter()
        for m, l in P:
            for a, b in zip(*proben(l)) if m == L else ():
                if not nah_l(a, b, 3500, 0, .8, 1500):
                    fehlt.update(w for _, w in nah_h(a, b, 6000, 0, .8, 1500)[:1])
        for i, k in fehlt.items():
            if k * 500 > .4 * fertig[i][3].length:
                fertig[i][0] |= L
    c = collections.Counter()
    for m, op, _, g in fertig:
        c[op] += g.length / 1e3
    print({k: round(v) for k, v in c.most_common()})
    schreibe(druck(fertig, sys.argv[1], sys.argv[3]))


def druck(fertig, osm_datei, lkd_datei):
    """Teilt die Leitungen nach dem höchsten zulässigen Druck auf: [maske, betreiber, name, linie, druck]"""
    fertig = [[m, op, n, t] for m, op, n, g in fertig for t in shapely.get_parts(g) if t.geom_type == "LineString" and t.length > 1]
    # Netz aus Punkten alle 500 m; Übergänge zwischen Leitungen kosten extra, Lücken zwischen Teilnetzen mehr
    G, punkte, start = nx.Graph(), [], []
    for m, op, n, g in fertig:
        k, b = max(2, round(g.length / 500) + 1), len(punkte)
        start.append(b)
        punkte += list(shapely.get_coordinates(shapely.line_interpolate_point(g, np.linspace(0, g.length, k))))
        nx.add_path(G, range(b, b + k), l=g.length / (k - 1), w=g.length / (k - 1) * (3 if op == "GASCADE" else 1))
    P = np.array(punkte)
    wem = np.repeat(range(len(fertig)), np.diff(start + [len(P)]))
    baum = shapely.STRtree(shapely.points(P))
    for weit, mal, plus in (800, 2, 300), (3000, 4, 1000):
        teil = {n: i for i, c in enumerate(nx.connected_components(G)) for n in c}
        for i, j in zip(*baum.query(shapely.points(P), predicate="dwithin", distance=weit)):
            if i < j and wem[i] != wem[j] and (weit == 800 or teil[i] != teil[j]) and not G.has_edge(i, j):
                d = math.dist(P[i], P[j])
                G.add_edge(int(i), int(j), l=d, w=d * mal + plus)
    # Strecken des Netzentwicklungsplans: kürzester Weg zwischen den Orten, zählt nur bei passender Länge
    plan_druck, passt = {}, 0
    strecken = json.loads((ROOT / "scripts/netz_gas_druck.json").read_text())
    for name, von, bis, km, bar, wer in strecken:
        for ort, k in ("A", von), ("Z", bis):
            q = shapely.Point(*NACH_M(*k))
            G.add_node(ort)
            for i in baum.query(q, predicate="dwithin", distance=9000):
                G.add_edge(ort, int(i), l=0, w=1.5 * math.dist((q.x, q.y), P[i]))
        weg = nx.shortest_path(G, "A", "Z", weight="w")[1:-1] if nx.has_path(G, "A", "Z") else []
        G.remove_nodes_from("AZ")
        ist = sum(G[a][b]["l"] for a, b in zip(weg, weg[1:])) / 1e3
        if not .75 * km - 5 < ist < 1.2 * km + 7:
            print("  Länge passt nicht:", name, km, round(ist))
            continue
        passt += 1
        for i in weg:
            if fertig[wem[i]][1] != "GASCADE" or "GASCADE" in wer:
                # Anhang 5 nennt den Eigentümer und geht vor, sonst entscheidet die besser passende Länge
                plan_druck[i] = min(plan_druck.get(i, (9,)), (not wer, abs(ist - km) / km, bar))
    print("Druck: Strecken des Netzentwicklungsplans", passt, "von", len(strecken))
    getaggt = []
    for zeile in open(osm_datei, encoding="utf-8"):
        f = json.loads(zeile.strip().lstrip("\x1e"))
        v = re.fullmatch(r"(\d+(?:[.,]\d+)?)( bar)?", f["properties"].get("pressure") or "")
        if v and f["geometry"]["type"] == "LineString" and 10 <= float(v[1].replace(",", ".")) <= 120:
            getaggt.append((float(v[1].replace(",", ".")), LineString(list(zip(*NACH_M(*zip(*f["geometry"]["coordinates"])))))))
    baum_t = shapely.STRtree([g for _, g in getaggt])
    r = shapefile.Reader(lkd_datei, encoding="latin1")
    um = pyproj.Transformer.from_crs(pyproj.CRS.from_wkt(open(lkd_datei[:-3] + "prj").read()), 25832, always_xy=True).transform
    # Vom DIW selbst geschätzte Werte (PRESS_EST = 1) weichen zu oft von den amtlichen ab und bleiben außen vor
    modell = Naehe([((LKD[s.record["OPERATOR"]], s.record["PRESSURE"] if str(s.record["PRESS_EST"]) != "1" and 10 < (s.record["PRESSURE"] or 0) <= 120 else None),
                     LineString(list(zip(*um(*zip(*s.shape.points)))))) for s in r.shapeRecords() if s.record["OPERATOR"] in LKD])
    out, art = [], collections.Counter()
    for (m, op, name, g), b in zip(fertig, start):
        k = max(2, round(g.length / 500) + 1)
        if m == SEE:
            # Ankunft in Dornum mit etwa 160 bar (Europipe); für Norpipe ist kein Wert veröffentlicht
            out.append([m, op, name, g, -160 if name.startswith("Europipe") else None])
            continue
        p, w, firmen = P[b:b + k], [], {o.split()[0] for o in op.split(", ") if o}
        for i in range(k):
            t = baum_t.query(shapely.Point(p[i]), predicate="dwithin", distance=60)
            r = p[min(i + 2, k - 1)] - p[max(i - 2, 0)]
            if len(t):
                v = getaggt[t[0]][0]
            elif b + i in plan_druck:
                v = plan_druck[b + i][2]
                v = v[0] if min(v) == max(v) else (min(v), max(v))
            elif op == "GASCADE" or name in ("EUGAL", "OPAL", "NEL"):
                v = (90, 100) if op == "GASCADE" else 100
            else:
                nah = modell(p[i], r / max(math.hypot(*r), 1e-9), 9000, 0, .75)
                v = next((-x[1] if x[1] else None for _, x in nah if {o.split()[0] for o in x[0].split(", ")} & firmen), None)
            w.append(v)
        w = glatt(w, 8)
        s, R = np.linspace(0, g.length, k), laeufe(w)
        for i, (x, y, v) in enumerate(R):
            von, bis = 0 if i == 0 else (s[R[i - 1][1]] + s[x]) / 2, g.length if i == len(R) - 1 else (s[y] + s[R[i + 1][0]]) / 2
            out.append([m, op, name, shapely.ops.substring(g, von, bis), v])
            art["unbekannt" if v is None else "ungefähr" if not isinstance(v, tuple) and v < 0 else "belegt"] += (bis - von) / 1e3
    print("Druck km", {k: round(v) for k, v in art.items()})
    return out


def schreibe(fertig):
    wege = [(m, (op, d), 0, name, [(round(x, 6), round(y, 6)) for x, y in zip(*NACH_GRAD(*g.xy))]) for m, op, name, g, d in fertig if g.geom_type == "LineString"]
    ganz = lambda v: int(v) if v == int(v) else v
    ops, out = [], []
    for (m, (op, d), _, name), p in sorted(ketten(wege), key=lambda t: (t[0][0], t[0][1][0], str(t[0][1][1]))):
        c = kodiere(rdp(p, .0016))
        if c:
            if op not in ops:
                ops.append(op)
            out.append([m, ops.index(op), name, c] + ([] if d is None else [[ganz(v) for v in d] if isinstance(d, tuple) else ganz(d)]))
    s = [[round(v * 1000) for v in NACH_GRAD(*(np.array([x, y, 1]) @ KARTE))] + [1, n] for n, x, y in SPEICHER] + [[round(x * 1000), round(y * 1000), 2, n] for n, x, y in LNG]
    f = ROOT / "assets/netz-gas.json"
    f.write_text(json.dumps({"stand": "2025-09-01", "ops": ops, "l": out, "s": s}, ensure_ascii=False, separators=(",", ":")))
    print(f"{f.name}: {len(out)} Linienzüge, {sum(len(x[3]) // 2 for x in out)} Punkte, {f.stat().st_size // 1024} kB")


def anschluss(g, andere, vorn, hinten):
    """Verschiebt ein Planstück so, dass es an die genauen Leitungen anschließt; der Versatz läuft über die Länge aus."""
    c = np.array(g.coords)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))] / g.length
    v = []
    for q in (c[0], c[-1]):
        q = shapely.Point(q)
        n = min(andere, key=q.distance, default=None)
        x = n and shapely.line_interpolate_point(n, n.project(q))
        v.append(np.array([x.x - q.x, x.y - q.y]) if n and q.distance(x) < 6500 else None)
    v = [np.zeros(2) if v[0] is None else v[0], np.zeros(2) if v[1] is None else v[1]]
    return LineString(c + (1 - s)[:, None] * v[0] + s[:, None] * v[1])


if __name__ == "__main__":
    main()
