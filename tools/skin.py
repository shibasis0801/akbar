from pathlib import Path
import subprocess
import io
import struct
import zlib
import zipfile
from PIL import Image

for pack, match in [
    ("skins01", "cutoff3d_indian_female_enhanced"),
    ("skins02", "mindfront_skin_male_african_middleage"),
]:

    def read(span):
        return subprocess.check_output(
            [
                "curl",
                "--retry",
                "1",
                "-fsSL",
                "--max-time",
                "45",
                "--range",
                span,
                "https://files.makehumancommunity.org/asset_packs/" + pack + "/" + pack + "_cc0.zip",
            ]
        )

    try:
        tail = read("-282000")
        ix = zipfile.ZipFile(io.BytesIO(tail))
        for e in ix.infolist():
            if match not in e.filename.lower():
                continue
            print(e.filename, e.compress_size, flush=True)
            if e.compress_size < 100000 or not e.filename.lower().endswith((".png", ".jpg")):
                continue
            offset = e.header_offset - ix.infolist()[0].header_offset
            buf = read("%s-%s" % (offset, offset + e.compress_size + 1024))
            assert buf[:4] == b"PK\x03\x04"
            start = 30 + sum(struct.unpack_from("<HH", buf, 26))
            data = zlib.decompress(buf[start : start + e.compress_size], -15)
            assert zlib.crc32(data) == e.CRC
            im = Image.open(io.BytesIO(data))
            w, h = im.size
            print(w, h, flush=True)
            im.crop((int(w * 0.70), int(h * 0.33), int(w * 0.98), int(h * 0.69))).convert("RGB").save(
                "work/" + match + "-" + Path(e.filename).name.split(".")[0] + ".jpg", quality=98
            )
    except Exception as e:
        print("error", e)
for file, name in [
    ("cutoff3d_indian_female_enhanced-indian_skin3e", "face-paint"),
    ("mindfront_skin_male_african_middleage-skin_male_african_middleage_NRM", "face-detail"),
]:
    Image.open("work/" + file + ".jpg").save("public/media/" + name + ".webp", quality=95)
