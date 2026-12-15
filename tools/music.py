"""The First Rain at Sikri. Original score. Run instruments.py first for CC0 notes."""

from instruments import root, pcm
import numpy as np
import subprocess
from math import pi

rng = np.random.default_rng(1582)
sr = 44100
# Six eighths per bar. Exact sample boundaries make the score circular.
step = sr * 3 // 8
bars = 48
length = step * 6 * bars
strings = np.zeros((length, 2), np.float32)
song = np.zeros((length, 1), np.float32)
pulse = np.zeros_like(song)
bank = {}
for path in sorted(root.glob("*.wav")):
    inst, name = path.stem.split("_")
    key = (int(name[1]) + 1 + (inst not in ("pluck", "bow"))) * 12 + "C D EF G A B".index(name[0])
    clip = pcm(path)
    clip = clip[max(0, np.argmax(abs(clip) > abs(clip).max() * 0.045) - 550) : sr * 7]
    # Equalise sustained samples separately from harp transients.
    power = np.mean(clip[:sr] ** 2) ** 0.5
    clip = clip / max(power, 0.00001)
    bank.setdefault(inst, {})[key] = clip.astype(np.float32)


def mix(track, at, sig, pan=0):
    pos = round(step * at) % length
    z = sig[:, None] * (
        [np.sqrt(0.5 - 0.5 * pan), np.sqrt(0.5 + 0.5 * pan)] if track.shape[1] > 1 else [1]
    )
    l = min(len(sig), length - pos)
    track[pos : pos + l] += z[:l]
    if l < len(sig):
        track[: len(sig) - l] += z[l:]


def play(dest, inst, key, at, duration, vel, pan=0, bend=0, drift=0):
    pool = bank[inst]
    base = min(pool, key=lambda a: abs(key - a))
    sample = pool[base]
    time = np.arange(round(duration * step)) / sr
    total = time[-1]
    harp = inst == "pluck"
    lead = inst in ("reed", "bow", "flute")
    attack = 0.003 if harp else min(0.071 if lead else 0.34, total * 0.29)
    release = min(0.48 if harp else 0.155 if lead else 0.48, total * 0.39)
    env = np.minimum(1, time / attack) * np.minimum(1, (total - time) / release)
    if not harp:
        env *= 0.79 + 0.21 * np.sin(pi * time / total)
    if inst in ("reed", "flute"):
        env *= 1 - 0.155 * (time / total) ** 4
    cents = rng.normal(0, 2.1) + drift
    if lead:
        cents += bend * 100 * np.maximum(0, 1 - time / min(0.192, total * 0.42)) ** 1.68
        cents += (
            np.sin(time * (30 + rng.random() * 3) + rng.random() * 6)
            * np.minimum(1, time * 3.4)
            * (9 if inst == "flute" else 4)
        )
        cents -= 9 * (time / total) ** 6
    index = (
        np.cumsum(2 ** ((key - base + cents * 0.01) / 12))
        if lead
        else np.arange(len(time)) * 2 ** ((key - base + cents * 0.01) / 12)
    )
    y = np.interp(index, np.arange(len(sample)), sample, right=0)
    mix(dest, at + rng.normal(0, 0.019), y * env * vel * rng.uniform(0.92, 1.04), pan)


