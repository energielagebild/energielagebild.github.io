"""Baut die wöchentlichen Kreuzworträtsel aus scripts/kreuzwort_woerter.txt nach assets/kreuzwort.json.
Aufruf: python3 scripts/build_kreuz.py [Anzahl]. Vorhandene Rätsel bleiben unverändert (sonst passt der Spielstand der laufenden
Woche nicht mehr), neue kommen hinten dazu. Rätsel 1 gehört zur Woche ab Montag, 21.12.2026.
Format je Rätsel: {b, h, w: [[Wort, Hinweis, Spalte, Zeile, 0 = waagerecht / 1 = senkrecht], ...]}"""
import json, pathlib, random, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ZIEL = ROOT / "assets/kreuzwort.json"
SEITE = 11      # höchstens 11 x 11 Felder, sonst werden sie am Handy zu klein
WOERTER = 17    # Wörter je Rätsel
PAUSE = 10      # so viele Wochen kommt ein Wort nicht wieder
VERSUCHE = 500


def lege(woerter, rnd):
    """Legt Wörter kreuzend aus: Feld -> Buchstabe, Liste der Lagen, Zahl der Kreuzungen."""
    feld, lagen, richtung, kreuz = {}, [], {}, 0

    def passt(wort, x, y, r):
        dx, dy = (1, 0) if r == 0 else (0, 1)
        if (x - dx, y - dy) in feld or (x + dx * len(wort), y + dy * len(wort)) in feld:
            return -1
        k = 0
        for i, c in enumerate(wort):
            p = (x + dx * i, y + dy * i)
            if p in feld:
                if feld[p] != c or r in richtung[p]:
                    return -1
                k += 1
            elif (p[0] + dy, p[1] + dx) in feld or (p[0] - dy, p[1] - dx) in feld:
                return -1  # Nachbarfeld belegt: es entstünde ein ungewolltes Wort
        return k if k < len(wort) else -1

    def setze(wort, x, y, r):
        for i, c in enumerate(wort):
            p = (x + i, y) if r == 0 else (x, y + i)
            feld[p] = c
            richtung.setdefault(p, set()).add(r)
        lagen.append((wort, x, y, r))

    setze(woerter[0], 0, 0, rnd.randint(0, 1))
    for wort in woerter[1:]:
        if len(lagen) == WOERTER:
            break
        xs, ys = [p[0] for p in feld], [p[1] for p in feld]
        x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        best = None
        for (px, py), c in feld.items():
            for i, d in enumerate(wort):
                if c != d:
                    continue
                for r in (0, 1):
                    x, y = (px - i, py) if r == 0 else (px, py - i)
                    ex, ey = (x + len(wort) - 1, y) if r == 0 else (x, y + len(wort) - 1)
                    b, h = max(x1, ex) - min(x0, x) + 1, max(y1, ey) - min(y0, y) + 1
                    if b > SEITE or h > SEITE:
                        continue
                    k = passt(wort, x, y, r)
                    if k > 0:
                        wert = k * 10 - (b * h) / 12 + rnd.random()
                        if best is None or wert > best[0]:
                            best = (wert, x, y, r, k)
        if best:
            setze(wort, *best[1:4])
            kreuz += best[4]
    x0, y0 = min(p[0] for p in feld), min(p[1] for p in feld)
    return feld, [(w, x - x0, y - y0, r) for w, x, y, r in lagen], kreuz


def main():
    anzahl = int(sys.argv[1]) if len(sys.argv) > 1 else 30
    zeilen = [z.split("|") for z in (ROOT / "scripts/kreuzwort_woerter.txt").read_text().splitlines() if z and z[0] != "#"]
    hinweis = {w: h for w, h in zeilen}
    raetsel = json.loads(ZIEL.read_text()) if ZIEL.exists() else []
    for nr in range(len(raetsel), anzahl):
        rnd = random.Random(nr)
        zuletzt = {w[0]: i for i, r in enumerate(raetsel) for w in r["w"]}
        frei = [w for w in hinweis if nr - zuletzt.get(w, -99) > PAUSE]
        best = None
        for _ in range(VERSUCHE):
            # ein paar lange Wörter als Gerüst, dann bunt gemischt; noch nie benutzte Wörter bevorzugt
            folge = sorted(frei, key=lambda w: (w in zuletzt) * 0.5 + rnd.random())
            lang = [w for w in folge if len(w) >= 7][:3]
            folge = lang + [w for w in folge if w not in lang]
            feld, lagen, kreuz = lege(folge[:140], rnd)
            wert = len(lagen) * 6 + kreuz * 3
            if best is None or wert > best[0]:
                best = (wert, lagen, kreuz)
        _, lagen, kreuz = best
        lagen.sort(key=lambda l: (l[2], l[1], l[3]))
        b = max(x + (len(w) if r == 0 else 1) for w, x, y, r in lagen)
        h = max(y + (len(w) if r == 1 else 1) for w, x, y, r in lagen)
        raetsel.append({"b": b, "h": h, "w": [[w, hinweis[w], x, y, r] for w, x, y, r in lagen]})
        print(nr + 1, f"{b}x{h}", len(lagen), "Wörter,", kreuz, "Kreuzungen", flush=True)
    ZIEL.write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in raetsel) + "\n]\n")


if __name__ == "__main__":
    main()
