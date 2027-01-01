#!/usr/bin/env python3
"""Apply evidence-based mechanical repairs to the extracted manuscript.

Repairs are limited to two classes, each requiring independent evidence from
a second extraction of the same PDF (pypdf, NFKC-normalized):

1. Word joins: a fragment pair (w1 + w2) in the pdftotext extraction whose
   joined form appears in the pypdf text of the same page, where w1 alone is
   not a word in the pypdf vocabulary.
2. Known broken forms (KNOWN_FORMS) replaced only when the corrected form
   appears in the pypdf text of the same page.

Pages containing Quranic markers (﴿ ﴾) are never modified; they are listed
in the ledger as protected for manual verification against the printed page.
Nothing here guesses or reconstructs wording: characters in joins come from
the existing text, and substitutions require same-page evidence.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANUSCRIPT = ROOT / "src/content/manuscript.json"
PDF = ROOT / "private/manuscript.pdf"
LEDGER = ROOT / "MANUSCRIPT-FIX-LEDGER.md"
CHUNK_SIZE = 20

KNOWN_FORMS = {
    "اعرتاض": "اعتراض",
    "االعرتاض": "الاعتراض",
    "أكرب": "أكبر",
}

BIDI = re.compile("[\u061c\u200e\u200f\u202a-\u202e]")


def letter_core(w: str) -> str:
    return "".join(ch for ch in w if "\u0621" <= ch <= "\u064a")


def strip_token(w: str) -> str:
    return BIDI.sub("", w).strip(".,;:!?()[]«»\"'﴿﴾*-،؟")


def split_edges(token: str):
    match = re.match(r"^([^\u0621-\u064a]*)(.*?)([^\u0621-\u064a]*)$", token)
    if not match:
        return "", token, ""
    return match.group(1), match.group(2), match.group(3)


def main() -> int:
    from pypdf import PdfReader

    source = json.loads(MANUSCRIPT.read_text(encoding="utf-8"))
    pages = source["pages"]
    reader = PdfReader(str(PDF))
    pdf_pages = [
        unicodedata.normalize("NFKC", page.extract_text() or "").replace("\x00", "")
        for page in reader.pages
    ]

    def words_of(text: str):
        return re.findall(r"[^\s\u061c\u202a-\u202e]+", text)

    pdf_vocab: set[str] = set()
    pdf_cores_per_page: list[set[str]] = []
    for text in pdf_pages:
        cores = {letter_core(w) for w in words_of(text)}
        cores.discard("")
        pdf_cores_per_page.append(cores)
        pdf_vocab.update(strip_token(w) for w in words_of(text))

    ledger: list[str] = []
    applied = 0

    for page in pages:
        number = int(page["number"])
        text = page["text"]
        if "﴿" in text or "﴾" in text:
            continue
        pdf_cores = pdf_cores_per_page[number - 1] if number - 1 < len(pdf_cores_per_page) else set()
        pdf_words_here = {strip_token(w) for w in words_of(pdf_pages[number - 1])} if number - 1 < len(pdf_pages) else set()

        new_lines = []
        for line in text.split("\n"):
            parts = re.split(r"(\s+)", line)
            token_idx = [i for i, part in enumerate(parts) if part.strip()]
            changed = True
            while changed:
                changed = False
                for pos in range(len(token_idx) - 1):
                    i, j = token_idx[pos], token_idx[pos + 1]
                    if j != i + 2 or parts[i + 1] != " ":
                        continue
                    w1, w2 = strip_token(parts[i]), strip_token(parts[j])
                    if not w1 or not w2 or len(w2) > 3 or len(w1) < 2 or len(w1) + len(w2) < 5:
                        continue
                    joined = w1 + w2
                    if joined in pdf_words_here and w1 not in pdf_words_here:
                        p1, _c1, _s1 = split_edges(parts[i])
                        _p2, _c2, s2 = split_edges(parts[j])
                        merged = p1 + joined + s2
                        ledger.append(f"| {number} | join | `{parts[i]} {parts[j]}` | `{merged}` | pypdf page {number} contains `{joined}` |")
                        parts[i] = merged
                        parts[j] = ""
                        if parts[i + 1] == " ":
                            parts[i + 1] = ""
                        token_idx = [k for k in token_idx if k != j]
                        applied += 1
                        changed = True
                        break
            for idx in token_idx:
                token = parts[idx]
                core = letter_core(token)
                corrected = KNOWN_FORMS.get(core)
                if corrected and letter_core(corrected) in pdf_cores:
                    prefix, _old, suffix = split_edges(token)
                    replacement = prefix + corrected + suffix
                    ledger.append(f"| {number} | known-form | `{token}` | `{replacement}` | pypdf page {number} contains `{corrected}` |")
                    parts[idx] = replacement
                    applied += 1
            new_lines.append("".join(parts))
        page["text"] = "\n".join(new_lines)

    MANUSCRIPT.write_text(
        json.dumps(source, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    chunks_dir = MANUSCRIPT.parent / "page-chunks"
    for old_chunk in chunks_dir.glob("pages-*.json"):
        old_chunk.unlink()
    (chunks_dir / "manifest.json").write_text(
        json.dumps({"source": source["source"], "pageCount": len(pages), "chunkSize": CHUNK_SIZE}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    for offset in range(0, len(pages), CHUNK_SIZE):
        chunk = pages[offset : offset + CHUNK_SIZE]
        (chunks_dir / f"pages-{offset // CHUNK_SIZE + 1:03}.json").write_text(
            json.dumps({"source": source["source"], "pageCount": len(pages), "pages": chunk}, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    lines = [
        "# Manuscript Fix Ledger",
        "",
        f"Evidence-based mechanical repairs applied by `scripts/fix_manuscript.py`: **{applied}**.",
        "Evidence is an independent pypdf extraction of the same PDF (NFKC-normalized).",
        "Pages containing Quranic markers (﴿ ﴾) were never modified and still require manual verification against the printed page.",
        "",
        "| Page | Kind | Before | After | Evidence |",
        "|---:|---|---|---|---|",
        *ledger,
        "",
    ]
    LEDGER.write_text("\n".join(lines), encoding="utf-8")
    print(f"Applied {applied} evidenced repairs; wrote {LEDGER}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
