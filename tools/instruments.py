"""Get independent CC0 notes, never a recording of an existing song."""

from pathlib import Path
import subprocess
import urllib.parse
import numpy as np

root = Path("work/players")
root.mkdir(parents=True, exist_ok=True)
library = (
    "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/440300901dfe9275fd84e0b7763af1f8443ae62e/"
)
samples = [
    ("flute", "Woodwinds/Flute/susNV/LDFlute_susNV_{}_v1_1.wav", "C3 E3 A3 C4 E4 A4"),
    ("reed", "Woodwinds/Flute/susvib/LDFlute_susvib_{}_v1_1.wav", "C3 E3 A3 C4 E4"),
    ("viola", "Strings/Viola Section/susvib/ViolaEns_susvib_{}_v1_1.wav", "C2 G2 B2 D3 F3 A3 C4"),
    ("bow", "Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_{}_p.wav", "G3 A3 C4 E4 G4 A4 C5 E5"),
    ("pluck", "Strings/Harp/KSHarp_{}_mf.wav", "A2 C3 E3 G3 B3 D4 F4 A4 C5 E5 G5"),
    ("bass", "Strings/Cello Section/susvib/susvib_{}_v1_1.wav", "C1 G1 D2 A2 C3"),
]


def pcm(p):
    return np.frombuffer(
        subprocess.check_output(
            [
                "ffmpeg",
                "-v",
                "error",
                "-threads",
                "1",
                "-i",
                str(p),
                "-ac",
                "1",
                "-ar",
                "44100",
                "-f",
                "f32le",
                "-",
            ]
        ),
        dtype="<f4",
    ).astype(float)


if __name__ == "__main__":
    for inst, path, keys in samples:
        for key in keys.split():
            p = root / (inst + "_" + key + ".wav")
            if not p.exists():
                u = library + urllib.parse.quote(path.format(key))
                if subprocess.run(
                    ["curl", "--retry", "2", "--max-time", "28", "-fsSL", u, "-o", str(p)]
                ).returncode:
                    continue
            d = pcm(p)
            i = np.argmax(abs(d) > np.max(abs(d)) * 0.05)
            a = d[i : i + 44100]
            f = abs(np.fft.rfft(a * np.hanning(len(a)), 88200))
            print(p.stem, round(len(d) / 44100, 2), round(i / 44100, 3), np.argmax(f) / 2, flush=True)
