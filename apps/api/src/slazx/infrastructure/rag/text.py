from __future__ import annotations


def chunk_text(text: str, *, size: int = 700, overlap: int = 140) -> list[str]:
    """Divide texto en fragmentos con solapamiento, respetando párrafos."""
    text = text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if not text:
        return []

    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    if not paragraphs:
        paragraphs = [text]

    chunks: list[str] = []
    current = ""
    for para in paragraphs:
        if not current:
            current = para
            continue
        if len(current) + len(para) + 2 <= size:
            current = f"{current}\n\n{para}"
        else:
            chunks.extend(_split_long(current, size))
            current = para
    if current:
        chunks.extend(_split_long(current, size))

    merged: list[str] = []
    for c in chunks:
        if merged and len(merged[-1]) + len(c) < size and len(merged[-1]) < size * 0.6:
            merged[-1] = f"{merged[-1]}\n\n{c}"
        else:
            merged.append(c)

    final: list[str] = []
    for c in merged:
        if len(c) <= size:
            final.append(c)
            continue
        start = 0
        while start < len(c):
            end = min(start + size, len(c))
            piece = c[start:end]
            final.append(piece)
            if end >= len(c):
                break
            start = end - overlap
    return final


def _split_long(paragraph: str, size: int) -> list[str]:
    if len(paragraph) <= size:
        return [paragraph]
    pieces: list[str] = []
    start = 0
    while start < len(paragraph):
        end = min(start + size, len(paragraph))
        pieces.append(paragraph[start:end])
        if end >= len(paragraph):
            break
        start = end - size // 3
    return pieces
