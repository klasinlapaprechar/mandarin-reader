#!/usr/bin/env python3
"""Packs lesson files into a widget. Needs only Python 3.

python3 build.py                 lessons/ -> widget/, and the web demo in docs/
python3 build.py my-book my-out  your own lesson files -> my-out/ (more than one widget if they don't fit in one)
"""
import bz2, json, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
ABC = "".join(chr(c) for c in range(33, 127) if chr(c) not in "\"\\`")  # 91 safe characters
MARKS = {"a": "āáǎà", "e": "ēéěè", "i": "īíǐì", "o": "ōóǒò", "u": "ūúǔù", "v": "ǖǘǚǜ"}
LIMIT = 65536  # the most that a widget's code can have, in bytes
WIDE = 17      # the most characters that fit on 1 line of the medium widget


def syllable(text, tone):
    if tone < 5:
        low = text.lower()
        spot = next((low.index(v) for v in "ae" if v in low), None)
        if spot is None:
            spot = low.index("o") if "ou" in low else max(low.rfind(v) for v in "iouv")
        mark = MARKS[low[spot]][tone - 1]
        text = text[:spot] + (mark.upper() if text[spot].isupper() else mark) + text[spot + 1:]
    return text.replace("v", "ü")


def pinyin(word):
    """bei3jing1 -> běijīng. Capitals and spaces stay, a last r is 儿."""
    out = ""
    for gap, letters, tone in re.findall(r"(\s*)([A-Za-z]+)([1-5])", word):
        apostrophe = "'" if out and not gap and letters[0] in "aeo" else ""
        out += (" " if gap else "") + apostrophe + syllable(letters, int(tone))
    return out + ("r" if word.endswith("r") else "")


def lessons(folder):
    """Every lesson as (number, packed text)"""
    found = []
    for path in sorted(folder.glob("*.txt")):
        for number, line in enumerate(path.read_text("utf8").splitlines(), 1):
            if not line.strip():
                continue
            here, parts = f"{path.name}:{number}", line.split("|")
            if line.startswith("# "):
                if len(parts) != 4:
                    sys.exit(f"{here}: a lesson starts with # number|title|English title|pages")
                found.append((int(parts[0][2:]), ["|".join([parts[1], parts[2], parts[3].replace("-", "–")])]))
            elif not found:
                sys.exit(f"{here}: a file starts with a # line")
            elif len(parts) == 4:
                found[-1][1].append(reading(parts, here))
            elif len(parts) == 2:
                found[-1][1].append(">" + line)
            else:
                sys.exit(f"{here}: a line has 2 or 4 fields")
    if [n for n, _ in found] != list(range(1, len(found) + 1)):
        sys.exit("The lessons have to be numbered 1, 2, 3 and so on, in the order of the files")
    for n, rows in found:
        new = [row[0] == ">" for row in rows[1:]]
        if new.count(False) < 3 or not any(new) or not any("\t" in row and row.split("\t")[1][0] != "=" for row in rows[1:]):
            sys.exit(f"Lesson {n} needs at least 3 reading lines, 1 new word and 1 sentence of 2 fields")
        known = {w.split("|")[0] for row in rows[1:] if row[0] != ">" for w in row.split("\t")[1:] if w[0] != "="}
        for row in rows[1:]:
            if row[0] == ">" and (re.findall(r"\[(.+?)\]", row) or [""])[0] not in known:
                sys.exit(f"Lesson {n}: this sentence needs 1 word of the lesson in brackets: {row[1:]}")
    return [(n, "\n".join(rows)) for n, rows in found]


