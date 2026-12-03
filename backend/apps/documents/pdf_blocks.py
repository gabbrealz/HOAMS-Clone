"""
Read a text PDF into headings and paragraphs using how the page looks, not what it says.

A handbook that is redone every year will change its wording, numbering and layout, so nothing
here looks for words such as "ARTICLE". Instead it uses what nearly every formal document has:

* Headings are set differently from body text: larger, bold, or in capitals.
* A bold title at the start of a paragraph ("19. GENERATOR SETS In order to...") is a heading
  that shares a line with its text.
* Paragraphs are separated by extra vertical space, a first-line indent, or a short last line.
* Running headers, footers and page numbers repeat in the top and bottom margins.

Heading levels come from ranking the distinct styles found (bigger and bolder is higher), so
they adapt to whatever the document uses. If too much of the document looks like a heading
(for example, everything is bold) the typography is ignored and only paragraphs are returned;
a later step can still find structure from the text itself.

Limits: text-based PDFs only (a scan has no text to read) and single-column pages. A hyphen at
the end of a line is treated as a word wrap, so a real compound split across lines
("short-" / "term") is joined as "shortterm".
"""

from __future__ import annotations

import io
import re
from collections import Counter, defaultdict
from dataclasses import dataclass, replace

from .blocks import Block

BOLD_RE = re.compile(r"bold|black|heavy|demi|(?:^|[-,+])bd(?:$|[-,])", re.IGNORECASE)
PAGE_NUMBER_RE = re.compile(r"^(?:page\s+)?\d{1,4}(?:\s*(?:of|/)\s*\d{1,4})?$", re.IGNORECASE)
LIST_ITEM_RE = re.compile(r"^(?:\(?[a-z0-9]{1,3}\)|\d{1,2}[.)]|[a-z][.)]|[\u2022\u25cf\u25aa*-])\s+", re.IGNORECASE)
SENTENCE_END = (".", "!", "?", ":", ";", '"', "\u201d")
# "A. ", "VI. ", "3) ", "5.1 ": a line that opens with its own number or letter is a new heading, not a wrapped title.
ENUMERATOR_RE = re.compile(r"^(?:(?:[IVX]{1,4}|[A-Za-z]|\d{1,2})[.)]|\d{1,2}(?:\.\d+)+\.?)\s")

MARGIN_ZONE = 0.10  # top and bottom 10% of a page: where running headers and footers live
MAX_HEADING_SHARE = 0.35  # more than this share of heading-looking lines means typography is unusable
MAX_HEADING_CHARS = 120
MIN_TEXT_CHARS = 200  # less than this and the PDF is probably a scan
MAX_BLOCK_HEADING_CHARS = 200  # a longer "heading" (after wrapped lines are joined) is a statement, not a title
# "ARTICLE II", "Chapter 3", "PART B": a heading that is only a label, whose title is on the next line.
LABEL_ONLY_RE = re.compile(r"^[A-Za-z]{3,12}\s+(?:[IVXLCDM]+|\d{1,3}|[A-Z])\.?$")


class NoTextError(Exception):
    """The PDF has no readable text (most likely scanned images)."""


@dataclass
class PdfStats:
    pages: int = 0
    lines: int = 0
    characters: int = 0
    body_size: float = 0.0
    margin_lines_dropped: int = 0
    heading_style_lines: int = 0
    typography_usable: bool = True
    headings: int = 0
    paragraphs: int = 0


@dataclass
class _Line:
    page: int
    page_height: float
    top: float
    bottom: float
    x0: float
    x1: float
    words: list  # (text, is_bold) pairs, left to right
    size: float  # dominant font size on the line

    @property
    def text(self) -> str:
        return " ".join(word for word, _ in self.words)

    @property
    def bold_prefix(self) -> int:
        count = 0
        for _, bold in self.words:
            if not bold:
                break
            count += 1
        return count

    @property
    def all_bold(self) -> bool:
        return bool(self.words) and all(bold for _, bold in self.words)


