import argparse
import base64
import json
import re
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF
from openai import OpenAI

from config import (
    DATA_DIR,
    EMBEDDING_MODEL,
    OPENROUTER_API_KEY,
    OPENROUTER_BASE_URL,
    PROCESSED_DIR,
    VECTOR_STORE_PATH,
    VISION_MODEL,
)

VISION_PROMPT = """Transcribe this Electrical & Electronic Instrumentation lecture page into clean, accurate Markdown.
Requirements:
- Convert all mathematical formulas, fractions, subscripts, Greek letters (Ω, μ, Δ, σ), and units into clean LaTeX ($...$ inline, $$...$$ display).
- Preserve section headings (using ## or ###), Example titles (e.g., **Example 3-6**), Solutions, and numbered Problems with their answers.
- For every circuit diagram, meter scale, or graph on the page, include a concise, accurate description in a blockquote like:
  > **[Figure 3-15]:** Full-wave bridge rectifier with diodes D1-D4, series multiplier resistor Rs, and PMMC meter (Rm).
- Do not omit any numbers, resistor values, equations, or problem statements.
- Output ONLY the Markdown content for this page."""


def parse_pdf_with_vision(client: OpenAI, pdf_path: Path, force: bool = False) -> list[dict[str, Any]]:
    cache_path = PROCESSED_DIR / f"{pdf_path.stem}.json"
    if cache_path.exists() and not force:
        print(f"  [cache] Using cached Markdown for {pdf_path.name}")
        return json.loads(cache_path.read_text(encoding="utf-8"))

    doc = fitz.open(pdf_path)
    pages: list[dict[str, Any]] = []
    print(f"  [vision] Parsing {pdf_path.name} ({len(doc)} pages) using {VISION_MODEL}...")

    for idx, page in enumerate(doc):
        page_num = idx + 1
        pix = page.get_pixmap(dpi=160)
        b64_img = base64.b64encode(pix.tobytes("png")).decode("utf-8")

        resp = client.chat.completions.create(
            model=VISION_MODEL,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": VISION_PROMPT},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/png;base64,{b64_img}"},
                        },
                    ],
                }
            ],
            temperature=0.1,
        )
        md_text = resp.choices[0].message.content or ""
        pages.append(
            {
                "source": pdf_path.name,
                "page": page_num,
                "content": md_text.strip(),
            }
        )
        print(f"    - Page {page_num}/{len(doc)} parsed ({len(md_text)} chars)")

    cache_path.write_text(json.dumps(pages, ensure_ascii=False, indent=2), encoding="utf-8")
    return pages


def chunk_pages(pages: list[dict[str, Any]], max_chars: int = 1800) -> list[dict[str, Any]]:
    """Structure-aware chunking by headings/examples/problems while keeping page metadata."""
    chunks: list[dict[str, Any]] = []
    current_section = "Introduction"

    split_pattern = re.compile(r"(?=^#{1,3}\s+|^\*\*Example\s+\d+-\d+|^\*\*PROBLEMS\*\*|^#{1,3}\s*PROBLEMS)", re.MULTILINE)

    for page_obj in pages:
        source = page_obj["source"]
        page = page_obj["page"]
        text = page_obj["content"]

        blocks = [b.strip() for b in split_pattern.split(text) if b.strip()]
        if not blocks:
            continue

        for block_idx, block in enumerate(blocks):
            first_line = block.splitlines()[0].strip()
            if first_line.startswith("#") or first_line.lower().startswith("**example") or "problems" in first_line.lower():
                current_section = re.sub(r"[#*]", "", first_line).strip()[:80]

            if len(block) <= max_chars:
                chunks.append(
                    {
                        "id": f"{source}_p{page}_b{block_idx}",
                        "source": source,
                        "page": page,
                        "section": current_section,
                        "content": block,
                    }
                )
            else:
                # Split oversized block on paragraph boundaries
                paragraphs = block.split("\n\n")
                buf = ""
                sub_idx = 0
                for para in paragraphs:
                    if buf and len(buf) + len(para) + 2 > max_chars:
                        chunks.append(
                            {
                                "id": f"{source}_p{page}_b{block_idx}_{sub_idx}",
                                "source": source,
                                "page": page,
                                "section": current_section,
                                "content": buf.strip(),
                            }
                        )
                        sub_idx += 1
                        buf = para
                    else:
                        buf = f"{buf}\n\n{para}" if buf else para
                if buf.strip():
                    chunks.append(
                        {
                            "id": f"{source}_p{page}_b{block_idx}_{sub_idx}",
                            "source": source,
                            "page": page,
                            "section": current_section,
                            "content": buf.strip(),
                        }
                    )

    return chunks


