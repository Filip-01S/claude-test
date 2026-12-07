"""Original 12-second festive music bed for the Christmas videos (sleigh bells, celesta-style bells, bass).
Needs numpy. Run: python3 marketing/make-kit-audio.py"""
import wave
from pathlib import Path

import numpy as np

SR = 44100
TOTAL = 12.0
N = int(TOTAL * SR)
rng = np.random.default_rng(12)
BPM = 120
B = 60 / BPM


def note(f):
    return 440 * 2 ** ((f - 69) / 12)


def bell(freq, dur=1.4, amp=0.25):
    t = np.arange(int(dur * SR)) / SR
    s = (np.sin(2 * np.pi * freq * t) + 0.45 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-6 * t)
         + 0.25 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-12 * t))
    s *= np.exp(-3.2 * t)
    s[: 80] *= np.linspace(0, 1, 80)
    return s * amp


def bass(freq, dur, amp=0.32):
    t = np.arange(int(dur * SR)) / SR
    s = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t)
    return s * np.exp(-2.5 * t) * amp


def jingle(amp=0.07):
    n = int(0.09 * SR)
    s = rng.standard_normal(n)
    s = np.diff(s, prepend=0)
    s = np.diff(s, prepend=0)
    return s * np.exp(-np.linspace(0, 7, n)) * amp


def place(buf, sig, at):
    i = int(at * SR)
    j = min(len(buf), i + len(sig))
    if i < len(buf):
        buf[i:j] += sig[: j - i]


L = np.zeros(N)
Rr = np.zeros(N)
melody = [(0, 76, 1), (1, 79, 1), (2, 81, 1), (3, 79, 1), (4, 76, 2), (6, 74, 1), (7, 72, 1),
          (8, 74, 1), (9, 76, 1), (10, 79, 2), (12, 76, 1), (13, 74, 1), (14, 72, 2),
          (16, 72, 1), (17, 76, 1), (18, 79, 1), (19, 84, 3)]
for beat, n, d in melody:
    at = 0.5 + beat * B
    s = bell(note(n), 1.2 + d * 0.3)
    place(L, s * 0.9, at)
    place(Rr, s, at + 0.004)
chords = [48, 45, 41, 43, 48, 45, 41, 43, 48, 48, 48, 48]
for k, root in enumerate(chords):
    at = 0.5 + k * 2 * B
    if at > TOTAL - 1:
        break
    place(L, bass(note(root), 2 * B), at)
    place(Rr, bass(note(root), 2 * B), at)
    for m, iv in enumerate([12, 16, 19]):
        s = bell(note(root + iv + 12), 0.9, 0.06)
        place(L, s, at + B + m * 0.02)
        place(Rr, s, at + B + m * 0.02 + 0.006)
t = 0.5
while t < TOTAL - 1.2:
    place(L, jingle(0.08 if round((t - 0.5) / (B / 2)) % 2 == 0 else 0.05), t)
    place(Rr, jingle(0.06), t + 0.01)
    t += B / 2
for k, n in enumerate([84, 88, 91, 96]):
    s = bell(note(n), 2.5, 0.18)
    place(L, s, 9.7 + k * 0.08)
    place(Rr, s, 9.7 + k * 0.08 + 0.005)

mix = np.stack([L, Rr], axis=1)
mix *= 0.89 / np.max(np.abs(mix))
fade = int(0.8 * SR)
mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
out = Path(__file__).resolve().parent / 'audio' / 'xmas.wav'
with wave.open(str(out), 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('Music:', out)
