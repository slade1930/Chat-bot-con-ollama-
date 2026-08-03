from __future__ import annotations

from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from slazx.domain.chat import Chat, Message, Role
from slazx.infrastructure.db.models import Conversation, Message as MessageRow

CHAT_FIELDS = (
    Conversation.id,
    Conversation.title,
    Conversation.folder_id,
    Conversation.model,
    Conversation.agent_key,
    Conversation.temperature,
    Conversation.system_prompt,
    Conversation.is_pinned,
    Conversation.is_starred,
    Conversation.is_archived,
    Conversation.summary,
    Conversation.settings,
    Conversation.created_at,
    Conversation.updated_at,
)

MSG_FIELDS = (
    MessageRow.id,
    MessageRow.conversation_id,
    MessageRow.role,
    MessageRow.content,
    MessageRow.parent_id,
    MessageRow.model,
    MessageRow.input_tokens,
    MessageRow.output_tokens,
    MessageRow.status,
    MessageRow.sequence,
    MessageRow.created_at,
)


def _to_domain(row: Conversation) -> Chat:
    return Chat(
        id=row.id,
        title=row.title,
        folder_id=row.folder_id,
        model=row.model,
        agent_key=row.agent_key,
        temperature=row.temperature,
        system_prompt=row.system_prompt,
        is_pinned=row.is_pinned,
        is_starred=row.is_starred,
        is_archived=row.is_archived,
        summary=row.summary,
        settings=row.settings or {},
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


def _to_message(row: MessageRow) -> Message:
    return Message(
        id=row.id,
        conversation_id=row.conversation_id,
        role=Role(row.role),
        content=row.content,
        parent_id=row.parent_id,
        model=row.model,
        input_tokens=row.input_tokens,
        output_tokens=row.output_tokens,
        status=row.status,
        sequence=row.sequence,
        created_at=row.created_at,
    )


class SqlChatRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create_chat(self, chat: Chat) -> Chat:
        row = Conversation(
            id=chat.id,
            title=chat.title,
            folder_id=chat.folder_id,
            model=chat.model,
            agent_key=chat.agent_key,
            temperature=chat.temperature,
            system_prompt=chat.system_prompt,
            is_pinned=chat.is_pinned,
            is_starred=chat.is_starred,
            is_archived=chat.is_archived,
            summary=chat.summary,
            settings=chat.settings,
        )
        self.session.add(row)
        await self.session.commit()
        return _to_domain(row)

    async def get_chat(self, chat_id: UUID) -> Chat | None:
        row = await self.session.get(Conversation, chat_id)
        return _to_domain(row) if row else None

    async def update_chat(self, chat: Chat) -> Chat | None:
        row = await self.session.get(Conversation, chat.id)
        if not row:
            return None
        row.title = chat.title
        row.folder_id = chat.folder_id
        row.model = chat.model
        row.agent_key = chat.agent_key
        row.temperature = chat.temperature
        row.system_prompt = chat.system_prompt
        row.is_pinned = chat.is_pinned
        row.is_starred = chat.is_starred
        row.is_archived = chat.is_archived
        row.summary = chat.summary
        row.settings = chat.settings
        await self.session.commit()
        return _to_domain(row)

    async def delete_chat(self, chat_id: UUID) -> bool:
        row = await self.session.get(Conversation, chat_id)
        if not row:
            return False
        await self.session.delete(row)
        await self.session.commit()
        return True

    async def list_chats(self) -> list[Chat]:
        rows = (await self.session.execute(select(Conversation).order_by(Conversation.updated_at.desc()))).scalars().all()
        return [_to_domain(r) for r in rows]

    async def next_sequence(self, conversation_id: UUID) -> int:
        result = await self.session.execute(
            select(func.max(MessageRow.sequence)).where(MessageRow.conversation_id == conversation_id)
        )
        return int(result.scalar() or 0) + 1

    async def create_message(self, message: Message) -> Message:
        row = MessageRow(
            id=message.id,
            conversation_id=message.conversation_id,
            role=message.role.value,
            content=message.content,
            parent_id=message.parent_id,
            model=message.model,
            input_tokens=message.input_tokens,
            output_tokens=message.output_tokens,
            status=message.status.value,
            sequence=message.sequence,
        )
        self.session.add(row)
        await self.session.commit()
        return _to_message(row)

    async def get_message(self, message_id: UUID) -> Message | None:
        row = await self.session.get(MessageRow, message_id)
        return _to_message(row) if row else None

    async def update_message(self, message: Message) -> Message | None:
        row = await self.session.get(MessageRow, message.id)
        if not row:
            return None
        row.content = message.content
        row.status = message.status.value
        row.input_tokens = message.input_tokens
        row.output_tokens = message.output_tokens
        row.model = message.model
        await self.session.commit()
        return _to_message(row)

    async def list_messages(self, conversation_id: UUID, limit: int | None = None) -> list[Message]:
        stmt = (
            select(MessageRow)
            .where(MessageRow.conversation_id == conversation_id)
            .order_by(MessageRow.sequence.asc())
        )
        if limit is not None:
            stmt = stmt.limit(limit)
        rows = (await self.session.execute(stmt)).scalars().all()
        return [_to_message(r) for r in rows]

    async def delete_messages(self, conversation_id: UUID) -> None:
        await self.session.execute(
            delete(MessageRow).where(MessageRow.conversation_id == conversation_id)
        )
        await self.session.commit()
