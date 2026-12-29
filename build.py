#!/usr/bin/env python3
"""Packs lessons/*.txt into widget/widget.js. Needs only Python 3. Usage: python3 build.py"""
import bz2, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
ABC = "".join(chr(c) for c in range(33, 127) if chr(c) not in "\"\\`")  # 91 safe characters
MARKS = {"a": "āáǎà", "e": "ēéěè", "i": "īíǐì", "o": "ōóǒò", "u": "ūúǔù", "v": "ǖǘǚǜ"}
LIMIT = 65536  # the most that a widget's code can have, in bytes


def syllable(text, tone):
    if tone < 5:
        spot = next((text.index(v) for v in "ae" if v in text), None)
        if spot is None:
            spot = text.index("o") if "ou" in text else max(text.rfind(v) for v in "iouv")
        text = text[:spot] + MARKS[text[spot]][tone - 1] + text[spot + 1:]
    return text.replace("v", "ü")


def pinyin(word):
    out = ""
    for letters, tone in re.findall(r"([a-z]+)([1-5])", word):
        out += ("'" if out and letters[0] in "aeo" else "") + syllable(letters, int(tone))
    return out + ("r" if word.endswith("r") else "")


def lessons():
    lines = []
    for path in sorted((HERE / "lessons").glob("*.txt")):
        for number, line in enumerate(path.read_text("utf8").splitlines(), 1):
            if not line.strip():
                continue
            parts = line.split("|")
            if line.startswith("# "):
                parts = [("#" + parts[0].split()[1])] + parts[1:]
                lines.append("#" + "|".join(parts[1:]))
            elif len(parts) == 4:
                words = re.findall(r"\[.+?\]", parts[0])
                if not len(words) == len(parts[2].split(";")) == len(re.split(r";(?! )", parts[3])):
                    sys.exit(f"{path.name}:{number}: words, pinyin and meanings do not match")
                parts[2] = ";".join(pinyin(p) for p in parts[2].split(";"))
                lines.append("|".join(parts))
            elif len(parts) == 2:
                lines.append(line)
            else:
                sys.exit(f"{path.name}:{number}: a line has 2 or 4 fields")
    return "\n".join(lines)


def pack(data):
    bits = "".join(f"{b:08b}" for b in bz2.compress(data, 9))
    bits += "0" * (-len(bits) % 13)
    return "".join(ABC[n // 91] + ABC[n % 91] for n in (int(bits[i:i + 13], 2) for i in range(0, len(bits), 13)))


def main():
    text = lessons()
    source = (HERE / "src/widget.js").read_text("utf8")
    # Comments and indents stay in src/widget.js: the packed file has to be small
    lines = [re.sub(r"   // .*$", "", line).strip() for line in source.splitlines()]
    source = "// Mandarin Reader. Built by build.py from src/widget.js and lessons/\n" + "\n".join(line for line in lines if line and not line.startswith("//")) + "\n"
    code = source.replace("@@ABC@@", ABC).replace("@@PACK@@", pack(text.encode("utf8")))
    (HERE / "widget/widget.js").write_text(code, "utf8")
    size = len(code.encode("utf8"))
    print(f"widget/widget.js: {size} of {LIMIT} bytes, {text.count('#')} lessons")
    if size > LIMIT:
        sys.exit("Too large: shorten the lessons")


if __name__ == "__main__":
    main()
