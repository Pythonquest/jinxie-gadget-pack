"""Intro cutscene, step 1: lays the recorded lines out on a timeline and mixes the soundtrack.

    python intro/make/timeline.py <work folder>

Writes timeline.json (line times, words, mouth envelope; read by scene.js) and mix.wav to the work folder.
Needs numpy and ffmpeg on the PATH. The voices are recordings of each character's own ElevenLabs voice
(see lines.tsv); the sound effects are synthesised here.
"""
import json
import os
import subprocess
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
VO, OUT = os.path.join(HERE, 'audio'), sys.argv[1]
os.makedirs(OUT, exist_ok=True)
WORDS = json.load(open(f'{VO}/words.json', encoding='utf8'))
MUS_A, MUS_B = f'{VO}/music-prologue.mp3', f'{VO}/music-action.mp3'
SR = 48000
FPS = 30

# line (its recording is audio/<line>.mp3), who, gap before the voice starts (seconds after the previous line ends)
LINES = [
    ('world', 'bates', 1.7),
    ('case', 'jinxie', 0.6),
    ('alert', 'bates', 1.0),
    ('rollcall', 'jinxie', 0.35),
    ('jinxie', 'jinxie', 1.0),
    ('hexie', 'hexie', 1.0),
    ('neuro', 'neuro', 1.0),
    ('bates', 'bates', 1.0),
    ('gideon', 'gideon', 1.0),
    ('shack', 'jinxie', 0.7),
    ('f_jinxie', 'jinxie', 1.5),
    ('f_bates', 'bates', 0.7),
    ('f_hexie', 'hexie', 0.7),
    ('f_gideon', 'gideon', 0.7),
    ('f_neuro', 'neuro', 0.7),
    ('start', 'jinxie', 0.7),
]
GROUP = ['hexie', 'gideon', 'neuro', 'bates']   # they join Jinxie's motto at the end
END_HOLD = 1.7


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def level(a, target):
    """Bring speech to the same loudness, judged on the parts where someone is talking."""
    m = a.mean(1)
    n = SR // 20
    r = np.sqrt((m[:len(m) // n * n].reshape(-1, n) ** 2).mean(1))
    loud = r[r > r.max() * 0.15]
    return a * (target / np.sqrt((loud ** 2).mean()))


def envelope(a):
    m = np.abs(a.mean(1))
    n = SR // FPS
    r = np.sqrt((m[:len(m) // n * n].reshape(-1, n) ** 2).mean(1))
    return [round(float(v), 3) for v in np.clip(r / (np.percentile(r, 95) + 1e-9), 0, 1)]


# ---------- the timeline ----------
lines, clips, t = [], [], 0.0
for name, who, gap in LINES:
    a = level(decode(f'{VO}/{name}.mp3'), 0.15)
    t += gap
    lines.append({'id': name, 'who': who, 'start': round(t, 3), 'end': round(t + len(a) / SR, 3), 'env': envelope(a),
                  'words': WORDS[name]})
    clips.append((t, a))
    t += len(a) / SR
t += 0.9
fin = {'id': 'fin', 'who': 'all', 'start': round(t, 3), 'envs': {}, 'words': [
    ['The', .05], ['Gadget', .25], ['Pack', .6], ['has', .95], ['got', 1.25], ['your', 1.5], ['back!', 1.8]]}
jin = level(decode(os.path.join(HERE, '..', '..', 'voice', 'splash_jinxie.mp3')), 0.15)
clips.append((t, jin))
fin['envs']['jinxie'] = envelope(jin)
for who in GROUP:
    a = level(decode(f'{VO}/fin_{who}.mp3'), 0.085)
    clips.append((t, a))
    fin['envs'][who] = envelope(a)
fin['end'] = round(t + len(jin) / SR, 3)
lines.append(fin)
total = round((fin['end'] + END_HOLD) * FPS) / FPS
by = {l['id']: l for l in lines}

# ---------- sound effects (8-bit style, made from scratch) ----------
def tt(d):
    return np.arange(int(d * SR)) / SR


def sq(freq, d, duty=0.5, dec=6.0):
    x = tt(d)
    f = np.broadcast_to(freq, x.shape)
    ph = np.cumsum(f) / SR
    return np.where(ph % 1 < duty, 1.0, -1.0) * np.exp(-x * dec)


def beam():      # someone beams in: a falling chirp, then a landing sparkle
    x = tt(0.42)
    a = sq(2600 * np.exp(-x * 5) + 180, 0.42, 0.25, 2.0)
    b = np.concatenate([sq(f, 0.045, 0.25, 8) for f in (660, 990, 1320, 1980)])
    return np.concatenate([a, b])


def alarm():
    return np.concatenate([sq(f, 0.16, 0.5, 0.6) for f in (880, 587) * 3])


def select():
    return np.concatenate([sq(988, 0.06, 0.25, 4), sq(1319, 0.16, 0.25, 10)])


def slam():
    x = tt(0.5)
    rng = np.random.default_rng(3)
    return (rng.uniform(-1, 1, len(x)) * np.exp(-x * 12) + np.sin(2 * np.pi * np.cumsum(140 * np.exp(-x * 9) + 38) / SR) * np.exp(-x * 7))


def whoosh():
    x = tt(0.55)
    n = np.random.default_rng(5).uniform(-1, 1, len(x))
    k = np.ones(24) / 24
    return np.convolve(n, k, 'same') * np.sin(np.pi * x / 0.55) ** 2 * 3


def blip(f=1760):
    return sq(f, 0.03, 0.25, 20)


sfx = []
add = lambda at, a, g: sfx.append((at, a, g))
city = by['world']['start'] + 4.0
add(city - 0.25, whoosh(), 0.10)
al = by['alert']['start']
add(al - 0.95, alarm(), 0.055)
for who in ('jinxie', 'hexie', 'neuro', 'bates', 'gideon'):
    add(by[who]['start'] - 0.92, beam(), 0.075)
    add(by[who]['start'] - 0.45, slam(), 0.13)
add(by['shack']['start'] - 0.55, whoosh(), 0.10)
add(by['shack']['start'] + 2.35, whoosh(), 0.10)
for who in ('jinxie', 'bates', 'hexie', 'gideon', 'neuro'):
    add(by['f_' + who]['start'] - 0.5, select(), 0.07)
add(by['f_hexie']['start'] + 1.35, slam(), 0.22)
for k in range(6):
    add(by['f_bates']['start'] + 0.35 + k * 0.6, blip(1320 + 110 * k), 0.05)
add(by['start']['start'] + 0.75, blip(), 0.09)
add(fin['start'] - 0.5, beam(), 0.08)
add(fin['start'] + 1.8, slam(), 0.30)

# ---------- mix ----------
N = int(total * SR)
voice = np.zeros((N, 2))
fx = np.zeros((N, 2))


def put(bus, at, a, g=1.0):
    if a.ndim == 1:
        a = np.stack([a, a], 1)
    i = max(0, int(at * SR))
    a = a[:N - i]
    bus[i:i + len(a)] += a * g


for at, a in clips:
    put(voice, at, a)
for at, a, g in sfx:
    put(fx, at, a, g)

music = np.zeros((N, 2))
drop = by['rollcall']['start'] - 0.2        # the action theme kicks in on "Gadget Pack!"
A, B = decode(MUS_A), decode(MUS_B)


def edges(a):
    m = np.abs(a).max(1)
    on = np.nonzero(m > 0.02)[0]
    return on[0], on[-1]


a0, _ = edges(A)
A = A[a0:]
la = int(drop * SR)
A = A[:la] if len(A) >= la else np.pad(A, ((0, la - len(A)), (0, 0)))
A[-int(0.12 * SR):] *= np.linspace(1, 0, int(0.12 * SR))[:, None]
A *= np.minimum(1, np.arange(len(A)) / (0.4 * SR))[:, None]
put(music, 0, A, 0.13 / np.sqrt((A ** 2).mean()))
b0, b1 = edges(B)
B = B[b0:b1]
gB = 0.15 / np.sqrt((B ** 2).mean())
put(music, drop, B, gB)
music[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))[:, None]

# duck the music under the voices
n = SR // 100
lev = np.sqrt((voice[:N // n * n].reshape(-1, n, 2) ** 2).mean((1, 2)))
g, duck = 1.0, []
for v in lev:
    want = 0.42 if v > 0.012 else 1.0
    g += (want - g) * (0.25 if want < g else 0.035)
    duck.append(g)
music *= np.interp(np.arange(N), np.arange(len(duck)) * n, duck)[:, None]

mix = voice + fx + music
mix = np.tanh(mix * 1.15) / np.tanh(1.15)
mix *= 0.75 / np.abs(mix).max()
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', f'{OUT}/mix.wav'],
               input=mix.astype(np.float32).tobytes(), check=True)
json.dump({'fps': FPS, 'total': total, 'lines': lines}, open(f'{OUT}/timeline.json', 'w'))
print('total', total)
for l in lines:
    print(l['id'], l['start'], l['end'])
