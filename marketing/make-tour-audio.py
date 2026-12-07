"""Original music bed for the app tour videos (audio/tour.wav), timed to audio/tour-timeline.json.
Reuses the instruments from make-audio.py. Needs numpy. Run: python3 marketing/make-tour-audio.py"""
import importlib.util
import json
import wave
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('kasa_audio', HERE / 'make-audio.py')
A = importlib.util.module_from_spec(spec)
spec.loader.exec_module(A)

SR = A.SR
TL = json.loads((HERE / 'audio' / 'tour-timeline.json').read_text())
TOTAL = TL['total']
BAR = TL['bar']
BEAT = BAR / 4
N = int(TOTAL * SR)
place, hz = A.place, A.hz

# Key of D: D – Bm – G – A, then a lift to Em – A for the last bar of each eight.
PROG = [(50, [62, 66, 69]), (47, [62, 66, 71]), (43, [62, 67, 71]), (45, [61, 64, 69]),
        (50, [62, 66, 69]), (47, [62, 66, 71]), (40, [62, 67, 71]), (45, [61, 64, 69])]


def section(t):
    for s in TL['scenes']:
        if s['start'] <= t + 1e-6 < s['start'] + s['dur']:
            return s['key']
    return 'end'


def main():
    mus = np.zeros(N)
    pads = np.zeros(N)
    fx = np.zeros(N)
    nbars = int(round(TOTAL / BAR))
    for b in range(nbars):
        t0 = b * BAR
        key = section(t0)
        root, notes = PROG[b % len(PROG)]
        place(pads, A.pad([hz(m) for m in notes], BAR + 0.4), t0, 0.5 if key != 'privacy' else 0.65)
        if key == 'intro':
            if b == 1:
                for s in range(16):
                    place(mus, A.shaker(), t0 + s * BEAT / 4, 0.02 + 0.08 * s / 16)
            continue
        if key == 'end':
            if t0 == next(s['start'] for s in TL['scenes'] if s['key'] == 'end'):
                place(mus, A.kick(), t0, 0.8)
                place(mus, A.bass(hz(38), 3.0), t0, 0.5)
            continue
        quiet = key == 'privacy'
        place(mus, A.bass(hz(root - 12), BEAT * 1.4), t0, 0.5 if not quiet else 0.3)
        place(mus, A.bass(hz(root - 12), BEAT * 0.9), t0 + BEAT * 2.5, 0.35 if not quiet else 0.2)
        if not quiet:
            place(mus, A.kick(), t0, 0.8)
            place(mus, A.kick(), t0 + BEAT * 2.5, 0.3)
            place(mus, A.snap(), t0 + BEAT, 0.22)
            place(mus, A.snap(), t0 + BEAT * 3, 0.28)
            busy = key in ('more', 'import', 'ukdates')
            for s in range(8 if not busy else 16):
                step = BEAT / 2 if not busy else BEAT / 4
                place(mus, A.shaker(), t0 + s * step, 0.08 if s % 2 else 0.05)
        arp = notes + [notes[1] + 12, notes[2], notes[1], notes[0] + 12, notes[2]]
        for s in range(8):
            place(mus, A.pluck(hz(arp[s % len(arp)] + 12), 0.5), t0 + s * BEAT / 2, 0.14 if not quiet else 0.09)

    for s in TL['scenes'][1:]:
        place(fx, A.whoosh(0.55), s['start'] - 0.32, 0.16)
        if s['key'] == 'privacy':
            place(fx, A.lock(), s['start'] + 0.35, 0.5)
        if s['key'] == 'end':
            place(fx, A.logo_chime(), s['start'] + 0.1, 0.55)
        if s['key'] == 'add':
            place(fx, A.tap(), s['start'] + 0.8, 0.35)
            place(fx, A.tap(), s['start'] + 1.0, 0.3)
        if s['key'] == 'pln':
            place(fx, A.till(), s['start'] + 1.4, 0.4)
    place(fx, A.pop(), 0.05, 0.45)
    place(fx, A.ding(hz(86), 1.2), 0.6, 0.16)

    pads = A.lowpass(pads, 2200)
    music_l = mus + pads
    d = int(0.012 * SR)
    music_r = np.concatenate([np.zeros(d), music_l[:-d]])
    left, right = 0.5 * music_l + 0.8 * fx, 0.5 * music_r + 0.8 * fx
    f = int(1.2 * SR)
    for ch in (left, right):
        ch[-f:] *= np.linspace(1, 0, f)
    peak = max(np.abs(left).max(), np.abs(right).max())
    pcm = (np.stack([left / peak * 0.89, right / peak * 0.89], axis=1) * 32767).astype('<i2')
    out = HERE / 'audio' / 'tour.wav'
    with wave.open(str(out), 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f'marketing/audio/{out.name} ({TOTAL:.1f}s)')


if __name__ == '__main__':
    main()
