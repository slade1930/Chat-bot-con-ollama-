from __future__ import annotations

import hashlib
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import UUID

from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from slazx.core.config import Settings
from slazx.domain.chat import Message, MessageStatus, Role
from slazx.infrastructure.db.models import Conversation, Document, DocumentChunk
from slazx.infrastructure.db.repositories import SqlChatRepository
from slazx.infrastructure.extractors.text import UNSUPPORTED, ExtractionError, extract_text
from slazx.infrastructure.ollama.client import OllamaProvider
from slazx.infrastructure.rag.search import retrieve_chunks
from slazx.infrastructure.rag.text import chunk_text

MAX_EMBED_BATCH = 16


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class DocumentsService:
    def __init__(self, session: AsyncSession, ollama: OllamaProvider, settings: Settings) -> None:
        self.session = session
        self.ollama = ollama
        self.settings = settings

    # ---- Upload ------------------------------------------------------------

    async def upload(self, conversation_id: UUID, files: list[UploadFile]) -> list[dict[str, Any]]:
        results: list[dict[str, Any]] = []
        conv_dir = self.settings.upload_dir / str(conversation_id)
        conv_dir.mkdir(parents=True, exist_ok=True)

        for file in files:
            result = await self._upload_one(conversation_id, file, conv_dir)
            results.append(result)
        return results

    async def _upload_one(self, conversation_id: UUID, file: UploadFile, conv_dir: Path) -> dict[str, Any]:
        filename = Path(file.filename or "archivo").name
        data = await file.read()
        size = len(data)

        if size == 0:
            return self._doc_dict(status="error", filename=filename, error="Archivo vacío.")
        if size > self.settings.max_upload_bytes:
            return self._doc_dict(
                status="error", filename=filename,
                error=f"Archivo mayor a {self.settings.max_upload_bytes // (1024 * 1024)} MB.",
            )

        content_hash = hashlib.sha256(data).hexdigest()
        duplicate = await self._find_duplicate(conversation_id, content_hash)
        if duplicate:
            return self._doc_dict(status="duplicate", id=duplicate.id, filename=filename, content_hash=content_hash)

        storage_path = conv_dir / filename
        try:
            storage_path.write_bytes(data)
        except OSError:
            storage_path = conv_dir / f"{content_hash[:12]}-{filename}"
            storage_path.write_bytes(data)

        try:
            text = extract_text(filename, data)
        except ExtractionError as exc:
            return self._doc_dict(status="error", filename=filename, error=str(exc))

        if text == UNSUPPORTED or not text.strip():
            return self._doc_dict(
                status="error", filename=filename, error="Formato de archivo no soportado (usa PDF, DOCX, TXT, MD, CSV, JSON…)."
            )

        doc = Document(
            conversation_id=conversation_id,
            filename=filename,
            mime_type=file.content_type,
            size_bytes=size,
            storage_path=str(storage_path),
            content_hash=content_hash,
            status="processing",
            metadata_={"uploaded_at": _utcnow().isoformat()},
        )
        self.session.add(doc)
        await self.session.flush()

        try:
            chunks = chunk_text(text)
            embeddings = await self._embed(chunks)
            for idx, (content, emb) in enumerate(zip(chunks, embeddings)):
                self.session.add(
                    DocumentChunk(
                        document_id=doc.id,
                        conversation_id=conversation_id,
                        chunk_index=idx,
                        content=content,
                        token_count=max(1, len(content) // 4),
                        embedding=emb,
                    )
                )
            doc.chunk_count = len(chunks)
            doc.status = "ready"
        except Exception as exc:  # noqa: BLE001
            await self.session.rollback()
            doc = await self.session.get(Document, doc.id)
            if doc is None:
                return self._doc_dict(status="error", filename=filename, error=str(exc))
            doc.status = "error"
            doc.error = str(exc)
            await self.session.commit()
            return self._doc_dict(id=doc.id, status="error", filename=filename, error=str(exc))

        await self.session.commit()
        return self._doc_dict(
            id=doc.id, status="ready", filename=filename, size_bytes=size,
            content_hash=content_hash, chunk_count=doc.chunk_count,
        )

    async def _embed(self, texts: list[str]) -> list[list[float]]:
        result: list[list[float]] = []
        for i in range(0, len(texts), MAX_EMBED_BATCH):
            batch = texts[i : i + MAX_EMBED_BATCH]
            result.extend(await self.ollama.embed(batch))
        return result

    async def _find_duplicate(self, conversation_id: UUID, content_hash: str) -> Document | None:
        row = (
            await self.session.execute(
                select(Document).where(
                    Document.conversation_id == conversation_id,
                    Document.content_hash == content_hash,
                )
            )
        ).scalar_one_or_none()
        return row

    # ---- Consultas ---------------------------------------------------------

    async def list(self, conversation_id: UUID) -> list[dict[str, Any]]:
        rows = (
            await self.session.execute(
                select(Document)
                .where(Document.conversation_id == conversation_id)
                .order_by(Document.created_at.asc())
            )
        ).scalars().all()
        return [self._doc_dict(id=r.id, status=r.status, filename=r.filename,
                               size_bytes=r.size_bytes, chunk_count=r.chunk_count,
                               content_hash=r.content_hash, error=r.error,
                               metadata_=r.metadata_ or {}) for r in rows]

    async def delete(self, document_id: UUID) -> bool:
        doc = await self.session.get(Document, document_id)
        if not doc:
            return False
        await self.session.delete(doc)
        await self.session.commit()
        return True

    async def delete_for_conversation(self, conversation_id: UUID) -> None:
        await self.session.execute(
            Document.__table__.delete().where(Document.conversation_id == conversation_id)
        )
        await self.session.commit()

    # ---- Resumen -----------------------------------------------------------

    async def summarize(
        self,
        conversation_id: UUID,
        *,
        model: str,
        document_ids: list[UUID] | None = None,
        max_tokens: int = 400,
    ) -> str:
        rows = await self._load_chunks(conversation_id, document_ids)
        if not rows:
            raise ValueError("No hay documentos para resumir.")

        source = "\n\n---\n\n".join(
            f"[{filename}]\n{content}" for content, filename in rows[:40]
        )
        prompt = (
            "Eres un asistente que resume documentos con precisión. "
            "Resume el contenido siguiente en español, estructurado (puntos clave, secciones si aplica). "
            "Sé conciso y fiel a la información. No inventes datos.\n\n"
            f"DOCUMENTOS:\n{source}\n\nRESUMEN:"
        )
        return await self.ollama.complete(model=model, prompt=prompt, max_tokens=max_tokens)

    async def store_summary_message(self, conversation_id: UUID, summary: str, model: str) -> None:
        repo = SqlChatRepository(self.session)
        msg = Message(
            conversation_id=conversation_id,
            role=Role.ASSISTANT,
            content=f"📄 **Resumen de los documentos:**\n\n{summary}",
            model=model,
            status=MessageStatus.COMPLETE,
            sequence=await repo.next_sequence(conversation_id),
        )
        await repo.create_message(msg)
        chat = await repo.get_chat(conversation_id)
        if chat:
            chat.summary = summary
            await repo.update_chat(chat)

    # ---- Contexto para el chat ---------------------------------------------

    async def build_context(self, conversation_id: UUID, query: str, top_k: int = 4) -> list[dict]:
        try:
            query_emb = (await self.ollama.embed([query]))[0]
        except Exception:  # noqa: BLE001
            return []
        return await retrieve_chunks(self.session, conversation_id, query_emb, top_k=top_k)

    async def has_ready_documents(self, conversation_id: UUID, document_ids: list[UUID] | None = None) -> bool:
        stmt = (
            select(Document.id)
            .where(Document.conversation_id == conversation_id, Document.status == "ready")
        )
        if document_ids:
            stmt = stmt.where(Document.id.in_(document_ids))
        row = (await self.session.execute(stmt.limit(1))).first()
        return row is not None

    async def _load_chunks(
        self, conversation_id: UUID, document_ids: list[UUID] | None
    ) -> list[tuple[str, str]]:
        stmt = (
            select(DocumentChunk.content, Document.filename)
            .join(Document, Document.id == DocumentChunk.document_id)
            .where(DocumentChunk.conversation_id == conversation_id)
            .order_by(DocumentChunk.document_id, DocumentChunk.chunk_index)
        )
        if document_ids:
            stmt = stmt.where(DocumentChunk.document_id.in_(document_ids))
        rows = await self.session.execute(stmt)
        return [(content, filename) for content, filename in rows.all()]

    # ---- Utilidades --------------------------------------------------------

    async def touch_chat(self, conversation_id: UUID) -> None:
        row = await self.session.get(Conversation, conversation_id)
        if row:
            row.updated_at = _utcnow()
            await self.session.commit()

    @staticmethod
    def _doc_dict(*, id: UUID | None = None, status: str, filename: str, size_bytes: int | None = None,
                  chunk_count: int = 0, content_hash: str | None = None, error: str | None = None,
                  metadata_: dict[str, Any] | None = None) -> dict[str, Any]:
        return {
            "id": str(id) if id else None,
            "filename": filename,
            "status": status,
            "size_bytes": size_bytes,
            "chunk_count": chunk_count,
            "content_hash": content_hash,
            "error": error,
            "metadata": metadata_ or {},
        }
