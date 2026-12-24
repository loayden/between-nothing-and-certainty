#!/usr/bin/env python3
from __future__ import annotations
"""Export the embedded text layer of the supplied PDF as structured page data."""

import json
import shutil
import subprocess
import sys
from pathlib import Path

CHUNK_SIZE = 20


def extract_pages(source: Path) -> list[dict[str, str | int]]:
    converter = shutil.which("pdftotext")
    if converter:
        result = subprocess.run(
            [converter, "-enc", "UTF-8", str(source), "-"],
            check=True,
            capture_output=True,
            text=True,
            encoding="utf-8",
        )
        page_text = result.stdout.split("\f")
        if page_text and not page_text[-1].strip():
            page_text.pop()
        return [{"number": index + 1, "text": text} for index, text in enumerate(page_text)]

    from pypdf import PdfReader

    reader = PdfReader(str(source))
    return [
        {"number": index + 1, "text": page.extract_text() or ""}
        for index, page in enumerate(reader.pages)
    ]


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python scripts/extract_manuscript.py input.pdf [output.json]")
    source = Path(sys.argv[1])
    output = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("src/content/manuscript.json")
    pages = extract_pages(source)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(
        json.dumps(
            {"source": source.name, "pageCount": len(pages), "pages": pages},
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    chunks_dir = output.parent / "page-chunks"
    chunks_dir.mkdir(parents=True, exist_ok=True)
    for old_chunk in chunks_dir.glob("pages-*.json"):
        old_chunk.unlink()
    manifest = {"source": source.name, "pageCount": len(pages), "chunkSize": CHUNK_SIZE}
    (chunks_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    for offset in range(0, len(pages), CHUNK_SIZE):
        chunk = pages[offset : offset + CHUNK_SIZE]
        chunk_path = chunks_dir / f"pages-{offset // CHUNK_SIZE + 1:03}.json"
        chunk_path.write_text(
            json.dumps({"source": source.name, "pageCount": len(pages), "pages": chunk}, ensure_ascii=False, indent=2)
            + "\n",
            encoding="utf-8",
        )
    print(f"Extracted {len(pages)} pages to {output}")
    print(f"Wrote {((len(pages) - 1) // CHUNK_SIZE) + 1} lazy page chunks to {chunks_dir}")


if __name__ == "__main__":
    main()
