from __future__ import annotations

import io
import zipfile
import xml.etree.ElementTree as ET

from slazx.core.logging import get_logger

log = get_logger(__name__)

TEXT_EXTENSIONS = {
    ".txt", ".md", ".markdown", ".csv", ".tsv", ".json", ".jsonl", ".log",
    ".py", ".js", ".ts", ".tsx", ".jsx", ".html", ".htm", ".css", ".xml",
    ".yaml", ".yml", ".toml", ".ini", ".cfg", ".conf", ".sh", ".bash", ".zsh",
    ".sql", ".c", ".h", ".cpp", ".hpp", ".java", ".go", ".rs", ".rb", ".php",
    ".ipynb",
}

UNSUPPORTED = "TIPO_NO_SOPORTADO"


class ExtractionError(RuntimeError):
    pass


def extract_text(filename: str, data: bytes) -> str:
    """Extrae texto plano de un archivo según su extensión."""
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    key = f".{ext}"

    if key in TEXT_EXTENSIONS:
        return _decode_text(data)
    if key == ".pdf":
        return _extract_pdf(data)
    if key == ".docx":
        return _extract_docx(data)

    # Detecta texto plano por contenido aunque la extensión sea desconocida
    if _looks_like_text(data):
        return _decode_text(data)

    log.warning("formato de archivo no soportado", filename=filename, ext=ext)
    return UNSUPPORTED


def _decode_text(data: bytes) -> str:
    for encoding in ("utf-8", "utf-16", "latin-1"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", errors="replace")


def _looks_like_text(data: bytes) -> bool:
    sample = data[:8192]
    if b"\x00" in sample:
        return False
    try:
        sample.decode("utf-8")
        return True
    except UnicodeDecodeError:
        return False


def _extract_pdf(data: bytes) -> str:
    try:
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(data))
        parts = [page.extract_text() or "" for page in reader.pages]
        return "\n\n".join(parts)
    except Exception as exc:  # noqa: BLE001
        raise ExtractionError(f"No se pudo leer el PDF: {exc}") from exc


def _extract_docx(data: bytes) -> str:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            xml_data = zf.read("word/document.xml")
        root = ET.fromstring(xml_data)
        ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
        paragraphs: list[str] = []
        for para in root.iter("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}p"):
            text = "".join(
                node.text or ""
                for node in para.iter("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t")
            )
            paragraphs.append(text)
        return "\n\n".join(paragraphs)
    except Exception as exc:  # noqa: BLE001
        raise ExtractionError(f"No se pudo leer el DOCX: {exc}") from exc
