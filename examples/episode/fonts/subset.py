# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools[woff]==4.61.1", "brotli==1.2.0"]
# ///
"""Build WOFF2 files with the Traditional Chinese and Japanese story strings."""
import hashlib
import json
from pathlib import Path
import shutil
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ("https://raw.githubusercontent.com/notofonts/noto-cjk/"
          "523d033d6cb47f4a80c58a35753646f5c3608a78/Sans/Variable/TTF/Subset/")
FONTS = {
    "zh-Hant": ("NotoSansTC-VF.ttf", "ac091cc8cd19e848202afc8fe6d3809b4526c8fdbdb4be82da20c4f785949591"),
    "ja": ("NotoSansJP-VF.ttf", "f4b373b226668ee33a6e54b02823dcd2d1209f17159f777421ae8c2275160369"),
}


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for child in value.values():
            yield from strings(child)
    elif isinstance(value, list):
        for child in value:
            yield from strings(child)


def source_font(cache, filename, checksum):
    path = cache / filename
    data = path.read_bytes() if path.exists() else b""
    if hashlib.sha256(data).hexdigest() != checksum:
        with urllib.request.urlopen(SOURCE + filename, timeout=45) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != checksum:
            raise ValueError(f"Invalid source font checksum: {filename}")
        path.write_bytes(data)
    return path


def main():
    messages = json.loads((ROOT / "src/strings.json").read_text(encoding="utf-8"))
    cache = ROOT / ".scratch/fonts"
    output = ROOT / "public/fonts"
    cache.mkdir(parents=True, exist_ok=True)
    output.mkdir(parents=True, exist_ok=True)
    for language, (name, checksum) in FONTS.items():
        # Latin letters, digits and spacing are supplied by the UI's Latin face.
        glyphs = {ord(char) for text in strings(messages[language]) for char in text if ord(char) > 127}
        font = TTFont(source_font(cache, name, checksum), recalcTimestamp=False)
        missing = glyphs - font.getBestCmap().keys()
        if missing:
            raise ValueError(f"Uncovered {language} glyphs: {sorted(map(chr, missing))}")
        options = subset.Options()
        options.name_IDs = [0, 1, 2, 4, 5, 6, 13, 14, 16, 17]
        cutter = subset.Subsetter(options)
        cutter.populate(unicodes=glyphs)
        cutter.subset(font)
        instantiateVariableFont(font, {"wght": 500}, inplace=True)
        # The license reserves "Source". Give the modified fonts their own names.
        family = f"Last Lantern {language}"
        for record in font["name"].names:
            replacements = {1: family, 2: "Regular", 4: family, 6: family.replace(" ", ""), 16: family, 17: "Regular"}
            if record.nameID in replacements:
                record.string = replacements[record.nameID].encode(record.getEncoding())
        font.flavor = "woff2"
        font.save(output / f"{language}.woff2")
        print(f"{language}: {len(glyphs)} glyphs, {(output / f'{language}.woff2').stat().st_size} bytes")
    shutil.copyfile(ROOT / "fonts/OFL.txt", output / "OFL.txt")


if __name__ == "__main__":
    main()
