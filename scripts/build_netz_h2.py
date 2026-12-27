"""Erzeugt assets/netz-h2.json: das genehmigte Wasserstoff-Kernnetz mit Verlauf, Jahr, Art und Betreiber je Leitung.

Quellen (fnb-gas.de/wasserstofftransport/wasserstoff-kernnetz, Stand nach Genehmigung):
  Anlage 2 bis 4 (xlsx): Leitungen weiterer Betreiber, Neubau, Umstellung
  Anlage 6 (pdf): Karte mit den Leitungen als Vektorlinien in UTM 32 (Maßstab 830 m je Punkt)
scripts/netz_h2_zuordnung.json ordnet jeder Antrags-ID ihre Linien auf der Karte zu (über die Beschriftungen,
bei kurzen Stücken ohne Beschriftung über Orte und Längen von Hand geprüft).

Aufruf:  pip install pymupdf openpyxl pyproj && python3 scripts/build_netz_h2.py <Ordner mit den vier Dateien>
"""
import json, pathlib, re, sys

import openpyxl, pymupdf, pyproj

ROOT = pathlib.Path(__file__).resolve().parent.parent
# Karte (Punkte) nach UTM 32 (Meter), aus 42 Städtepunkten bestimmt, mittlere Abweichung rund 550 m
AX, BX, CX = 830.1703378826162, -0.10202346181040746, 262911.9576030754
AY, BY, CY = 0.1671748871691898, -829.9380537880972, 6170372.240916844
# In Betrieb laut GASCADE (12/2025), ONTRAS und GET H2 (08/2026); zusammen rund 580 km, der BDEW meldet 570 km
IN_BETRIEB = """KLU013-01 KLU014-01 KLU016-01 KLN105-01 KLU107-01 KLU109-01 KLU111-01a KLN101-01
KLN033-01 KLN034-01 KLU051-01 KLU052-01 KLU053-01 KLU054-01 KLU066-01 KLU087-01 KLU088-01 KLN049-01""".split()
FIRMA = {"GUD": "Gasunie Deutschland", "OGE": "OGE", "GRTD": "NaTran Deutschland", "LBTG": "Lubmin-Brandov Gastransport", "Fluxys D": "Fluxys Deutschland",
         "Gasnetz Hamburg GmbH": "Hamburger Energienetze", "NBB Netzgesellschaft Berlin-Brandenburg mbH & Co. KG": "NBB Berlin-Brandenburg"}
NAMEN = {"KLU013-01": "OPAL, Lubmin – Uckermark", "KLU014-01": "OPAL, Uckermark – Radeland", "KLU016-01": "JAGAL, Radeland – Bobbau"}
ORTE = [("Kerken", 6.43, 51.45), ("Lubmin", 13.62, 54.13), ("Hamburg", 9.97, 53.52), ("Wilhelmshaven", 8.05, 53.53), ("Leuna", 12.0, 51.31), ("Marl", 7.09, 51.68), ("Ludwigshafen", 8.43, 49.49),
        ("Rostock", 12.1, 54.15), ("Salzgitter", 10.4, 52.13), ("Berlin", 13.42, 52.51), ("Burghausen", 12.83, 48.17), ("Lingen", 7.32, 52.53), ("Köln", 6.96, 50.94),
        ("Stuttgart", 9.35, 48.72), ("Saarlouis", 6.77, 49.32), ("Ingolstadt", 11.43, 48.77), ("Eisenhüttenstadt", 14.63, 52.15), ("Freiburg", 7.83, 48.0), ("Nürnberg", 11.05, 49.42)]


def zahl(v):
    try:
        return float(str(v).replace(",", "."))
    except ValueError:
        return 0.0


