"""Baut die farbigen Firmenlogos in assets/logos aus Originaldateien (PNG, JPG oder WebP, möglichst 480 px breit; SVG vorher rastern).

Aufruf: python3 scripts/build_logos.py ORDNER [id ...]
Je Datei <id>.png entsteht <id>.webp: das Logo in seinen eigenen Farben für weißen Grund, freigestellt und zugeschnitten.
Danach gibt das Skript das Seitenverhältnis aus, es gehört in die Liste in assets/logos.js.
Originale, die es nur einfarbig gibt, bekommen die Hausfarbe aus FARBE.

Herkunft der Originale: Amprion, 50Hertz, TransnetBW, ECO STOR, EnBW, LEAG, Nordex, Stadtwerke Düsseldorf,
KSB, JinkoSolar, BASF und Equinor von den eigenen Webseiten, TenneT von netztransparenz.de, Ferngasnetzbetreiber von
fnb-gas.de, Vattenfall und ENGIE aus deren Designpaketen auf npm, BYD, Volkswagen und Tesla aus car-brand-logos (MIT),
Siemens, Shell, Huawei, Aral, Deutsche Bahn, ABB, Schneider Electric und Hitachi aus Simple Icons (CC0), RWE von
Wikimedia Commons.
Quellenliste: Logos von den Webseiten der Quellen, IEA von ember-energy.org, EU und EU-Kommission aus der Europa Component
Library (npm), Fraunhofer, OpenStreetMap, Wikipedia, GitHub und three.js aus Simple Icons (CC0). Keine Logos mit Bundesadler.
Die Zeichen sind Marken der jeweiligen Unternehmen und stehen hier nur, um diese zu benennen."""
import pathlib, sys
import numpy as np
from PIL import Image, ImageDraw

HOEHE = 144
# Hausfarben für einfarbige Originale: Simple Icons, eigene Webseiten der Häuser, ENGIE Fluid Design.
# RWE nach logotyp.us, RWTH nach dem Corporate Design der Hochschule. AGSI: Hausfarbe nicht belegt, deshalb schwarz.
FARBE = {
    "rwe": "1d4276", "siemens": "009999", "huawei": "ff0000", "jinko": "1da63b", "aral": "0063cb", "db": "f01414",
    "abb": "ff000f", "schneider": "3dcd58", "hitachi": "e60027", "fraunhofer": "179c7d", "osm": "7ebc6f",
    "engie": "00aaff", "ksb": "0066b3", "dwd": "2d4b9b", "diw": "00786b", "rwth": "00549f", "ice": "71c5e8",
    "github": "181717", "wikipedia": "000000", "three": "000000", "openmeteo": "000000", "agsi": "000000",
}
# Ausschnitt ohne Werbezeile oder Zweitlogo: Anteile links, oben, rechts, unten
TEIL = {
    "50hertz": (0, 0, 1, .80), "bdew": (0, 0, 1, .63), "dpa": (0, 0, .53, 1), "nordex": (0, 0, .56, 1),
    "swd": (.27, 0, 1, 1), "eu": (0, 0, .42, 1), "dehst": (.5, 0, 1, 1), "nowega": (0, .27, 1, 1),
}
KACHEL = {"dehst", "swd", "uba"}                    # farbige Fläche mit weißer Schrift: Weiß gehört zum Logo

ziel = pathlib.Path(__file__).resolve().parent.parent / "assets/logos"


def rgb(h):
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def freistellen(a):
    """Weißen Grund in Durchsichtigkeit umrechnen, auf Weiß sieht das Ergebnis aus wie das Original."""
    if a[..., 3].min() < 250:
        return a
    al = np.clip((250 - a[..., :3].min(axis=2)) / 90, 0, 1)[..., None]
    a[..., :3] = np.clip((a[..., :3] - (1 - al) * 255) / np.maximum(al, .01), 0, 255)
    a[..., 3] = al[..., 0] * 255
    return a


def zuschneiden(a):
    ys, xs = np.where(a[..., 3] > 15)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def besonderes(id, a):
    h, w = a.shape[:2]
    if id == "amprion":                             # Zusatz „verbindet“ unter dem Schriftzug
        a[int(h * .87):, int(w * .66):, 3] = 0
    if id == "transnetbw":                          # Vorlage für dunklen Grund: weiße Buchstaben im Dunkelton des Hauses
        a[a[..., :3].min(axis=2) > 150, :3] = rgb("004754")
    if id == "tennet":                              # ebenso, der Schriftzug beginnt rechts vom Zeichen
        schrift = a[..., :3].min(axis=2) > 200
        schrift[:, :int(w * .29)] = False
        a[schrift, :3] = rgb("3c3c3b")
    if id == "shell":                               # Umriss und Rippen rot, Muschel gelb
        im = Image.fromarray((a[..., 3] > 127).astype(np.uint8) * 255)
        rand = Image.new("L", (w + 2, h + 2))
        rand.paste(im, (1, 1))
        ImageDraw.floodfill(rand, (0, 0), 128)
        innen = np.asarray(rand)[1:-1, 1:-1] != 128
        al = a[..., 3:] / 255
        a[..., :3] = al * rgb("dd1d21") + (1 - al) * rgb("fbce07")
        a[..., 3] = np.where(innen, 255, a[..., 3])
        a[~innen, :3] = rgb("dd1d21")
    if id == "basf":                                # laut BASF immer weiß oder schwarz, auf einer Fläche in Hausfarbe
        r = round(h * .45)
        g = np.zeros((h + 2 * r, w + 2 * r, 4))
        g[:] = (*rgb("004a96"), 255)
        al = a[..., 3:] / 255
        g[r:r + h, r:r + w, :3] = al * 255 + (1 - al) * rgb("004a96")
        return g
    return a


if __name__ == "__main__":
    ziel.mkdir(exist_ok=True)
    quelle, nur = pathlib.Path(sys.argv[1]), set(sys.argv[2:])
    for p in sorted(quelle.glob("*.*")):
        id = p.stem
        if p.suffix.lower() not in (".png", ".jpg", ".webp") or (nur and id not in nur):
            continue
        a = np.asarray(Image.open(p).convert("RGBA")).astype(float)
        a = zuschneiden(a if id in KACHEL else freistellen(a))
        if id in TEIL:
            h, w = a.shape[:2]
            l, o, r, u = TEIL[id]
            a = zuschneiden(a[int(h * o):int(h * u), int(w * l):int(w * r)])
        if id in FARBE:
            a[..., :3] = rgb(FARBE[id])
        out = Image.fromarray(zuschneiden(besonderes(id, a)).astype(np.uint8))
        h = min(HOEHE, out.height)
        if out.width * h / out.height > 640:
            h = round(640 * out.height / out.width)
        out = out.resize((max(1, round(out.width * h / out.height)), h), Image.LANCZOS)
        out.save(ziel / f"{id}.webp", lossless=False, quality=90, alpha_quality=95, method=6)
        print(f"{id}: {out.width / out.height:.2f}  ({(ziel / (id + '.webp')).stat().st_size / 1024:.1f} KB)")
