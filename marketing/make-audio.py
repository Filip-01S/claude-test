"""Builds the promo videos' soundtrack: original synthesised music + sound effects + the voiceover.

Everything except the voiceover is generated here from scratch (no samples, no licensing).
The voiceover files (audio/vo-<lang>.mp3) were made with ElevenLabs; audio/vo-lines.json says
where each spoken line sits in them. Output: audio/soundtrack-<lang>.wav (23 s, stereo, 44.1 kHz).
Needs numpy and ffmpeg. Run: python3 marketing/make-audio.py
"""
import json
import subprocess
import wave
from pathlib import Path

import numpy as np

SR = 44100
DIR = Path(__file__).resolve().parent / 'audio'
rng = np.random.default_rng(7)

# Video timeline (must match render.cjs): intro 2.4 s, four 3.4 s feature scenes, privacy 3.4 s, end 4.0 s.
SCENES = [0.0, 2.4, 5.8, 9.2, 12.6, 16.0, 19.4]
TOTAL = 23.4
N = int(TOTAL * SR)

# 141.18 BPM: one bar = 1.7 s, so every scene is exactly two bars. The beat drops at 2.4 s.
BAR = 1.7
BEAT = BAR / 4
GRID0 = 2.4 - BAR  # first bar line (one bar of build-up before the drop)


def t_arr(n):
    return np.arange(n) / SR


def place(buf, sig, at, gain=1.0):
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i] * gain


def env(n, a=0.005, r=None, curve=4.0):
    """Attack then exponential-ish release over the whole length."""
    t = np.linspace(0, 1, n)
    e = np.exp(-curve * t)
    att = max(1, int(a * SR))
    e[:att] *= np.linspace(0, 1, att)
    return e


def lowpass(x, cutoff):
    """One-pole low-pass (cheap and smooth)."""
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


# ---------------------------------------------------------------- instruments
def pad(freqs, dur):
    n = int(dur * SR)
    t = t_arr(n)
    x = np.zeros(n)
    for f in freqs:
        for det in (-0.12, 0.0, 0.12):  # slight detune for width
            ff = f * 2 ** (det / 12)
            x += np.sin(2 * np.pi * ff * t) + 0.25 * np.sin(4 * np.pi * ff * t) + 0.08 * np.sin(6 * np.pi * ff * t)
    x /= len(freqs) * 3
    a, r = int(0.25 * SR), int(0.5 * SR)
    e = np.ones(n)
    e[:a] = np.linspace(0, 1, a)
    e[-r:] = np.linspace(1, 0, r)
    return x * e


def pluck(f, dur=0.5):
    """Karplus–Strong plucked string."""
    n = int(dur * SR)
    p = max(2, int(SR / f))
    buf = rng.uniform(-1, 1, p)
    out = np.empty(n)
    for i in range(n):
        out[i] = buf[i % p]
        buf[i % p] = 0.5 * (buf[i % p] + buf[(i + 1) % p]) * 0.996
    return out * env(n, 0.002, curve=3)


def bass(f, dur):
    n = int(dur * SR)
    t = t_arr(n)
    x = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)
    return x * env(n, 0.01, curve=2.2)


def kick():
    n = int(0.35 * SR)
    t = t_arr(n)
    f = 45 + 110 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 9)


def snap():
    n = int(0.25 * SR)
    t = t_arr(n)
    noise = rng.uniform(-1, 1, n)
    body = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)
    x = noise - lowpass(noise, 1200)  # high-passed noise
    return (0.8 * x * np.exp(-t * 22) + 0.4 * body)


def shaker():
    n = int(0.08 * SR)
    noise = rng.uniform(-1, 1, n)
    x = noise - lowpass(noise, 6000)
    return x * env(n, 0.003, curve=6)


# ---------------------------------------------------------------- sound effects
def whoosh(dur=0.55, up=True):
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    noise = rng.uniform(-1, 1, n)
    # Sweep a band by mixing two low-passes with a moving cutoff (approximated per block).
    out = np.zeros(n)
    block = 512
    lo_state = hi_state = 0.0
    for s in range(0, n, block):
        k = s / n
        c = 300 + (5000 if up else -0) * (k if up else 1 - k)
        a_lo = np.exp(-2 * np.pi * c / SR)
        a_hi = np.exp(-2 * np.pi * (c * 0.35) / SR)
        for i in range(s, min(n, s + block)):
            lo_state = (1 - a_lo) * noise[i] + a_lo * lo_state
            hi_state = (1 - a_hi) * noise[i] + a_hi * hi_state
            out[i] = lo_state - hi_state
    shape = np.sin(np.pi * t) ** 1.6
    return out * shape * 2.2


