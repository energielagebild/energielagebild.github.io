# Lagebild Energieversorgung

Privates Live-Dashboard mit Fakten, Statistiken und Nachrichten zur Energieversorgung in Deutschland, Europa und weltweit.

## So bleibt es aktuell

| Was | Woher | Wie oft |
|---|---|---|
| Strommix, Ökostrom-Anteil, Börsenstrompreis, Grenzflüsse | SMARD (Bundesnetzagentur) und Energy-Charts (Fraunhofer ISE); fällt eine Quelle aus, springt die andere ein | live im Browser, alle 15 Min. |
| Europa-Vergleich, Gasspeicher, Brent, TTF, News | Energy-Charts, GIE AGSI+, Yahoo Finance, RSS-Feeds | stündlich per GitHub Action (`.github/workflows/update.yml`) |
| Pressemeldungen (Bundesnetzagentur, Ministerium, Netzbetreiber, Energieunternehmen, Verbände, Fraunhofer ISE und IEG) | RSS-Feeds der Herausgeber, sonst Google-News-Suche auf deren Website; Listen `PRESSE`, `PRESSEBEREICH` und `FORSCHUNG` in `scripts/update.py`, Auswahl nach Wichtigkeit in `presse_wert()` | mit den News |
| Aktienkurse (112 Unternehmen der Energiebranche, Liste `AKTIEN` in `scripts/update.py` und `worker/live-proxy.js`; Übersicht in `data/aktien_liste.json`, Verläufe je Firma in `data/kurse/`) | Yahoo Finance, etwa 15 Minuten verzögert | mit jedem Datenlauf; mit dem Live-Proxy alle 2 Minuten, solange die Seite offen ist |
| Suche über alle Branchen: rund 13.000 Aktien, die an Xetra oder in Frankfurt gehandelt werden (`data/aktien_suche.json`, gebaut von `scripts/aktien_suche.py`) | Deutsche Börse; Kurse und Verläufe einzeln über den Live-Proxy von Yahoo Finance | Verzeichnis alle 7 Tage, Kurse bei der Suche |
| Energieunternehmen ohne eigene Aktie und ihre Eigentümer | Beteiligungslisten der Konzerne | von Hand in `data/aktien_ohne.json` |
| Wetterkarte (Wind in 120 m, Sonne, Temperatur) | Modell ICON des Deutschen Wetterdienstes über Open-Meteo | alle 3 Stunden, je 30 Stunden im Voraus (`data/wetter.json`) |
| Energie der Welt (Energiemix, Strommix, CO₂, Solar- und Windausbau) | Our World in Data, IRENA | alle 7 Tage geprüft (`data/weltdaten.json`) |
| „Aktuelle Last“ der Blöcke Lausward Fortuna und Niederaußem K (Technik) | SMARD, gemessene Leistung je Block | mit jedem Datenlauf (`data/bloecke.json`). Betreiber melden erst nach fünf Tagen: Ist kein Messwert der letzten drei Stunden da, schätzt die Seite aus Börsenpreis und Kosten, schreibt das dazu und nennt den letzten Messwert |
| Jahresmittel der CO₂-Uhr | SMARD, Tageswerte | täglich geprüft (`data/stromjahr.json`), bis Anfang Februar gilt das Vorjahr |
| Eine Woche Strom, damals und heute | SMARD | täglich geprüft (`data/wochen.json`) |
| Stromkosten, Batteriespeicher, Rechenzentren, Auslastung | IRENA, Battery Charts, IEA, Bitkom, Bundesnetzagentur | von Hand in `data/ausblick.json` |
| Jahreswerte, Haushaltspreise, CO₂-Preis, Weltstrom | BDEW/ZSW, UBA, Destatis, Ember, ICE | von Hand in `data/*.json` |

Fällt eine Quelle aus, bleiben ihre letzten Werte stehen. `data/meta.json` zeigt, welche Quelle zuletzt geklappt hat.

**Gasspeicher zuverlässig:** kostenlosen API-Schlüssel bei https://agsi.gie.eu registrieren und als Repository-Secret `AGSI_KEY` hinterlegen.

## Lokal ansehen

```
python3 -m http.server
```
und http://localhost:8000 öffnen.

## Optionale Secrets

- `AGSI_KEY`: kostenloser Schlüssel von agsi.gie.eu für stündliche Gasspeicher-Daten.
- `ANTHROPIC_API_KEY`: schreibt zu jeder neuen Nachricht eine kurze deutsche Zusammenfassung (scripts/summarize.py). Ohne Key zeigt die Seite den Teasertext aus dem Feed.

## Echtzeit-Netzfrequenz (optional)

Energy-Charts erlaubt Abfragen aus dem Browser nur von der eigenen Domain. Für den Live-Graphen im Sekundentakt läuft deshalb ein kleiner, kostenloser Cloudflare Worker als Vermittler (`worker/live-proxy.js`). Er speichert nichts und braucht keine Schlüssel.