def embed_chunks(client: OpenAI, chunks: list[dict[str, Any]], batch_size: int = 24) -> list[dict[str, Any]]:
    print(f"  [embed] Embedding {len(chunks)} chunks with {EMBEDDING_MODEL}...")
    for start in range(0, len(chunks), batch_size):
        batch = chunks[start : start + batch_size]
        inputs = [f"[{c['source']} | Page {c['page']} | {c['section']}]\n{c['content']}" for c in batch]
        resp = client.embeddings.create(model=EMBEDDING_MODEL, input=inputs)
        for item, emb in zip(batch, resp.data):
            item["embedding"] = emb.embedding
        print(f"    - Embedded {min(start + batch_size, len(chunks))}/{len(chunks)}")
    return chunks


def ingest_single_pdf(pdf_path: Path, force: bool = False) -> dict[str, Any]:
    """Parse, chunk, and embed a single PDF and merge it into vector_store.json."""
    if not OPENROUTER_API_KEY or OPENROUTER_API_KEY.startswith("sk-or-v1-your-key"):
        raise RuntimeError("OPENROUTER_API_KEY is not configured in backend/.env")

    client = OpenAI(base_url=OPENROUTER_BASE_URL, api_key=OPENROUTER_API_KEY)
    pages = parse_pdf_with_vision(client, pdf_path, force=force)
    new_chunks = chunk_pages(pages)
    embedded_new = embed_chunks(client, new_chunks)

    existing_chunks: list[dict[str, Any]] = []
    if VECTOR_STORE_PATH.exists():
        data = json.loads(VECTOR_STORE_PATH.read_text(encoding="utf-8"))
        existing_chunks = [c for c in data.get("chunks", []) if c.get("source") != pdf_path.name]

    merged = existing_chunks + embedded_new
    VECTOR_STORE_PATH.write_text(
        json.dumps({"model": EMBEDDING_MODEL, "chunks": merged}, ensure_ascii=False),
        encoding="utf-8",
    )
    return {
        "filename": pdf_path.name,
        "pages": len(pages),
        "added_chunks": len(embedded_new),
        "total_chunks": len(merged),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest Data/*.pdf via OpenRouter Vision + Embeddings")
    parser.add_argument("--force", action="store_true", help="Re-parse PDFs even if cached Markdown exists")
    args = parser.parse_args()

    if not OPENROUTER_API_KEY or OPENROUTER_API_KEY.startswith("sk-or-v1-your-key"):
        raise SystemExit("ERROR: Set a valid OPENROUTER_API_KEY in backend/.env before running ingest.py")

    client = OpenAI(base_url=OPENROUTER_BASE_URL, api_key=OPENROUTER_API_KEY)
    pdfs = sorted(DATA_DIR.glob("*.pdf"))
    if not pdfs:
        raise SystemExit(f"No PDFs found in {DATA_DIR}")

    all_chunks: list[dict[str, Any]] = []
    for pdf in pdfs:
        print(f"Processing {pdf.name}...")
        pages = parse_pdf_with_vision(client, pdf, force=args.force)
        chunks = chunk_pages(pages)
        print(f"  [chunk] Created {len(chunks)} chunks")
        all_chunks.extend(chunks)

    embedded = embed_chunks(client, all_chunks)
    VECTOR_STORE_PATH.write_text(
        json.dumps({"model": EMBEDDING_MODEL, "chunks": embedded}, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"\nDone! Saved {len(embedded)} chunks to {VECTOR_STORE_PATH}")


if __name__ == "__main__":
    main()
