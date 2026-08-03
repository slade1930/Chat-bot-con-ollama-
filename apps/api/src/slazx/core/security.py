from __future__ import annotations

import html
import re
from pathlib import Path
from urllib.parse import urlparse

from fastapi import HTTPException

SSRF_FORBIDDEN_NETWORKS = ("127.", "10.", "192.168.", "172.16.", "172.17.", "172.18.", "172.19.",
                           "172.2", "172.30", "172.31", "0.", "169.254.", "::1", "::")


def guard_path_traversal(base: Path, candidate: str | Path) -> Path:
    """Resuelve un path y garantiza que permanece dentro de `base`."""
    base_resolved = base.resolve()
    target = (base / candidate).resolve()
    if not target.is_relative_to(base_resolved):
        raise HTTPException(status_code=400, detail="Ruta fuera del sandbox permitido.")
    return target


def guard_ssrf(url: str) -> str:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise HTTPException(status_code=400, detail="Solo se permiten URLs http/https.")
    host = parsed.hostname or ""
    if any(host.startswith(p) for p in SSRF_FORBIDDEN_NETWORKS) or host in {"localhost", "metadata.google.internal"}:
        raise HTTPException(status_code=400, detail="URL no permitida (protección SSRF).")
    return url


def sanitize_html(value: str, max_len: int = 200_000) -> str:
    value = value[:max_len]
    return html.escape(value)


def strip_prompt_injection_boundaries(text: str, max_len: int = 12_000) -> str:
    """Recorta y neutraliza contenido externo antes de inyectarlo al prompt."""
    text = text[:max_len]
    text = re.sub(r"(?i)\b(system|user|assistant)\s*:\s*", "", text)
    text = text.replace("{{", "‹‹").replace("}}", "››")
    return text


def safe_filename(name: str) -> str:
    name = re.sub(r"[^a-zA-Z0-9._-]", "_", Path(name).name)
    return name or "archivo"
