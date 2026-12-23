"""Baut die Firmenlogos in assets/logos aus Originaldateien (PNG oder JPG, mindestens 480 px breit).

Aufruf: python3 scripts/build_logos.py ORDNER [id ...]
Je Logo entsteht <id>.webp: nur die Form (Deckkraft), eingefärbt wird im Browser (assets/logos.js).
Danach gibt das Skript das Seitenverhältnis aus, es gehört in die Liste in assets/logos.js.
Dateien <id>-farbe.png werden farbig übernommen, dunkle Teile werden weiß (Negativfassung für dunklen Grund).

Herkunft der Originale: Amprion, 50Hertz, TransnetBW, ECO STOR, EnBW, LEAG, Nordex, Stadtwerke Düsseldorf,
KSB, JinkoSolar, BASF und Equinor von den eigenen Webseiten, TenneT von netztransparenz.de, Ferngasnetzbetreiber von
fnb-gas.de, Vattenfall und ENGIE aus deren Designpaketen auf npm, BYD aus car-brand-logos (MIT), Siemens, Shell, Huawei,
Volkswagen, Aral, Deutsche Bahn, ABB, Tesla, Schneider Electric und Hitachi aus Simple Icons (CC0), RWE von
Wikimedia Commons.
Quellenliste: Logos von den Webseiten der Quellen, IEA von ember-energy.org, EU und EU-Kommission aus der Europa Component
Library (npm), Fraunhofer, OpenStreetMap, Wikipedia, GitHub und three.js aus Simple Icons (CC0). Keine Logos mit Bundesadler.
Die Zeichen sind Marken der jeweiligen Unternehmen und stehen hier nur, um diese zu benennen."""
import pathlib, sys
import numpy as np
from PIL import Image

HOEHE = 144
ziel = pathlib.Path(__file__).resolve().parent.parent / "assets/logos"
ziel.mkdir(exist_ok=True)
quelle, nur = pathlib.Path(sys.argv[1]), set(sys.argv[2:])


def form(im):
    a = np.asarray(im.convert("RGBA")).astype(float)
    if a[..., 3].min() < 250 and a[0, 0, 3] < 10:
        return a[..., 3] / 255                                   # durchsichtiger Grund: Deckkraft übernehmen
    return np.clip((250 - a[..., :3].min(axis=2)) / 90, 0, 1)    # weißer Grund: alles Nichtweiße ist Logo


def zuschneiden(im, al):
    ys, xs = np.where(al > .06)
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


for p in sorted(quelle.glob("*.*")):
    if p.suffix.lower() not in (".png", ".jpg") or (nur and p.stem not in nur):
        continue
    im = Image.open(p)
    al = form(im)
    if p.stem.endswith("-farbe"):
        a = np.asarray(im.convert("RGBA")).copy()
        rgb = a[..., :3].astype(int)
        grau = rgb.max(axis=2) - rgb.min(axis=2) < 40
        a[grau, :3] = 255
        a[..., 3] = al * 255
        out = Image.fromarray(a)
    else:
        w = np.full((*al.shape, 4), 255, np.uint8)
        w[..., 3] = al * 255
        out = Image.fromarray(w)
    out = zuschneiden(out, al)
    h = min(HOEHE, out.height)
    if out.width * h / out.height > 640:
        h = round(640 * out.height / out.width)
    out = out.resize((max(1, round(out.width * h / out.height)), h), Image.LANCZOS)
    out.save(ziel / f"{p.stem}.webp", lossless=False, quality=88, alpha_quality=95, method=6)
    print(f"{p.stem}: {out.width / out.height:.2f}  ({(ziel / (p.stem + '.webp')).stat().st_size / 1024:.1f} KB)")
