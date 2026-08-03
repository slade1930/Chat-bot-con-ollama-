from __future__ import annotations

import json
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from slazx.domain.chat import Chat
from slazx.infrastructure.db.models import Conversation, Folder
from slazx.infrastructure.db.repositories import SqlChatRepository


class ConversationsService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = SqlChatRepository(session)

    # ---- Conversaciones -----------------------------------------------------

    async def create(self, *, title: str | None = None, folder_id: UUID | None = None,
                     model: str | None = None, agent_key: str | None = None) -> Chat:
        chat = Chat(
            title=title or "Nueva conversación",
            folder_id=folder_id,
            model=model,
            agent_key=agent_key,
        )
        return await self.repo.create_chat(chat)

    async def get(self, chat_id: UUID) -> Chat | None:
        return await self.repo.get_chat(chat_id)

    async def update(self, chat_id: UUID, fields: dict[str, Any]) -> Chat | None:
        chat = await self.repo.get_chat(chat_id)
        if not chat:
            return None
        allowed = {"title", "folder_id", "model", "agent_key", "temperature",
                   "system_prompt", "is_pinned", "is_starred", "is_archived", "settings"}
        for key, value in fields.items():
            if key in allowed:
                setattr(chat, key, value)
        return await self.repo.update_chat(chat)

    async def delete(self, chat_id: UUID) -> bool:
        return await self.repo.delete_chat(chat_id)

    async def list(self) -> list[Chat]:
        return await self.repo.list_chats()

    async def duplicate(self, chat_id: UUID) -> Chat | None:
        source = await self.repo.get_chat(chat_id)
        if not source:
            return None
        messages = await self.repo.list_messages(chat_id)
        new_chat = Chat(
            title=f"{source.title} (copia)",
            folder_id=source.folder_id,
            model=source.model,
            agent_key=source.agent_key,
            temperature=source.temperature,
            system_prompt=source.system_prompt,
            settings=source.settings,
        )
        created = await self.repo.create_chat(new_chat)
        seq = 1
        for msg in messages:
            from slazx.domain.chat import Message

            await self.repo.create_message(
                Message(
                    conversation_id=created.id,
                    role=msg.role,
                    content=msg.content,
                    model=msg.model,
                    status=msg.status,
                    sequence=seq,
                )
            )
            seq += 1
        return created

    async def export(self, chat_id: UUID) -> dict[str, Any] | None:
        chat = await self.repo.get_chat(chat_id)
        if not chat:
            return None
        messages = await self.repo.list_messages(chat_id)
        return {
            "version": 1,
            "conversation": {
                "title": chat.title,
                "model": chat.model,
                "agent_key": chat.agent_key,
                "temperature": chat.temperature,
                "system_prompt": chat.system_prompt,
                "created_at": chat.created_at.isoformat(),
            },
            "messages": [
                {
                    "role": msg.role.value,
                    "content": msg.content,
                    "model": msg.model,
                    "created_at": msg.created_at.isoformat(),
                }
                for msg in messages
            ],
        }

    async def import_data(self, data: dict[str, Any]) -> Chat | None:
        conv = data.get("conversation") or {}
        chat = Chat(
            title=conv.get("title", "Importada"),
            model=conv.get("model"),
            agent_key=conv.get("agent_key"),
            temperature=conv.get("temperature"),
            system_prompt=conv.get("system_prompt"),
        )
        created = await self.repo.create_chat(chat)
        seq = 1
        for raw in data.get("messages", []):
            from slazx.domain.chat import Message, Role

            role = Role(raw.get("role", "user")) if raw.get("role") in {"user", "assistant", "system"} else Role.USER
            await self.repo.create_message(
                Message(
                    conversation_id=created.id,
                    role=role,
                    content=raw.get("content", ""),
                    model=raw.get("model"),
                    sequence=seq,
                )
            )
            seq += 1
        return created

    # ---- Carpetas -----------------------------------------------------------

    async def list_folders(self) -> list[dict[str, Any]]:
        rows = (await self.session.execute(select(Folder).order_by(Folder.position.asc()))).scalars().all()
        return [{"id": str(r.id), "name": r.name, "position": r.position} for r in rows]

    async def create_folder(self, name: str) -> dict[str, Any]:
        row = Folder(name=name, position=await self._next_folder_position())
        self.session.add(row)
        await self.session.commit()
        return {"id": str(row.id), "name": row.name, "position": row.position}

    async def rename_folder(self, folder_id: UUID, name: str) -> dict[str, Any] | None:
        row = await self.session.get(Folder, folder_id)
        if not row:
            return None
        row.name = name
        await self.session.commit()
        return {"id": str(row.id), "name": row.name, "position": row.position}

    async def delete_folder(self, folder_id: UUID) -> bool:
        row = await self.session.get(Folder, folder_id)
        if not row:
            return False
        for conv in row.conversations:
            conv.folder_id = None
        await self.session.delete(row)
        await self.session.commit()
        return True

    async def _next_folder_position(self) -> int:
        rows = (await self.session.execute(select(Folder))).scalars().all()
        return (max((r.position for r in rows), default=-1)) + 1

    # ---- Utilidades ---------------------------------------------------------

    async def touch(self, chat_id: UUID) -> None:
        chat = await self.repo.get_chat(chat_id)
        if chat:
            chat.updated_at = chat.updated_at
            await self.repo.update_chat(chat)

    @staticmethod
    def title_from_content(content: str) -> str:
        clean = content.strip().replace("\n", " ").strip()
        return (clean[:60] + ("…" if len(clean) > 60 else "")) if clean else "Nueva conversación"


def parse_import(payload: str | dict) -> dict[str, Any]:
    data = payload if isinstance(payload, dict) else json.loads(payload)
    if not isinstance(data, dict) or "messages" not in data:
        raise ValueError("Formato de importación inválido")
    return data
