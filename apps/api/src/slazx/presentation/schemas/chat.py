from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class ChatCreate(BaseModel):
    title: str | None = None
    folder_id: UUID | None = None
    model: str | None = None
    agent_key: str | None = None


class ChatUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    folder_id: UUID | None = None
    model: str | None = None
    agent_key: str | None = None
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    system_prompt: str | None = None
    is_pinned: bool | None = None
    is_starred: bool | None = None
    is_archived: bool | None = None
    settings: dict[str, Any] | None = None


class ChatOut(BaseModel):
    id: UUID
    title: str
    folder_id: UUID | None
    model: str | None
    agent_key: str | None
    temperature: float | None
    system_prompt: str | None
    is_pinned: bool
    is_starred: bool
    is_archived: bool
    summary: str | None
    settings: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class MessageOut(BaseModel):
    id: UUID
    conversation_id: UUID
    role: str
    content: str
    parent_id: UUID | None
    model: str | None
    input_tokens: int | None
    output_tokens: int | None
    status: str
    sequence: int
    created_at: datetime


class FolderOut(BaseModel):
    id: UUID
    name: str
    position: int


class FolderCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class FolderUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class ModelOut(BaseModel):
    name: str
    size: int
    sizeGigabytes: float
    family: str | None
    contextLength: int | None
    ram: int | None
    loaded: bool
    kind: str


class ChatExportOut(BaseModel):
    version: int
    conversation: dict[str, Any]
    messages: list[dict[str, Any]]
