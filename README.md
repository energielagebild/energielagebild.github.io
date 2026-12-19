# Lagebild Energieversorgung

Privates Live-Dashboard mit Fakten, Statistiken und Nachrichten zur Energieversorgung in Deutschland, Europa und weltweit.

## So bleibt es aktuell

| Was | Woher | Wie oft |
|---|---|---|
| Strommix, Ökostrom-Anteil, Börsenstrompreis | Energy-Charts (Fraunhofer ISE) | live im Browser, alle 15 Min. |
| Europa-Vergleich, Gasspeicher, Brent, TTF, News | Energy-Charts, GIE AGSI+, Yahoo Finance, RSS-Feeds | stündlich per GitHub Action (`.github/workflows/update.yml`) |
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
