from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from slazx.application.documents_service import DocumentsService
from slazx.core.container import Container, get_container
from slazx.infrastructure.db.database import get_session
from slazx.infrastructure.db.repositories import SqlChatRepository

router = APIRouter(prefix="/api", tags=["files"])


class SummarizeRequest(BaseModel):
    model: str | None = None
    document_ids: list[UUID] | None = None


async def files_service(
    session: Annotated[AsyncSession, Depends(get_session)],
    container: Annotated[Container, Depends(get_container)],
) -> DocumentsService:
    return DocumentsService(session, container.ollama, container.settings)


@router.post("/chats/{chat_id}/files", status_code=201)
async def upload_files(
    chat_id: UUID,
    files: Annotated[list[UploadFile], File(...)],
    svc: Annotated[DocumentsService, Depends(files_service)],
) -> list[dict]:
    repo = SqlChatRepository(svc.session)
    if not await repo.get_chat(chat_id):
        raise HTTPException(status_code=404, detail="Conversación no encontrada")
    return await svc.upload(chat_id, files)


@router.get("/chats/{chat_id}/files")
async def list_files(
    chat_id: UUID,
    svc: Annotated[DocumentsService, Depends(files_service)],
) -> list[dict]:
    return await svc.list(chat_id)


@router.delete("/files/{document_id}", status_code=204)
async def delete_file(
    document_id: UUID,
    svc: Annotated[DocumentsService, Depends(files_service)],
) -> None:
    if not await svc.delete(document_id):
        raise HTTPException(status_code=404, detail="Documento no encontrado")


@router.post("/chats/{chat_id}/summarize")
async def summarize_chat(
    chat_id: UUID,
    payload: SummarizeRequest,
    svc: Annotated[DocumentsService, Depends(files_service)],
    container: Annotated[Container, Depends(get_container)],
) -> dict:
    repo = SqlChatRepository(svc.session)
    chat = await repo.get_chat(chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Conversación no encontrada")
    model = payload.model or chat.model or container.settings.default_model
    try:
        summary = await svc.summarize(chat_id, model=model, document_ids=payload.document_ids)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    await svc.store_summary_message(chat_id, summary, model)
    await svc.touch_chat(chat_id)
    return {"summary": summary}
