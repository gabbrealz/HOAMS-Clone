"""
Split a document's headings and paragraphs into passages for semantic search.

The rules, in order of importance:

1. A heading starts a new passage, and the heading path, for example
   "ARTICLE IV - NOISE > Section 2. Quiet Hours", labels everything under it. Headings and their
   levels come from the blocks (typography and AI structure detection), so this makes no
   assumption about a document's wording or layout.
2. Paragraphs are never cut in the middle, unless one alone is longer than the limit, in which
   case it is split between sentences.
3. Inside a section, passages are filled up to `max_chars`, but a numbered clause
   ("2. Use and occupancy of lots ...") starts a new passage once the current one is big
   enough, so one rule is not blurred into its neighbour.
4. A passage is labelled with the clause numbers it holds ("item 2", "items 3-4"), so staff
   can find it in the document. If numbering restarts inside a passage there is no reliable
   number to show, and it is labelled "(part k of n)" instead.
5. Sections whose heading path contains any `exclude` text are skipped.

This module only splits text. It does not call the AI service or touch the database.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass

from .blocks import Block

DEFAULT_MIN_CHARS = 700  # a passage this big may be closed early at a numbered clause
DEFAULT_MAX_CHARS = 1800  # about 450 tokens: specific enough to retrieve well, whole enough to read
REF_MAX_LENGTH = 200  # DocumentChunk.section_ref is a 200-character column

ITEM_RE = re.compile(r"^(\d{1,2})\.\s+\S")
SENTENCE_BREAK_RE = re.compile(r"(?<=[.;:!?])\s+(?=[A-Z(\"\u201c])")


@dataclass(frozen=True)
class Chunk:
    index: int  # reading order within the document
    section_ref: str  # how it is cited, e.g. "SECURITY POLICIES > 6. MVA MOTOR VEHICLE STICKERS"
    section_title: str  # the nearest heading
    content: str


def chunk_blocks(
    blocks: Sequence[Block],
    *,
    preamble_title: str = "Introduction",
    min_chars: int = DEFAULT_MIN_CHARS,
    max_chars: int = DEFAULT_MAX_CHARS,
    exclude: Sequence[str] = (),
) -> list[Chunk]:
    """Split headings and paragraphs into passages. Text before the first heading is labelled `preamble_title`."""
    return _emit_chunks(_sections_from_blocks(blocks, preamble_title), min_chars, max_chars, exclude)


def _sections_from_blocks(blocks: Sequence[Block], preamble_title: str) -> list[tuple[list[str], list[str]]]:
    """Return (heading path, paragraphs) for each stretch of text under one heading."""
    sections: list[tuple[list[str], list[str]]] = []
    stack: list[tuple[int, str]] = []  # (heading level, heading text) of the headings above here
    path = [preamble_title]
    paragraphs: list[str] = []
    for block in blocks:
        if block.is_heading:
            if paragraphs:
                sections.append((list(path), list(paragraphs)))
                paragraphs.clear()
            while stack and stack[-1][0] >= block.level:
                stack.pop()
            stack.append((block.level, block.text))
            path = [text for _, text in stack]
        else:
            paragraphs.append(block.text)
    if paragraphs:
        sections.append((list(path), list(paragraphs)))
    return sections


def _emit_chunks(
    sections: list[tuple[list[str], list[str]]], min_chars: int, max_chars: int, exclude: Sequence[str]
) -> list[Chunk]:
    excluded = [text.lower() for text in exclude]
    chunks: list[Chunk] = []
    for path, paragraphs in sections:
        joined_path = " > ".join(path)
        if any(text in joined_path.lower() for text in excluded):
            continue
        groups = _pack(paragraphs, min_chars, max_chars)
        last_item: str | None = None
        for number, group in enumerate(groups, start=1):
            label, last_item = _item_label(group, last_item)
            ref = joined_path
            if label:
                ref = f"{ref}, {label}"
            elif len(groups) > 1:
                ref = f"{ref} (part {number} of {len(groups)})"
            chunks.append(
                Chunk(
                    index=len(chunks),
                    section_ref=ref[:REF_MAX_LENGTH],
                    section_title=path[-1],
                    content="\n\n".join(group),
                )
            )
    return chunks


def _pack(paragraphs: list[str], min_chars: int, max_chars: int) -> list[list[str]]:
    pieces = [piece for paragraph in paragraphs for piece in _split_long(paragraph, max_chars)]
    groups: list[list[str]] = []
    current: list[str] = []
    size = 0
    for piece in pieces:
        opens_item = bool(ITEM_RE.match(piece))
        if current and (size + len(piece) > max_chars or (opens_item and size >= min_chars)):
            groups.append(current)
            current, size = [], 0
        current.append(piece)
        size += len(piece) + 2
    if current:
        groups.append(current)

    # A very small last passage reads better attached to the one before it, if that is not too big.
    if len(groups) > 1 and _size(groups[-1]) < min_chars // 2 and _size(groups[-2]) + _size(groups[-1]) <= max_chars * 1.25:
        groups[-2].extend(groups.pop())
    return groups


def _size(group: list[str]) -> int:
    return sum(len(paragraph) + 2 for paragraph in group)


def _split_long(paragraph: str, max_chars: int) -> list[str]:
    """Split an over-long paragraph between sentences, and as a last resort at a space."""
    if len(paragraph) <= max_chars:
        return [paragraph]
    pieces: list[str] = []
    current = ""
    for sentence in SENTENCE_BREAK_RE.split(paragraph):
        while len(sentence) > max_chars:  # one enormous sentence
            if current:
                pieces.append(current)
                current = ""
            cut = sentence.rfind(" ", 0, max_chars)
            cut = cut if cut > 0 else max_chars
            pieces.append(sentence[:cut])
            sentence = sentence[cut:].lstrip()
        if current and len(current) + 1 + len(sentence) > max_chars:
            pieces.append(current)
            current = sentence
        else:
            current = f"{current} {sentence}".strip()
    if current:
        pieces.append(current)
    return pieces


def _item_label(group: list[str], last_item: str | None) -> tuple[str, str | None]:
    """Name the numbered clauses a passage starts, or say it continues the previous one."""
    numbers = [match.group(1) for paragraph in group if (match := ITEM_RE.match(paragraph))]
    if numbers:
        values = [int(number) for number in numbers]
        if any(a >= b for a, b in zip(values, values[1:])):
            return "", numbers[-1]  # numbering restarted inside the passage: no reliable label
        label = f"item {numbers[0]}" if len(numbers) == 1 else f"items {numbers[0]}-{numbers[-1]}"
        return label, numbers[-1]
    if last_item:
        return f"item {last_item} (cont.)", last_item
    return "", last_item