def tap():
    n = int(0.06 * SR)
    t = t_arr(n)
    x = np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 120) + 0.4 * rng.uniform(-1, 1, n) * np.exp(-t * 300)
    return x


def ding(f=1568.0, dur=0.9):
    n = int(dur * SR)
    t = t_arr(n)
    x = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * d) for m, a, d in [(1, 1, 4), (2.76, 0.35, 7), (5.4, 0.15, 12)])
    return x * env(n, 0.002, curve=0.1)


def till():
    """A soft cash-register 'ka-ching' (kasa = till): a click, then two bright bells."""
    out = np.zeros(int(1.2 * SR))
    place(out, tap(), 0.0, 0.8)
    place(out, ding(2093.0, 1.0), 0.07, 0.55)
    place(out, ding(2637.0, 1.0), 0.13, 0.45)
    return out


def lock():
    out = np.zeros(int(0.4 * SR))
    place(out, tap(), 0.0, 0.9)
    n = int(0.12 * SR)
    t = t_arr(n)
    place(out, np.sin(2 * np.pi * 520 * t) * np.exp(-t * 40), 0.05, 0.7)
    return out


def pop():
    n = int(0.25 * SR)
    t = t_arr(n)
    f = 300 + 900 * np.exp(-t * 25)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)


def logo_chime():
    """The 'kasa.' sound logo: a rising fifth, then the octave – the green dot landing."""
    out = np.zeros(int(1.8 * SR))
    for k, (m, at) in enumerate([(72, 0.0), (79, 0.14), (84, 0.3)]):
        place(out, ding(hz(m), 1.4), at, 0.5 - k * 0.06)
        place(out, pluck(hz(m - 12), 0.8), at, 0.25)
    return out


# ---------------------------------------------------------------- music
def music():
    L = np.zeros(N)
    # Key of F: F – C – Dm – B♭ (one chord per bar), voiced around middle C.
    chords = [(53, [65, 69, 72]), (48, [64, 67, 72]), (50, [62, 65, 69]), (46, [62, 65, 70])]
    nbars = int((TOTAL - GRID0) / BAR) + 1
    pad_track = np.zeros(N)
    # Soft pad from the very start (fades in under the logo).
    place(pad_track, pad([hz(m) for m in chords[0][1]], GRID0 + BAR + 0.3), 0.0, 0.5)
    for b in range(nbars):
        t0 = GRID0 + b * BAR
        root, notes = chords[b % 4]
        if t0 >= SCENES[1] - 0.01:
            place(pad_track, pad([hz(m) for m in notes], BAR + 0.4), t0, 0.5)
        playing = SCENES[1] - 0.01 <= t0 < SCENES[6] - 0.01  # beat runs from the drop to the end card
        if playing:
            # Bass on 1 and the 'and' of 2.
            place(L, bass(hz(root - 12), BEAT * 1.4), t0, 0.55)
            place(L, bass(hz(root - 12), BEAT * 0.9), t0 + BEAT * 1.5, 0.4)
            # Half-time drums: kick on 1 (and a ghost on the 'and' of 3), snap on 3.
            place(L, kick(), t0, 0.85)
            place(L, kick(), t0 + BEAT * 2.5, 0.35)
            place(L, snap(), t0 + BEAT * 2, 0.32)
            for s in range(8):
                place(L, shaker(), t0 + s * BEAT / 2, 0.10 if s % 2 else 0.06)
            # Plucked arpeggio in 8ths.
            arp = notes + [notes[1] + 12, notes[2], notes[1], notes[0] + 12, notes[2]]
            for s in range(8):
                place(L, pluck(hz(arp[s % len(arp)] + 12), 0.45), t0 + s * BEAT / 2, 0.16)
        elif t0 < SCENES[1]:
            # Build-up bar: a rising shaker roll into the drop.
            for s in range(16):
                place(L, shaker(), t0 + s * BEAT / 4, 0.02 + 0.08 * s / 16)
    # End card: one last chord and kick, then let it ring.
    place(L, kick(), SCENES[6], 0.8)
    place(L, bass(hz(41), 2.5), SCENES[6], 0.5)
    place(pad_track, pad([hz(m) for m in [65, 69, 72, 77]], TOTAL - SCENES[6]), SCENES[6], 0.55)
    pad_track = lowpass(pad_track, 2200)
    return L + pad_track


