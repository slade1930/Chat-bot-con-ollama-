from __future__ import annotations

from enum import StrEnum
from typing import Any
from uuid import UUID, uuid4
from datetime import datetime, timezone


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Role(StrEnum):
    USER = "user"
    ASSISTANT = "assistant"
    SYSTEM = "system"


class MessageStatus(StrEnum):
    PENDING = "pending"
    STREAMING = "streaming"
    COMPLETE = "complete"
    INTERRUPTED = "interrupted"
    ERROR = "error"


class Chat:
    def __init__(
        self,
        *,
        id: UUID | None = None,
        title: str = "Nueva conversación",
        folder_id: UUID | None = None,
        model: str | None = None,
        agent_key: str | None = None,
        temperature: float | None = None,
        system_prompt: str | None = None,
        is_pinned: bool = False,
        is_starred: bool = False,
        is_archived: bool = False,
        summary: str | None = None,
        settings: dict[str, Any] | None = None,
        created_at: datetime | None = None,
        updated_at: datetime | None = None,
    ) -> None:
        self.id = id or uuid4()
        self.title = title
        self.folder_id = folder_id
        self.model = model
        self.agent_key = agent_key
        self.temperature = temperature
        self.system_prompt = system_prompt
        self.is_pinned = is_pinned
        self.is_starred = is_starred
        self.is_archived = is_archived
        self.summary = summary
        self.settings = settings or {}
        self.created_at = created_at or utcnow()
        self.updated_at = updated_at or utcnow()


class Message:
    def __init__(
        self,
        *,
        id: UUID | None = None,
        conversation_id: UUID,
        role: Role,
        content: str = "",
        parent_id: UUID | None = None,
        model: str | None = None,
        input_tokens: int | None = None,
        output_tokens: int | None = None,
        status: MessageStatus = MessageStatus.COMPLETE,
        sequence: int = 0,
        created_at: datetime | None = None,
    ) -> None:
        self.id = id or uuid4()
        self.conversation_id = conversation_id
        self.role = role
        self.content = content
        self.parent_id = parent_id
        self.model = model
        self.input_tokens = input_tokens
        self.output_tokens = output_tokens
        self.status = status
        self.sequence = sequence
        self.created_at = created_at or utcnow()
