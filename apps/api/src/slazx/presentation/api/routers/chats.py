from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from slazx.application.conversations_service import ConversationsService
from slazx.infrastructure.db.database import get_session
from slazx.presentation.schemas.chat import (
    ChatCreate,
    ChatExportOut,
    ChatOut,
    ChatUpdate,
    FolderCreate,
    FolderOut,
    FolderUpdate,
)

router = APIRouter(prefix="/api", tags=["chats"])


async def service(session: Annotated[AsyncSession, Depends(get_session)]) -> ConversationsService:
    return ConversationsService(session)


# ---- Conversaciones ---------------------------------------------------------

@router.get("/chats", response_model=list[ChatOut])
async def list_chats(svc: Annotated[ConversationsService, Depends(service)]) -> list[ChatOut]:
    chats = await svc.list()
    return [ChatOut.model_validate(c.__dict__) for c in chats]


@router.post("/chats", response_model=ChatOut, status_code=201)
async def create_chat(payload: ChatCreate, svc: Annotated[ConversationsService, Depends(service)]) -> ChatOut:
    chat = await svc.create(**payload.model_dump(exclude_none=True))
    return ChatOut.model_validate(chat.__dict__)


@router.post("/chats/import", response_model=ChatOut, status_code=201)
async def import_chat(payload: dict, svc: Annotated[ConversationsService, Depends(service)]) -> ChatOut:
    try:
        from slazx.application.conversations_service import parse_import

        data = parse_import(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    chat = await svc.import_data(data)
    if not chat:
        raise HTTPException(status_code=400, detail="No se pudo importar la conversación")
    return ChatOut.model_validate(chat.__dict__)


@router.get("/chats/{chat_id}", response_model=ChatOut)
async def get_chat(chat_id: UUID, svc: Annotated[ConversationsService, Depends(service)]) -> ChatOut:
    chat = await svc.get(chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Conversación no encontrada")
    return ChatOut.model_validate(chat.__dict__)


@router.patch("/chats/{chat_id}", response_model=ChatOut)
async def update_chat(chat_id: UUID, payload: ChatUpdate, svc: Annotated[ConversationsService, Depends(service)]) -> ChatOut:
    chat = await svc.update(chat_id, payload.model_dump(exclude_unset=True))
    if not chat:
        raise HTTPException(status_code=404, detail="Conversación no encontrada")
    return ChatOut.model_validate(chat.__dict__)


@router.delete("/chats/{chat_id}", status_code=204)
async def delete_chat(chat_id: UUID, svc: Annotated[ConversationsService, Depends(service)]) -> None:
    if not await svc.delete(chat_id):
        raise HTTPException(status_code=404, detail="Conversación no encontrada")


@router.post("/chats/{chat_id}/duplicate", response_model=ChatOut, status_code=201)
async def duplicate_chat(chat_id: UUID, svc: Annotated[ConversationsService, Depends(service)]) -> ChatOut:
    chat = await svc.duplicate(chat_id)
    if not chat:
        raise HTTPException(status_code=404, detail="Conversación no encontrada")
    return ChatOut.model_validate(chat.__dict__)


@router.get("/chats/{chat_id}/export", response_model=ChatExportOut)
async def export_chat(chat_id: UUID, svc: Annotated[ConversationsService, Depends(service)]) -> ChatExportOut:
    data = await svc.export(chat_id)
    if not data:
        raise HTTPException(status_code=404, detail="Conversación no encontrada")
    return ChatExportOut.model_validate(data)


# ---- Carpetas ---------------------------------------------------------------

@router.get("/folders", response_model=list[FolderOut])
async def list_folders(svc: Annotated[ConversationsService, Depends(service)]) -> list[FolderOut]:
    return [FolderOut.model_validate(f) for f in await svc.list_folders()]


@router.post("/folders", response_model=FolderOut, status_code=201)
async def create_folder(payload: FolderCreate, svc: Annotated[ConversationsService, Depends(service)]) -> FolderOut:
    return FolderOut.model_validate(await svc.create_folder(payload.name))


@router.patch("/folders/{folder_id}", response_model=FolderOut)
async def rename_folder(folder_id: UUID, payload: FolderUpdate, svc: Annotated[ConversationsService, Depends(service)]) -> FolderOut:
    folder = await svc.rename_folder(folder_id, payload.name)
    if not folder:
        raise HTTPException(status_code=404, detail="Carpeta no encontrada")
    return FolderOut.model_validate(folder)


@router.delete("/folders/{folder_id}", status_code=204)
async def delete_folder(folder_id: UUID, svc: Annotated[ConversationsService, Depends(service)]) -> None:
    if not await svc.delete_folder(folder_id):
        raise HTTPException(status_code=404, detail="Carpeta no encontrada")