# ---------------------------------------------------------------- voiceover
def load_mp3(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def voice_track(lang, lines):
    vo = load_mp3(DIR / f'vo-{lang}.mp3')
    # Level each voice to the same loudness (RMS of the spoken parts at -19 dBFS).
    spoken = np.concatenate([vo[int(a * SR): int(b * SR)] for a, b in lines])
    vo = vo * (10 ** (-19 / 20) / np.sqrt(np.mean(spoken ** 2)))
    out = np.zeros(N)
    spans = []
    # Each line starts a moment after its scene appears (the intro line as the wordmark lands).
    offsets = [0.75, 0.35, 0.3, 0.3, 0.3, 0.35, 0.1]
    for k, (a, b) in enumerate(lines):
        # A little room either side, without catching the start of the next line.
        nxt = lines[k + 1][0] if k + 1 < len(lines) else b + 1
        seg = vo[int(max(0, a - 0.03) * SR): int((b + min(0.12, nxt - b - 0.01)) * SR)]
        fade = int(0.01 * SR)
        seg[:fade] *= np.linspace(0, 1, fade)
        seg[-fade:] *= np.linspace(1, 0, fade)
        at = SCENES[k] + offsets[k]
        place(out, seg, at)
        spans.append((at, at + len(seg) / SR))
    return out, spans


def build(lang, lines):
    mus = music()
    vo, spans = voice_track(lang, lines)
    # Duck the music under the voice (smoothed gain curve).
    duck = np.ones(N)
    for a, b in spans:
        duck[int((a - 0.1) * SR): int((b + 0.15) * SR)] = 0.32
    duck = lowpass(duck, 6)

    fx = np.zeros(N)
    place(fx, pop(), 0.05, 0.5)
    place(fx, ding(hz(88), 1.2), 0.55, 0.18)  # sparkle as the wordmark rises
    for s in SCENES[1:]:
        place(fx, whoosh(0.55), s - 0.32, 0.22)
    # Pounds and złoty: the amount is typed in (two taps), then the till rings as it converts.
    place(fx, tap(), SCENES[2] + 0.45, 0.45)
    place(fx, tap(), SCENES[2] + 0.62, 0.4)
    place(fx, till(), SCENES[2] + 1.35, 0.5)
    place(fx, ding(hz(84), 0.6), SCENES[3] + 1.6, 0.25)  # UK dates: a reminder
    place(fx, ding(hz(88), 0.6), SCENES[3] + 1.75, 0.2)
    place(fx, pop(), SCENES[4] + 0.55, 0.3)  # statement imported
    place(fx, lock(), SCENES[5] + 0.3, 0.6)
    place(fx, logo_chime(), SCENES[6] + 0.1, 0.6)

    music_l = mus * duck
    # Gentle stereo: delay the music a few ms on one side, keep voice and taps centred.
    d = int(0.012 * SR)
    music_r = np.concatenate([np.zeros(d), music_l[:-d]])
    left = 0.42 * music_l + 0.9 * fx + 1.0 * vo
    right = 0.42 * music_r + 0.9 * fx + 1.0 * vo
    # Short fade at the very end (the last line finishes just before it).
    f = int(0.25 * SR)
    for ch in (left, right):
        ch[-f:] *= np.linspace(1, 0, f)
    peak = max(np.abs(left).max(), np.abs(right).max())
    left, right = left / peak * 0.89, right / peak * 0.89
    pcm = (np.stack([left, right], axis=1) * 32767).astype('<i2')
    out = DIR / f'soundtrack-{lang}.wav'
    with wave.open(str(out), 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f'Soundtrack: marketing/audio/{out.name}')


if __name__ == '__main__':
    lines = json.loads((DIR / 'vo-lines.json').read_text())
    for lang in ('en', 'pl'):
        build(lang, lines[lang])
