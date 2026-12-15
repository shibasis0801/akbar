"""Bake individual head shapes from the CC0 MPFB core target set.
The CSV is the UV match table for the cast.bin topology supplied with Konark.
Usage: python3 tools/portraits.py /path/to/cast-to-mpfb.csv
"""

import sys
import gzip
import io
import subprocess
import struct
from pathlib import Path
import numpy as np

root = Path("work/morph")
root.mkdir(exist_ok=True, parents=True)
cast, index = np.loadtxt(sys.argv[1], delimiter=",", dtype=int, skiprows=1).T
assert len(cast) == 4564
raw = Path("src/people/cast.bin").read_bytes()
n = struct.unpack("<I", raw[:4])[0]
face = np.frombuffer(raw, dtype="<i2", offset=8, count=n * 3).reshape(n, 3)[cast] / 16000
x, y, z = face.T
eye = np.exp(
    -(((abs(x) - 0.029) / 0.023) ** 4) - ((y - 1.601) / 0.016) ** 4 - ((z + 0.105) / 0.04) ** 4
)


def target(group, key):
    name = key + ".target.gz"
    p = root / name
    if not p.exists():
        url = (
            "https://raw.githubusercontent.com/makehumancommunity/mpfb2/0bf1118c5918b60c6f86c7ad7f05fa3cf1012613/src/mpfb/data/targets/"
            + group
            + "/"
            + name
        )
        subprocess.run(
            ["curl", "-fsSL", "--retry", "2", "--max-time", "32", url, "-o", str(p)], check=True
        )
    a = np.loadtxt(io.BytesIO(gzip.decompress(p.read_bytes())))
    offsets = np.zeros((20000, 3))
    offsets[a[:, 0].astype(int)] = a[:, 1:] * np.array([-0.10, 0.1, -0.10])
    return offsets[index]


def pair(prefix):
    g = prefix.split("-")[0]
    if g == "cheek":
        return (
            sum(target(g, d + prefix + "-incr") - target(g, d + prefix + "-decr") for d in ("l-", "r-"))
            * 0.5
        )
    return 0.5 * (target(g, prefix + "-incr") - target(g, prefix + "-decr"))


# Individual measurements in the local pose, anchored at the orbital rims.
basis = [
    pair(a)
    for a in [
        "chin-width",
        "chin-prominent",
        "cheek-bones",
        "cheek-volume",
        "nose-width2",
        "nose-scale-depth",
        "nose-hump",
        "mouth-scale-horiz",
        "mouth-lowerlip-volume",
        "mouth-upperlip-volume",
    ]
]
basis.extend([target("head", a) for a in ["head-square", "head-oval", "head-round"]])
styles = [
    [0.24, 0.2, 0.35, -0.13, 0.15, 0.09, 0.1, -0.12, -0.1, -0.12, 0.38, 0, 0],
    [0.54, 0.09, -0.12, 0.33, 0.45, 0.29, 0.16, 0.37, 0.25, 0.26, 0.53, 0, 0],
    [-0.27, -0.16, 0.35, 0.28, -0.26, -0.31, -0.21, 0.1, 0.36, 0.34, 0, 0.27, 0.36],
    [-0.27, 0.34, 0.33, -0.33, -0.18, 0.42, 0.5, -0.19, -0.11, -0.11, 0, 0.4, 0],
    [0.19, -0.05, 0.22, 0.39, 0.19, 0.1, -0.09, 0.22, 0.16, 0.15, 0, 0, 0.38],
    [0.48, -0.13, -0.24, 0.5, 0.43, 0.28, 0.11, 0.19, -0.09, -0.17, 0.36, 0, 0.38],
    [0.06, 0.22, 0.4, -0.52, -0.07, 0.18, 0.44, 0.35, -0.18, -0.19, 0, 0.18, 0],
    [0.35, 0.24, 0.17, 0.28, 0.17, 0.21, 0.18, 0.27, 0.04, 0.05, 0.33, 0, 0.14],
    [-0.02, 0.36, 0.35, -0.41, -0.28, 0.43, 0.44, 0.05, -0.33, -0.13, 0, 0.47, 0],
    [-0.44, -0.25, 0.18, 0.12, -0.1, -0.33, -0.15, -0.15, 0.31, 0.48, 0, 0.49, 0],
    [-0.43, 0.18, 0.3, -0.31, -0.25, 0.4, -0.06, -0.19, 0.09, 0.08, 0, 0.5, 0],
    [0.39, 0.23, 0.38, -0.26, 0.19, 0.22, 0.21, 0.22, 0.1, 0.09, 0.37, 0, 0],
]
with open("src/people/features.bin", "wb") as out:
    out.write(cast.astype("<u2").tobytes())
    for i, style in enumerate(styles):
        shift = np.einsum("i,ijk->jk", style, np.stack(basis))
        # Keep the eyeballs, teeth and hairline fitted. Ease to zero at the collar.
        mask = np.clip((y - 1.46) / 0.036, 0, 1) * np.clip((1.69 - y) / 0.046, 0, 1) * (1 - eye * 0.98)
        if i in [2, 9]:
            shift[:, 0] -= 0.115 * x * np.exp(-(((y - 1.502) / 0.047) ** 2))
            shift[:, 2] += 0.0021 * np.exp(-(((y - 1.545) / 0.06) ** 2))
        shift *= mask[:, None]
        print(i, np.round(shift.min(0) * 1000, 1), np.round(shift.max(0) * 1000, 1))
        out.write(np.rint(shift * 10000).clip(-124, 124).astype("i1").tobytes())
