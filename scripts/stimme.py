#!/usr/bin/env python3
"""Sprecherstimme der Führung (Technik-Seite) aufnehmen: eine MP3 je Halt plus Zeitmarken für die Untertitel.

Stimme: Piper, de_DE-thorsten-high (Thorsten-Voice, CC0). Nach jeder Änderung an den Führungstexten
in assets/kraftwerk-inhalt.js neu ausführen:

    pip install piper-tts numpy
    python3 scripts/stimme.py <Pfad zu de_DE-thorsten-high.onnx> [Anlage, Vorgabe: gas]
"""
import hashlib, json, pathlib, re, subprocess, sys
import numpy as np
from piper import PiperVoice, SynthesisConfig

ROOT = pathlib.Path(__file__).resolve().parent.parent
MODEL, PLANT = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'gas')
OUT = ROOT / 'assets/technik/ton'
PAUSE = 0.38  # Sekunden zwischen zwei Sätzen

# Schreibweise fürs Vorlesen: Zahlen ausgeschrieben, Abkürzungen buchstabiert
AUSSPRACHE = [
    ('105.000', 'hundertfünftausend'), ('35.000', 'fünfunddreißigtausend'), ('18.000', 'achtzehntausend'),
    ('8.000', 'achttausend'), ('6.000', 'sechstausend'), ('3.000', 'dreitausend'), ('1.500', 'tausendfünfhundert'),
    ('SGT5-8000H', 'S G T fünf, achttausend H'),
]

def sprechtext(t):
    for a, b in AUSSPRACHE:
        t = re.sub(r'(?<![\d.])' + re.escape(a), b, t)
    if re.search(r'\d\.\d', t):
        sys.exit(f'Zahl mit Punkt ohne Aussprache: {t}')
    return t

js = "import(process.argv[1]).then(m => console.log(JSON.stringify(Object.values(m).find(a => a && a.id === process.argv[2] && a.tour).tour.map(h => h.s.split(/(?<=[.!?])\\s+(?=[A-ZÄÖÜ„])/)))))"
halte = json.loads(subprocess.run(['node', '--input-type=module', '-e', js, str(ROOT / 'assets/kraftwerk-inhalt.js'), PLANT], check=True, capture_output=True, text=True).stdout)

voice = PiperVoice.load(MODEL)
sr = voice.config.sample_rate
cfg = SynthesisConfig(length_scale=1.06, noise_scale=0.6, noise_w_scale=0.75)
OUT.mkdir(parents=True, exist_ok=True)
info = []
for i, saetze in enumerate(halte):
    teile, marken, t = [], [], 0.0
    for satz in saetze:
        a = np.concatenate([c.audio_float_array for c in voice.synthesize(sprechtext(satz), cfg)])
        marken.append(round(t, 2))
        teile += [a, np.zeros(int(sr * PAUSE), dtype=np.float32)]
        t += len(a) / sr + PAUSE
    pcm = np.concatenate(teile).astype('<f4').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-',
                    '-af', 'highpass=f=70,loudnorm=I=-17:TP=-1.5:LRA=9', '-ar', '44100', '-b:a', '80k', str(OUT / f'{PLANT}-{i}.mp3')], input=pcm, check=True)
    info.append(marken)
    print(i, len(saetze), f'{t:.1f} s')
version = hashlib.sha1(json.dumps(halte).encode()).hexdigest()[:8]
(OUT / f'{PLANT}.json').write_text(json.dumps({'v': version, 'marken': info}) + '\n')