Meldet ein Übertragungsnetzbetreiber nichts an SMARD, bleibt dort die Summe für ganz Deutschland leer. Dann addieren Website (`ergaenzen()` in `assets/app.js`) und Datenlauf (`smard_ergaenzen()` in `scripts/update.py`) die vier Netzgebiete einzeln. Im fehlenden Gebiet gelten für Last, Wind und Solar die Prognosen vom Vortag, sonst der letzte gemeldete Wert. Die Karte nennt das Gebiet und schreibt „teils geschätzt“. Unter Wind, Solar und Last steht, wie viel GW davon geschätzt sind (`g` je Viertelstunde in `data/strommix.json`). „Live“ steht nur bei Werten, die höchstens drei Stunden alt sind.

Ist Energy-Charts gestört oder sind dessen Werte älter als 5 Minuten, holt der Worker die Frequenz von [netzfrequenzmessung.de](https://www.netzfrequenzmessung.de/aktuelles.htm) (alle 3 Sekunden ein Wert, nur für private Nutzung). Die Karte nennt immer die Quelle, die gerade läuft. Sobald Energy-Charts wieder frische Werte hat, schaltet er von selbst zurück.

1. Kostenloses Konto auf https://dash.cloudflare.com anlegen.
2. Links **Workers & Pages** → **Erstellen** → **Worker erstellen** („Hello World“), Name z. B. `energie-live` → **Bereitstellen**.
3. **Code bearbeiten**, den Inhalt von `worker/live-proxy.js` komplett einfügen → **Bereitstellen**.
4. Die Adresse des Workers in `index.html` bei `<meta name="live-proxy" content="…">` eintragen (aktuell `https://live.energie-lagebild.workers.dev`).

Ohne Eintrag nutzt die Seite weiter die stündlichen Daten.

## Hintergrund und Globus

- `assets/bg.js` zeichnet den animierten Wärmebild-Hintergrund (WebGL, ohne Bibliothek). Die „Temperatur“ wechselt je Abschnitt; oben folgt sie dem heutigen Börsenstrompreis. Ohne WebGL bleibt ein ruhiges Bild.
- Der Europa-Globus nutzt `assets/geo.json` (Ländergrenzen aus Natural Earth über `world-atlas`). Neu erzeugen: `npm install` und `npm run geo`.

## Dark Mode und Light Mode

Dunkel ist die Grundform. Der Schalter mit Mond und Sonne (in der Leiste, auf der Technik-Seite, in den Spielen, auf der Passwortseite und als Kästchen in der Fußzeile) setzt die Klasse `hell` am `html`, gemerkt in `localStorage` (`lagebild-licht`). `assets/licht.js` baut den Schalter und den fließenden Wechsel, `assets/licht.css` enthält die hellen Farben. Regeln für neue Teile:

- In CSS kein festes Weiß oder Schwarz, sondern `rgb(var(--we)/.2)` (Weiß, hell Schwarz), `var(--weiss,#fff)`, `rgb(var(--pl,10 10 16)/.7)` (dunkle Platte), `var(--auf,#000)` (Schrift auf voller Fläche) und `rgb(var(--hof)/.6)` (Hof um Schrift).
- In `app.js` `WS(a)`, `PL(a)`, `SH(a)` für Unbuntes, `FB('#…')` für eine einzelne Datenfarbe und `je(…)` um jede Farbtabelle.
- Nach dem Wechsel feuert `window` das Ereignis `licht`, darauf zeichnet `app.js` alles neu. Wer sein Bild zwischenspeichert, muss es dann verwerfen.

## Animationen aus

Der Knopf mit Pause und Abspielen (in der Leiste, auf der Technik-Seite, im 3D-Vollbild, in den Spielen und als Kästchen in der Fußzeile) hält alles an, was sich bewegt, ohne neu zu laden. Gemerkt in `localStorage` (`lagebild-motion`, `on` oder `off`). Ohne eigene Wahl gilt „Bewegung reduzieren“ am Gerät. `assets/ruhe.js` setzt die Klasse `still` am `html`, `assets/ruhe.css` schaltet damit alle CSS-Animationen und Übergänge ab. Regeln für neue Teile:

- CSS-Animationen brauchen nichts Eigenes, müssen aber ohne Animation fertig aussehen. Kein eigenes `prefers-reduced-motion`, das würde die Wahl am Knopf übergehen (Ausnahme: die Passwortseite, dort läuft `ruhe.js` nicht).
- Skripte fragen `RUHE.an` (`true` heißt: Animationen aus) und hören am `window` auf das Ereignis `ruhe`.
- 3D-Modelle fragen in `tick` immer `c.MOTION`. Im Aus-Zustand kommt `dt = 20`, damit jede Stellung sofort erreicht ist. Uhren und Drehungen dürfen dann nicht weiterzählen.
- Zahlen bleiben live, aber ruhig: Die Frequenzkurve rückt alle 30 s nach, der CO₂-Zähler jede Minute.

Die scharfen Blitze (`assets/blitz-quer-scharf.webp`, `assets/blitz-hoch-scharf.webp`) sind dieselben Blitze wie in `blitz-quer.webp` und `blitz-hoch.webp` ohne Leuchten: gleiches Zeichenskript, Startwert 8, nur die Ebene `kern`. Wer die Blitze neu zeichnet, muss beide Fassungen neu erzeugen.

## Benachrichtigungen

`assets/melder.js` meldet Ereignisse mit kurzen Tönen, solange die Seite offen ist (Glocke oben rechts): Netzfrequenz unter 49,90 oder über 50,10 Hz, wichtige und neue Nachrichten, Börsenstrompreis, Ökostrom-Anteil, Gasspeicher und weitere Zahlen. `app.js` übergibt die Daten nach jeder Aktualisierung. Schwellen stehen bei den Auslösern in `melder.js`, die Stichwörter für „wichtig“ in `istWichtig`. Einstellungen und Verlauf bleiben im Browser.

## Themen (Navigation)

Das Lagebild beginnt mit der Startseite, die alles Aktuelle auf einen Blick zeigt: acht Zahlen, Strompreis je Stunde, Nachrichten, Aktien und Wetter. Jede Angabe führt zu ihrer Karte, Werte von früheren Tagen tragen ihr Datum. Danach kommen fünf Themen: Strom, Verbrauch, Märkte, Zukunft, Welt (mit Nachrichten, Glossar und Quellen). Immer eines ist zu sehen, gewechselt wird über die Themenleiste (am PC oben, am Handy unten). `assets/dashboard.js` enthält die Liste `THEMEN` mit den Abschnitten je Thema, `fahreZu()` in `app.js` wechselt und springt. Ein neuer Abschnitt kommt in `_src/index.html` in das passende `<div class="thema">`. Die Startseite füllt `drawStart()`. Bleibt das Lagebild über Nacht offen, beginnt es am nächsten Tag wieder dort. Am Handy ruhen die runden Knöpfe Technik und Spiele halb im Rand und fahren beim Runterscrollen ganz hinaus (Klasse `fab-weg`), damit sie auf keinem Text liegen.

## Laufband

Liefert ein 3D-Modell `anflug: { von: [x, y, z], ms }` (bisher nur Lausward in `assets/kraftwerk.js`), fliegt die Kamera beim ersten Öffnen je Seitenaufruf von dort im Bogen zur Gesamtansicht `HOME`. Überspringbar per Knopf oder Druck aufs Bild, bei reduzierter Bewegung entfällt er.

`assets/laufband.js` zeigt am unteren Rand (am Handy oben) laufend Netzwerte, Marktpreise, Aktienkurse und Schlagzeilen. Den Inhalt stellt `drawBand()` in `app.js` zusammen. Es steht nur, solange der Mauszeiger darauf ist oder ein Finger es hält, danach läuft es weiter (Toms Wunsch, 29.12.2026). Ziehen verschiebt es. Einzeln ausblenden lässt es sich nicht (Toms Wunsch, 27.12.2026), bei „Animationen aus“ verschwindet es ganz und gibt seinen Platz frei (28.12.2026). Es ist ein durchgehender Streifen über Technik-Seite, Lagebild und Spiele-Seite: Beim Seitenwechsel fährt die Kamera an ihm entlang (`window.bandCam`), neu aufgebaut wird es dabei nicht. Technik, Spiele und das 3D-Vollbild halten Abstand zum Band (`--band`, `--oben`).

## Spiele

`assets/games.js` enthält die drei Tagesspiele (Stromwort, Vier Leitungen, Energie-Schätzer) und das wöchentliche Kreuzworträtsel, die Inhalte stehen in `assets/spiele-inhalt.js`.

- **Energie-Schätzer:** Jeden Tag eine Frage aus den Daten und vier aus `SPIELE.fakten` (eine Jahreszahl, eine technische, zwei weitere). Die Fakten laufen der Reihe nach durch und wiederholen sich erst, wenn alle dran waren. Neue Fragen unten anhängen, mit `r:3`, `r:4` und so weiter. Fragen zu einem bestimmten Tag entfallen, wenn die Daten älter als zwei Tage sind.
- **Kreuzworträtsel:** jeden Montag neu, Nr. 1 gehört zum 21.12.2026. Wörter und Hinweise stehen in `scripts/kreuzwort_woerter.txt`. `python3 scripts/build_kreuz.py 60` ergänzt `assets/kreuzwort.json` auf 60 Rätsel, vorhandene bleiben unverändert. Sind alle durch, geht es wieder von vorn los.