def extract_blocks(data: bytes) -> tuple[list[Block], PdfStats]:
    import pdfplumber

    with pdfplumber.open(io.BytesIO(data)) as pdf:
        page_count = len(pdf.pages)
        lines = _read_lines(pdf)

    stats = PdfStats(pages=page_count)
    lines, stats.margin_lines_dropped = _drop_margin_noise(lines, page_count)
    stats.lines = len(lines)
    stats.characters = sum(len(line.text) for line in lines)
    if stats.characters < MIN_TEXT_CHARS:
        raise NoTextError("The PDF contains little or no readable text; it may be a scan.")

    body = _body_size(lines)
    stats.body_size = body
    geometry = _page_geometry(lines)

    items = _segment(lines, body, geometry, stats)
    items = _join_wrapped_titles(items, geometry)
    items = _split_run_in_titles(items, body)
    blocks = _merge_label_titles(_to_blocks(items))
    stats.headings = sum(1 for block in blocks if block.is_heading)
    stats.paragraphs = len(blocks) - stats.headings
    return blocks, stats


# ----------------------------------------------------------------- reading


def _read_lines(pdf) -> list[_Line]:
    lines: list[_Line] = []
    for number, page in enumerate(pdf.pages, start=1):
        words = page.extract_words(
            x_tolerance=1.5, y_tolerance=2, keep_blank_chars=False, extra_attrs=["fontname", "size"]
        )
        lines.extend(_group_words(words, number, float(page.height)))
    return lines


def _group_words(words: list[dict], page: int, page_height: float) -> list[_Line]:
    groups: list[dict] = []
    for word in sorted(words, key=lambda w: ((w["top"] + w["bottom"]) / 2, w["x0"])):
        mid = (word["top"] + word["bottom"]) / 2
        if groups and abs(mid - groups[-1]["mid"]) <= 0.5 * min(word["size"], groups[-1]["size"]):
            groups[-1]["words"].append(word)
        else:
            groups.append({"mid": mid, "size": word["size"], "words": [word]})

    lines = []
    for group in groups:
        ordered = sorted(group["words"], key=lambda w: w["x0"])
        sizes: Counter = Counter()
        for word in ordered:
            sizes[round(word["size"] * 2) / 2] += len(word["text"])
        lines.append(
            _Line(
                page=page,
                page_height=page_height,
                top=min(w["top"] for w in ordered),
                bottom=max(w["bottom"] for w in ordered),
                x0=ordered[0]["x0"],
                x1=max(w["x1"] for w in ordered),
                words=[(unit["text"], unit["bold"]) for unit in _merge_touching(ordered)],
                size=sizes.most_common(1)[0][0],
            )
        )
    return lines


def _merge_touching(ordered: list[dict]) -> list[dict]:
    """Join words whose letters touch.

    pdfplumber starts a new word wherever the font size changes, so small capitals ("M" then
    "VA" in "MVA") come out as separate words. A real space is about a quarter of the font size
    wide; glyphs that sit closer than 15% of it belong to the same word.
    """
    units: list[dict] = []
    for word in ordered:
        bold = bool(BOLD_RE.search(word.get("fontname") or ""))
        if units and word["x0"] - units[-1]["x1"] < 0.15 * max(word["size"], units[-1]["size"]):
            unit = units[-1]
            unit["text"] += word["text"]
            unit["x1"] = max(unit["x1"], word["x1"])
            unit["bold"] = unit["bold"] and bold
            unit["size"] = max(unit["size"], word["size"])
        else:
            units.append({"text": word["text"], "x1": word["x1"], "bold": bold, "size": word["size"]})
    return units


# ------------------------------------------------- headers, footers, geometry


def _in_margin(line: _Line) -> bool:
    return line.top / line.page_height < MARGIN_ZONE or line.bottom / line.page_height > 1 - MARGIN_ZONE


def _repeat_key(text: str) -> str:
    return re.sub(r"\d+", "#", text.lower()).strip()  # "Page 3" and "Page 4" are the same footer


def _drop_margin_noise(lines: list[_Line], pages: int) -> tuple[list[_Line], int]:
    repeated: set[str] = set()
    if pages >= 4:
        seen: set[tuple[int, str]] = set()
        counts: Counter = Counter()
        for line in lines:
            if _in_margin(line):
                key = _repeat_key(line.text)
                if (line.page, key) not in seen:
                    seen.add((line.page, key))
                    counts[key] += 1
        threshold = max(3, int(pages * 0.4))
        repeated = {key for key, count in counts.items() if count >= threshold}

    kept = [
        line for line in lines
        if not (_in_margin(line) and (PAGE_NUMBER_RE.match(line.text.strip()) or _repeat_key(line.text) in repeated))
    ]
    return kept, len(lines) - len(kept)


