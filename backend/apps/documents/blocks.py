"""The shared shape of a parsed document: a flat list of headings and paragraphs.

Every reader (PDF today, other formats later) produces blocks, the structure step may add or
correct headings, and the chunker turns blocks into passages. Keeping this shape small and
format-free is what lets the later steps ignore how a document was laid out.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class Block:
    kind: Literal["heading", "paragraph"]
    text: str
    level: int = 0  # headings only; 1 is the top level
    page: int = 0  # first page the block appears on (1-based); 0 when unknown

    @property
    def is_heading(self) -> bool:
        return self.kind == "heading"