def drum(at, bass, g, openhand=False):
    t = np.arange(sr // 2) / sr
    slap = rng.normal(0, 1, len(t))
    if bass:
        freq = 92 + 87 * np.exp(-t * 61) + (23 if openhand else -8) * (1 - np.exp(-t * 15))
        phase = 2 * pi * np.cumsum(freq) / sr
        y = (
            np.sin(phase)
            + 0.24 * np.sin(phase * 2.07) * np.exp(-t * 17)
            + 0.12 * np.sin(phase * 3.85) * np.exp(-t * 24)
        ) * np.exp(-t * 10.6)
        y += 0.09 * slap * np.exp(-t * 245)
    else:
        phase = t * 2 * pi * (293.66 if openhand else 220.1) * (1 + 0.063 * np.exp(-t * 140))
        y = sum(
            gain * np.sin(phase * ratio) * np.exp(-t * rate)
            for gain, ratio, rate in [
                (1, 1, 14),
                (0.51, 2.004, 19),
                (0.28, 3.02, 24),
                (0.21, 4.12, 32),
                (0.11, 5.63, 64),
            ]
        )
        y *= np.exp(-t * (0 if openhand else 38))
        y += 0.165 * slap * np.exp(-t * 126)
    mix(
        pulse,
        at + rng.normal(0, 0.012),
        g * y * np.minimum(1, t / 0.0014) * np.minimum(1, (0.5 - t) / 0.03),
    )


# D, B minor, G, A with added 2nds and open 5ths throughout.
harmony = {
    "D": (38, 50, 57, 62, 66, 69, 76),
    "Bm": (35, 47, 54, 62, 66, 71, 74),
    "G": (43, 50, 55, 62, 67, 71, 74),
    "A": (45, 52, 57, 61, 64, 69, 76),
    "E": (40, 52, 55, 59, 64, 67, 74),
    "F": (42, 49, 54, 61, 66, 69, 76),
    "Ds": (38, 50, 57, 62, 64, 69, 74),
    "Gd": (38, 50, 55, 62, 67, 71, 76),
}
plan = "D Ds Gd D D Bm G A D F G D E Bm A D G F E A Bm G Ds A G D E Bm G F E A D Bm G A D F G D E Bm G A Gd D Ds D".split()
assert len(plan) == bars
for i, ch in enumerate(plan):
    a = i * 6
    b, l, m, h, f, r, k = harmony[ch]
    thick = 1 if 7 <= i < 44 else 0.72
    play(strings, "bass", b, a - 0.12, 6.81, 0.38 * thick, 0.15)
    play(strings, "viola", m, a - 0.19, 6.87, 0.245 * thick, -0.48)
    if i > 1:
        play(strings, "viola", h, a + 0.07, 6.48, 0.21 * thick, 0.4)
    if 15 < i < 42:
        play(strings, "bow", f, a + 0.74, 5.43, 0.134, 0.65, -0.32)
    # Plucked response on the offbeat. Release the last note over the bar line.
    for j, (offset, pitch) in enumerate(
        [(0, l), (0.92, h), (1.96, r if i % 2 == 0 else f), (3, m), (4.43, f), (5.06, h)]
    ):
        if (i % 4 == 3 and j in [2, 4]) or (i < 2 and j == 4):
            continue
        play(
            strings,
            "pluck",
            pitch,
            a + offset,
            4.3 if j < 3 else 3.2,
            [0.45, 0.19, 0.17, 0.29, 0.21, 0.17][j],
            -0.38 if j % 2 else 0.33,
        )
    if i % 4 in [0, 2]:
        for x, pitch in enumerate([45, 50, 57, 62]):
            play(strings, "pluck", pitch, a + 0.078 * x, 6, 0.103, 0.73, drift=5)
    if i % 4 == 3:
        for offset, key in enumerate([k, r, f, h]):
            play(strings, "pluck", key, a + 3.97 + 0.46 * offset, 3.7, 0.19 + 0.017 * offset, -0.58)
    if 3 < i < 46:
        dynamic = 0.7 if i < 8 or i > 42 else 1
        drum(a, True, 1.23 * dynamic, i % 2 == 0)
        drum(a + 1.04, False, 0.38 * dynamic)
        drum(a + 2.01, False, 0.285 * dynamic, True)
        drum(a + 3.02, False, 0.58 * dynamic, True)
        if i % 2:
            drum(a + 3.07, True, 0.84 * dynamic, True)
        drum(a + 4.5, True, 0.55 * dynamic)
        drum(a + 5.06, False, 0.26 * dynamic, i % 2 == 1)
        if i % 4 == 3:
            for u in [4.03, 4.32, 5.52]:
                drum(a + u, False, 0.3 * dynamic)
        for j in range(6):
            t = np.arange(5400) / sr
            noise = np.diff(rng.normal(0, 1, len(t) + 1))
            mix(
                pulse,
                a + j + 0.022,
                noise
                * np.exp(-t * 38)
                * np.minimum(t * 187, 1)
                * (0.053 if j in (0, 3) else 0.022)
                * dynamic,
            )
# Eight 2-bar phrases. Start time, pitch, duration, curved approach in semitones.
theme = [
    [
        (0.48, 66, 2.33, -2),
        (2.58, 69, 1.1, -0.36),
        (3.48, 71, 1.76, -1.82),
        (5.16, 69, 0.89, 0.9),
        (6.04, 66, 3.16, 1.3),
        (9.03, 64, 0.91, 1),
        (10.01, 62, 1.47, 0.55),
    ],
    [
        (0, 62, 1.6, -0.32),
        (1.48, 67, 2.75, -2),
        (4.09, 66, 0.52, 0.78),
        (4.57, 64, 1.17, 1.62),
        (5.64, 62, 0.67, 1.22),
        (6.11, 64, 2.42, -1.34),
        (8.33, 61, 1.55, 0.58),
        (9.87, 57, 1.27, 0.65),
    ],
    [
        (0.28, 62, 1.14, -1),
        (1.37, 64, 0.71, -1.48),
        (2.04, 66, 2.66, -1.72),
        (4.69, 69, 1.51, -0.45),
        (6.14, 73, 2.88, -2.28),
        (8.92, 71, 0.62, 1.25),
        (9.45, 69, 1.56, 1.18),
    ],
    [
        (0, 71, 1.52, -2),
        (1.37, 74, 2.69, -1.88),
        (3.91, 71, 1.32, 1),
        (5.1, 69, 2.71, 1.27),
        (7.66, 66, 0.95, 0.46),
        (8.5, 64, 0.71, 1.5),
        (9.05, 62, 2.74, 0.61),
    ],
    [
        (0.34, 59, 1.74, -0.42),
        (2, 62, 1.02, -0.5),
        (2.97, 64, 2.31, -1.62),
        (5.34, 66, 0.92, -1),
        (6.18, 69, 1.25, -1.34),
        (7.32, 66, 1.13, 0.91),
        (8.39, 62, 2.01, 2.18),
    ],
    [
        (0.08, 64, 2.53, -1.49),
        (2.48, 61, 0.77, 1.25),
        (3.12, 62, 1.13, -0.92),
        (4.21, 64, 1.72, -1.72),
        (5.85, 66, 3.17, -1.85),
        (8.96, 64, 1.21, 1.39),
        (10.1, 62, 1.67, 1.8),
    ],
    [
        (0.38, 67, 3.25, -1.74),
        (3.45, 71, 1.45, -0.44),
        (4.77, 74, 1.42, -1.6),
        (6.09, 73, 1.96, 0.88),
        (7.9, 69, 1.24, 0.52),
        (9, 66, 1.79, 1.8),
    ],
    [
        (0, 67, 1.11, -0.59),
        (1, 71, 2.19, -0.94),
        (3, 76, 2.86, -2),
        (5.78, 74, 0.51, 1.33),
        (6.18, 73, 1.44, 0.92),
        (7.52, 71, 0.78, 1.46),
        (8.21, 69, 2.75, 1.76),
    ],
]


def phrase(at, seq, inst, level, octave=0):
    for t, p, d, bend in seq:
        play(song, inst, p + octave, at * 6 + t, d, level * min(1, 0.71 + 0.18 * d), 0, bend)


# A pickup over the lake, flute answered by bowed strings, and an open coda.
phrase(
    0,
    [(1.42, 57, 2.34, -1), (3.53, 62, 2.26, -1.02), (5.71, 66, 3.18, -1.8), (8.66, 64, 1.82, 1.03)],
    "flute",
    0.53,
)
phrase(2, theme[3], "reed", 0.56)
for i in range(8):
    phrase(4 + i * 2, theme[i], "flute" if i in (0, 1, 4, 6) else "reed", 0.65)
for i, seq in enumerate([0, 2, 4, 6, 3, 1]):
    phrase(20 + i * 2, theme[seq], "bow", 0.53, -12 if i in (1, 3) else 0)
for i, seq in enumerate([0, 1, 2, 3, 4, 1]):
    phrase(32 + i * 2, theme[seq], "reed" if i % 2 else "flute", 0.67)
    for t, p, d, bend in theme[seq]:
        if d > 1:
            play(strings, "bow", p - 12, (32 + i * 2) * 6 + t + 0.033, d, 0.19, -0.28, bend * 0.75)
phrase(44, theme[3], "flute", 0.56)
phrase(46, [(0, 64, 2.22, -1.3), (2, 66, 1.13, -1.28), (3, 62, 5.74, 1.86)], "reed", 0.46)


# Circulating room tails have no silence or hard edit across the loop.
def room(track, wet):
    for i in range(track.shape[1]):
        signal = track[:, i]
        tail = np.zeros(length, np.float32)
        for dt in [0.039, 0.053, 0.071, 0.093, 0.119, 0.167, 0.229, 0.331, 0.462, 0.66, 0.814, 1.01]:
            tail += np.roll(signal, int(sr * (dt + rng.uniform(-0.005, 0.005)))) * np.exp(-2.6 * dt)
        for d, level in [
            (0.056, 0.45),
            (0.076, 0.38),
            (0.088, 0.56),
            (0.121, 0.54),
            (0.177, 0.37),
            (0.237, 0.38),
            (0.313, 0.25),
        ]:
            tail += np.roll(tail, int(sr * (d + rng.uniform(-0.001, 0.001)))) * level
        signal += tail * (wet * np.std(signal) / max(np.std(tail), 0.00001))


room(strings, 0.35)
room(song, 0.42)
room(pulse, 0.25)
# A little extra stereo depth follows the soloist.
for i in range(2):
    for j, lag in enumerate([0.113, 0.242, 0.369, 0.553, 0.84]):
        strings[:, i] += np.roll(song[:, 0], int((lag + 0.028 * i) * sr)) * (0.122 * 0.66**j)


def encode(path, values, rate):
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(sr),
            "-ac",
            str(values.shape[1]),
            "-i",
            "pipe:0",
            "-codec:a",
            "libmp3lame",
            "-b:a",
            rate,
            "-metadata",
            "title=The First Rain at Sikri",
            str(path),
        ],
        input=values.astype("<f4", copy=False).tobytes(),
        check=True,
    )
    print(path, values.shape, np.max(abs(values)), np.std(values), flush=True)


strings *= 0.142
song *= 0.118
pulse *= 0.147
for name, track in [("garden", strings), ("breeze", song), ("hands", pulse)]:
    np.tanh(track, out=track)
    encode("public/audio/" + name + ".mp3", track, "160k" if track.shape[1] > 1 else "96k")
mixdown = np.tanh((strings + song + pulse) * 1.37) * 0.96
mixdown[:22050] *= np.linspace(0, 1, 22050)[:, None]
mixdown[-sr * 2 :] *= np.linspace(1, 0, sr * 2)[:, None]
encode("work/First-Rain.mp3", mixdown, "224k")