def reading(parts, here):
    marked, english, sounds, meanings = parts
    words = re.findall(r"\[(.+?)\]", marked)
    sounds, meanings = [p for p in sounds.split(";") if p], [m for m in re.split(r";(?! )", meanings) if m]
    if not len(words) == len(sounds) == len(meanings):
        sys.exit(f"{here}: words, pinyin and meanings do not match")
    text = re.sub(r"[\[\]]", "", marked)
    if len(text) > WIDE:
        print(f"note: {here} has {len(text)} characters, more than {WIDE}: split it, or it wraps in the medium size")
    if len(words) > 3:
        sys.exit(f"{here}: at most 3 new words fit under a line")
    cells, at = [text], 0
    for word, sound, meaning in zip(words, sounds, meanings):
        at = text.index(word, at)
        cells.append("|".join([word, pinyin(sound), meaning] + ([str(at)] if text.index(word) != at else [])))
        at += len(word)
    return "\t".join(cells + (["=" + english] if english else []))


def pack(data):
    bits = "".join(f"{b:08b}" for b in bz2.compress(data, 9))
    bits += "0" * (-len(bits) % 13)
    return "".join(ABC[n // 91] + ABC[n % 91] for n in (int(bits[i:i + 13], 2) for i in range(0, len(bits), 13)))


def squeeze(text):
    """Takes out the spaces that JavaScript does not need, outside of strings and patterns"""
    keep = re.compile(r'"(?:[^"\\\n]|\\.)*"|`[^`]*`|(?<=[(,=:!&|?;{}\[] )/(?:[^/\\\n\[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+/|(?<=[(!])/(?:[^/\\\n\[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+/|^//.*$', re.M)
    out, last = "", 0
    for m in list(keep.finditer(text)) + [None]:
        part = text[last:m.start() if m else len(text)]
        out += re.sub(r" ?([{}()\[\],;:=?<>&|*]) ?", r"\1", part) + (m.group() if m else "")
        last = m.end() if m else last
    return out


def code(part, total):
    # Comments and indents stay in src/widget.js: the packed file has to be small
    lines = [re.sub(r"   // .*$", "", line).strip() for line in (HERE / "src/widget.js").read_text("utf8").splitlines()]
    text = "// Mandarin Reader. Built by build.py from src/widget.js and the lesson files\n"
    text += "\n".join(line for line in lines if line and not line.startswith("//")) + "\n"
    text = squeeze(text)
    text = text.replace("@@BASE@@", str(part[0][0] - 1)).replace("@@ALL@@", str(total)).replace("@@ABC@@", ABC)
    return text.replace("@@PACK@@", pack("\n#".join(rows for _, rows in part).encode("utf8")))


def main():
    folder = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "lessons"
    target = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / "widget" if len(sys.argv) < 2 else folder / "widget"
    book = lessons(folder)
    if not book:
        sys.exit(f"No lesson files (*.txt) in {folder}")
    for count in range(1, len(book) + 1):
        cuts = [round(len(book) * k / count) for k in range(count + 1)]
        parts = [book[a:b] for a, b in zip(cuts, cuts[1:])]
        built = [code(part, len(book)) for part in parts]
        if all(len(c.encode("utf8")) <= LIMIT for c in built):
            break
    else:
        sys.exit("One lesson alone is too large")
    info = json.loads((HERE / "widget/widget.json").read_text("utf8"))
    for part, text in zip(parts, built):
        out = target if count == 1 else target / f"{part[0][0]}-{part[-1][0]}"
        out.mkdir(parents=True, exist_ok=True)
        (out / "widget.js").write_text(text, "utf8")
        name = "Mandarin Reader" + ("" if count == 1 else f" {part[0][0]}–{part[-1][0]}")
        if out != HERE / "widget":
            (out / "widget.json").write_text(json.dumps({**info, "name": name}, ensure_ascii=False, indent=1) + "\n", "utf8")
        print(f"{out / 'widget.js'}: {len(text.encode('utf8'))} of {LIMIT} bytes, lessons {part[0][0]} to {part[-1][0]}")
    if len(sys.argv) < 2:
        page = (HERE / "src/demo.html").read_text("utf8").replace("/*@@WIDGET@@*/", built[0].replace("</", "<\\/"))
        (HERE / "docs/index.html").write_text(page, "utf8")
        print("docs/index.html: the web demo")


if __name__ == "__main__":
    main()
