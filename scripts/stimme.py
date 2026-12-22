#!/usr/bin/env python3
"""Aufnahmen der Sprecherin für die Führung (Technik-Seite) einbauen: eine MP3 je Halt plus Zeitmarken für die Untertitel.

Die Aufnahme enthält alle Halte am Stück, auch auf mehrere Dateien verteilt. Aktuell: künstlich entworfene Stimme
„3a“ (Qwen3-TTS, Apache 2.0). Das Skript erkennt die Wörter, findet damit die Satzgrenzen, schneidet in den
Sprechpausen und setzt gleichmäßige Pausen. Nach jeder Änderung an den Texten in assets/kraftwerk-inhalt.js neu aufnehmen.

    pip install faster-whisper numpy
    python3 scripts/stimme.py <Anlage, z. B. gas> <teil-1.mp3> [<teil-2.mp3> …]
"""
import difflib, hashlib, json, pathlib, re, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel

ROOT = pathlib.Path(__file__).resolve().parent.parent
PLANT, DATEIEN = sys.argv[1], sys.argv[2:]
OUT = ROOT / 'assets/technik/ton'
SR = 44100
PAUSE = 0.6   # Sekunden zwischen zwei Sätzen
LEISE = 0.012 # Pegel, unter dem Stille gilt

def laden(f, sr):
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'], check=True, capture_output=True)
    return np.frombuffer(r.stdout, np.float32)

js = "import(process.argv[1]).then(m => console.log(JSON.stringify(Object.values(m).find(a => a && a.id === process.argv[2] && a.tour).tour.map(h => h.s.split(/(?<=[.!?])\\s+(?=[A-ZÄÖÜ„])/)))))"
halte = json.loads(subprocess.run(['node', '--input-type=module', '-e', js, str(ROOT / 'assets/kraftwerk-inhalt.js'), PLANT], check=True, capture_output=True, text=True).stdout)
saetze = [(i, s) for i, h in enumerate(halte) for s in h]

norm = lambda t: re.sub(r'[^a-zäöüß0-9]', '', t.lower())
modell = WhisperModel('base', device='cpu', compute_type='int8')
ton, gehoert, zeit, versatz = [], '', [], 0.0
for f in DATEIEN:
    for seg in modell.transcribe(laden(f, 16000), language='de', word_timestamps=True)[0]:
        for w in seg.words:
            z = norm(w.word)
            gehoert += z
            zeit += [versatz + w.start + (w.end - w.start) * k / len(z) for k in range(len(z))]
    a = laden(f, SR)
    ton += [a, np.zeros(SR // 2, np.float32)]
    versatz += len(a) / SR + 0.5
ton = np.concatenate(ton)

# Text und Erkanntes zeichenweise abgleichen, Zeit je Zeichen des Textes
soll = ''.join(norm(s) for _, s in saetze)
paare = [(m.a + k, m.b + k) for m in difflib.SequenceMatcher(None, soll, gehoert, autojunk=False).get_matching_blocks() for k in range(m.size)]
treffer = len(paare) / len(soll)
print(f'Übereinstimmung mit dem Text: {treffer:.0%}')
if treffer < 0.75:
    sys.exit('Die Aufnahme passt nicht zum Text.')
zeit_bei = lambda pos: np.interp(pos, [p for p, _ in paare], [zeit[q] for _, q in paare])

# Satzgrenze = längste Stille in der Nähe der erwarteten Stelle
n = SR // 100
pegel = np.sqrt(np.mean(ton[:len(ton) // n * n].reshape(-1, n) ** 2, axis=1))
def stille(t):
    a, b = max(0, int((t - 0.9) * 100)), min(len(pegel), int((t + 0.9) * 100))
    best, start = (0, int(t * 100)), None
    for k in range(a, b + 1):
        if k < b and pegel[k] < LEISE:
            start = k if start is None else start
        elif start is not None:
            best, start = max(best, (k - start, (k + start) // 2)), None
    if best[0] < 8:
        print(f'  Achtung: bei {t:.1f} s keine klare Pause')
    return best[1] * n
pos, grenzen = 0, [0]
for _, s in saetze[:-1]:
    pos += len(norm(s))
    grenzen.append(stille(float(zeit_bei(pos))))
grenzen.append(len(ton))

OUT.mkdir(parents=True, exist_ok=True)
marken, k = [], 0
for i, h in enumerate(halte):
    teile, m, t = [], [], 0.0
    for _ in h:
        a = ton[grenzen[k]:grenzen[k + 1]]
        k += 1
        laut = np.flatnonzero(np.abs(a) > LEISE)
        a = a[max(0, laut[0] - SR // 20):laut[-1] + SR // 7].copy()
        r = SR // 100
        a[:r] *= np.linspace(0, 1, r)
        a[-r:] *= np.linspace(1, 0, r)
        m.append(round(t, 2))
        teile += [a, np.zeros(int(SR * PAUSE), np.float32)]
        t += len(a) / SR + PAUSE
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-17:TP=-1.5:LRA=9', '-ar', '44100', '-b:a', '96k', str(OUT / f'{PLANT}-{i}.mp3')], input=np.concatenate(teile).tobytes(), check=True)
    marken.append(m)
    print(i, len(h), f'{t:.1f} s')
version = hashlib.sha1(b''.join((OUT / f'{PLANT}-{i}.mp3').read_bytes() for i in range(len(halte)))).hexdigest()[:8]
(OUT / f'{PLANT}.json').write_text(json.dumps({'v': version, 'marken': marken}) + '\n')
