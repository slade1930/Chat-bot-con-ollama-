from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from slazx.infrastructure.db.database import get_session
from slazx.infrastructure.db.repositories import SqlChatRepository
from slazx.presentation.schemas.chat import MessageOut

router = APIRouter(prefix="/api", tags=["messages"])


@router.get("/chats/{chat_id}/messages", response_model=list[MessageOut])
async def list_messages(
    chat_id: UUID,
    session: Annotated[AsyncSession, Depends(get_session)],
    limit: int | None = None,
) -> list[MessageOut]:
    repo = SqlChatRepository(session)
    messages = await repo.list_messages(chat_id, limit=limit)
    return [MessageOut.model_validate(m.__dict__) for m in messages]