def tabellen(d):
    X = {}
    for f in sorted(d.glob("*Anlage[234]*.xlsx")):
        hdr = None
        for r in openpyxl.load_workbook(f, data_only=True).active.iter_rows(values_only=True):
            if "Antrags-ID" in r[:2]:
                hdr = [re.sub(r"\s+", " ", str(c or "")) for c in r]
                continue
            key = next((str(c) for c in r if c), "")
            if not hdr or not re.match(r"(KL|AND)", key):
                continue
            g = lambda s: next((v for h, v in zip(hdr, r) if h.startswith(s)), None)
            ibn = str(g("Planerische") or g("Umstellungsdatum"))
            X[key] = {"von": g("Anfangspunkt"), "nach": g("Endpunkt"), "km": zahl(g("Länge")), "jahr": int(re.search(r"20\d\d", ibn).group()),
                      "firma": g("Verantwortliches") or g("Betreiber/"), "art": "Neubau" if key.startswith("KLN") else "Umstellung" if key.startswith("KLU") else g("Bestand/")}
    return X


def firma(s):
    s = re.sub(r"\*+", "", s or "").strip()
    if s in ("", "---"):
        return ""  # Bei Leitungen ab 2032 ist teils noch kein Unternehmen benannt
    return ", ".join(FIRMA.get(x.strip(), re.sub(r" (Netz )?(GmbH|AG|mbH)$", "", x.strip())) for x in s.split("/"))


def main():
    d = pathlib.Path(sys.argv[1])
    X = tabellen(d)
    seite = pymupdf.open(next(d.glob("*Anlage-6*.pdf")))[1]
    linien = [z for z in seite.get_drawings() if z["type"] == "s" and tuple(z["color"]) == (0, 0, 1)]
    nach_grad = pyproj.Transformer.from_crs(25832, 4326, always_xy=True).transform
    zu = json.loads((ROOT / "scripts/netz_h2_zuordnung.json").read_text())
    M, L = [], []
    for key, ids in sorted(zu.items()):
        x = X[key]
        neu = x["art"] == "Neubau" if "/" not in x["art"] else linien[ids[0]]["dashes"] != "[] 0"
        ort = lambda s: re.sub(r"\s*\(.*?\)|\s+$", "", str(s)).replace("Ledgen", "Legden").replace("Uedener Bruch", "Uedemer Bruch").replace("Kohlshorn", "Kolshorn")
        a, b = ort(x["von"]), ort(x["nach"])
        name = NAMEN.get(key) or ("Leitung in " + a if a == b else f"{a} – {b}")
        ein = key in IN_BETRIEB
        # Lingen – Marl läuft seit August 2026, geplant war ein Teil erst für 2027
        M.append([int(neu), min(x["jahr"], 2026) if ein else x["jahr"], firma(x["firma"]), name, x["km"], int(ein)])
        for i in ids:
            it = linien[i]["items"]
            p = [it[0][1]] + [q[2] for q in it]
            c, v = [], None
            for q in p:
                lon, lat = nach_grad(AX * q.x + BX * q.y + CX, AY * q.x + BY * q.y + CY)
                w = (round(lon * 1000), round(lat * 1000))
                if w != v:
                    c += w if v is None else (w[0] - v[0], w[1] - v[1])
                    v = w
            if len(c) > 2:
                L.append([len(M) - 1, c])
    f = ROOT / "assets/netz-h2.json"
    f.write_text(json.dumps({"stand": "2024-10-22", "m": M, "l": L, "o": [[round(a * 1000), round(b * 1000), n] for n, a, b in ORTE]}, ensure_ascii=False, separators=(",", ":")))
    s = lambda t: round(sum(m[4] for m in M if t(m)))
    print(f"{len(M)} Leitungen, {len(L)} Linien, {f.stat().st_size // 1024} kB, {s(lambda m: 1)} km, Neubau {s(lambda m: m[0])}, Umstellung {s(lambda m: not m[0])}, in Betrieb {s(lambda m: m[5])}")
    print({y: s(lambda m: m[5] or m[1] <= y) for y in range(2025, 2033)}, sorted({m[2] for m in M}))


if __name__ == "__main__":
    main()