def _body_size(lines: list[_Line]) -> float:
    sizes: Counter = Counter()
    for line in lines:
        sizes[line.size] += len(line.text)
    return sizes.most_common(1)[0][0]


def _page_geometry(lines: list[_Line]) -> dict[int, tuple[float, float]]:
    by_page: dict[int, list[_Line]] = defaultdict(list)
    for line in lines:
        by_page[line.page].append(line)
    geometry = {}
    for page, page_lines in by_page.items():
        lefts = sorted(line.x0 for line in page_lines)
        rights = sorted(line.x1 for line in page_lines)
        geometry[page] = (lefts[len(lefts) // 20], rights[min(len(rights) - 1, (len(rights) * 9) // 10)])
    return geometry


# ------------------------------------------------------ headings, paragraphs


def _is_caps(text: str) -> bool:
    letters = [char for char in text if char.isalpha()]
    return (
        len(letters) >= 5
        and len(text.split()) >= 2
        and sum(char.isupper() for char in letters) / len(letters) >= 0.9
        and sum(char.isdigit() for char in text) <= 4
    )


def _heading_style(line: _Line, body: float):
    """The visual style of a line that looks like a heading, or None for ordinary text."""
    text = line.text.strip()
    if len(text) > MAX_HEADING_CHARS or text.endswith((",", ";")):
        return None
    larger = line.size >= body + 1.0
    bold = line.all_bold
    caps = _is_caps(text)
    if not (larger or bold or caps):
        return None
    if text.endswith(".") and len(text.split()) > 12:
        return None  # a whole sentence set in bold or capitals is emphasis, not a heading
    return (line.size if larger else body, bold, caps)


def _breaks_paragraph(prev: _Line, line: _Line, geometry, body: float) -> bool:
    if line.page != prev.page:
        # A new page continues the paragraph unless the last sentence was finished and a new one starts.
        return prev.text.endswith(SENTENCE_END) and not line.text[:1].islower()
    ended = prev.text.endswith(SENTENCE_END)
    left, right = geometry[line.page]
    if line.top - prev.bottom > max(0.55 * body, 3.0):
        return True  # extra vertical space
    if LIST_ITEM_RE.match(line.text) and (ended or prev.text.endswith(",")):
        return True
    if ended and line.x0 > left + 0.9 * body and prev.x0 <= left + 0.5 * body:
        return True  # first-line indent
    return ended and prev.x1 < right - 0.12 * (right - left)  # a short last line ends the paragraph


def _segment(lines: list[_Line], body: float, geometry, stats: PdfStats) -> list[dict]:
    """Walk the lines in reading order and group them into heading and paragraph items."""
    
    styles = [_heading_style(line, body) for line in lines]
    stats.heading_style_lines = sum(1 for style in styles if style)
    usable = stats.heading_style_lines <= MAX_HEADING_SHARE * max(1, len(lines))
    stats.typography_usable = usable

    items: list[dict] = []
    previous_body: _Line | None = None
    for line, style in zip(lines, styles):
        if usable and style:
            last = items[-1] if items else None
            if (
                last and last["kind"] == "heading" and last["style"] == style
                and last["lines"][-1].page == line.page
                and line.top - last["lines"][-1].bottom < 1.8 * line.size
                and not ENUMERATOR_RE.match(line.text)
            ):
                last["lines"].append(line)  # a heading wrapped onto a second line
            else:
                items.append({"kind": "heading", "style": style, "lines": [line]})
            previous_body = None
            continue
        if items and items[-1]["kind"] == "para" and previous_body and not _breaks_paragraph(previous_body, line, geometry, body):
            items[-1]["lines"].append(line)
        else:
            items.append({"kind": "para", "lines": [line]})
        previous_body = line
    return items


def _join_wrapped_titles(items: list[dict], geometry) -> list[dict]:
    """Continue a bold title that wraps onto the next line.

    "Section 6. Procedure in Declaring a Member" can fill a whole line, with the rest of the
    title ("Delinquent.") opening the paragraph below it in bold. Without this the title is cut
    short and its tail becomes a second heading. The title continues only if its line ran to the
    right margin and did not end a sentence, and the next line starts with bold words.
    """

    for index in range(len(items) - 1):
        head, para = items[index], items[index + 1]
        while head["kind"] == "heading" and head["style"][1] and para["kind"] == "para" and para["lines"]:
            last, first = head["lines"][-1], para["lines"][0]
            title = head.get("text") or " ".join(line.text for line in head["lines"])
            left, right = geometry[last.page]
            if (
                first.page != last.page
                or not first.bold_prefix
                or title.endswith(SENTENCE_END)
                or last.x1 < right - 0.1 * (right - left)
                or first.top - last.bottom > 1.8 * last.size
            ):
                break
            prefix = first.bold_prefix
            head["text"] = f"{title} " + " ".join(word for word, _ in first.words[:prefix])
            if prefix < len(first.words):
                para["lines"][0] = replace(first, words=first.words[prefix:])
                break  # the title ended inside this line
            head["lines"].append(first)  # the whole line was title: see whether it continues
            para["lines"].pop(0)
    return [item for item in items if item["kind"] != "para" or item["lines"]]


def _merge_label_titles(blocks: list[Block]) -> list[Block]:
    """Join a label-only heading ("ARTICLE II") with the short title line after it ("MEMBERSHIP")."""

    result: list[Block] = []
    skip = False
    for index, block in enumerate(blocks):
        if skip:
            skip = False
            continue
        following = blocks[index + 1] if index + 1 < len(blocks) else None
        if (
            block.is_heading and LABEL_ONLY_RE.match(block.text)
            and following is not None and not following.is_heading and _is_title_line(following.text)
        ):
            result.append(Block("heading", f"{block.text} {following.text}", level=block.level, page=block.page))
            skip = True
        else:
            result.append(block)
    return result


def _is_title_line(text: str) -> bool:
    return 0 < len(text.split()) <= 8 and len(text) <= 80 and not text.endswith((".", ",", ";", ":"))


def _split_run_in_titles(items: list[dict], body: float) -> list[dict]:
    """A paragraph that opens with a bold title ("19. GENERATOR SETS In order to...") becomes a heading plus text."""

    result: list[dict] = []
    for item in items:
        if item["kind"] != "para":
            result.append(item)
            continue
        first = item["lines"][0]
        prefix = first.bold_prefix
        if 0 < prefix < len(first.words):
            title = " ".join(word for word, _ in first.words[:prefix])
            rest = " ".join(word for word, _ in first.words[prefix:])
            if (prefix >= 2 or len(title) >= 8) and len(title) <= MAX_HEADING_CHARS:
                lines = list(item["lines"])
                for position in range(1, min(3, len(lines))):
                    following = lines[position]
                    extra = following.bold_prefix
                    if title.endswith(SENTENCE_END) or not extra or following.page != first.page:
                        break
                    title += " " + " ".join(word for word, _ in following.words[:extra])
                    lines[position] = replace(following, words=following.words[extra:])
                lines = [line for line in lines if line.words]
                result.append({"kind": "heading", "style": (body, True, False), "text": title, "lines": [first]})
                result.append({"kind": "para", "first_text": rest, "lines": lines})
                continue
        result.append(item)
    return result


def _join(texts: list[str]) -> str:
    text = texts[0]
    for nxt in texts[1:]:
        if text.endswith("-") and len(text) > 1 and text[-2].islower() and nxt[:1].islower():
            text = text[:-1] + nxt  # "regu-" + "lations": a hyphen at a line end is a wrap
        else:
            text = f"{text} {nxt}"
    return text


def _to_blocks(items: list[dict]) -> list[Block]:
    styles = {item["style"] for item in items if item["kind"] == "heading"}
    ranked = sorted(styles, key=lambda s: (-s[0], -int(s[1]), -int(s[2])))
    level_of = {style: min(index + 1, 4) for index, style in enumerate(ranked)}

    blocks: list[Block] = []
    for item in items:
        page = item["lines"][0].page
        if item["kind"] == "heading":
            text = (item.get("text") or " ".join(line.text for line in item["lines"])).strip().rstrip(":").strip()
            if len(text) > MAX_BLOCK_HEADING_CHARS:
                blocks.append(Block("paragraph", text, page=page))  # a long shouted statement, not a title
            else:
                blocks.append(Block("heading", text, level=level_of[item["style"]], page=page))
        else:
            texts = [line.text for line in item["lines"]]
            if "first_text" in item:
                texts[0] = item["first_text"]
            text = _join([t for t in texts if t])
            if text.strip():
                blocks.append(Block("paragraph", text.strip(), page=page))
    return blocks
