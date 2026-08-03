from __future__ import annotations

import asyncio
from uuid import UUID

from fastapi import WebSocket, WebSocketDisconnect

from slazx.application.chat_service import ChatService, RunManager
from slazx.core.config import Settings, get_settings
from slazx.core.logging import get_logger
from slazx.infrastructure.db.database import get_sessionmaker
from slazx.infrastructure.db.repositories import SqlChatRepository
from slazx.infrastructure.ollama.client import OllamaProvider

log = get_logger(__name__)


class ChatConnection:
    """Conexión WebSocket de chat: recibe órdenes y emite eventos de streaming."""

    def __init__(self, websocket: WebSocket, ollama: OllamaProvider, settings: Settings) -> None:
        self.websocket = websocket
        self.ollama = ollama
        self.settings = settings
        self.runs = RunManager()
        self.active: dict[str, asyncio.Task] = {}

    async def emit(self, event: dict) -> None:
        await self.websocket.send_json(event)

    async def handler(self) -> None:
        await self.websocket.accept()
        log.info("cliente ws conectado")
        try:
            while True:
                raw = await self.websocket.receive_json()
                await self.dispatch(raw)
        except WebSocketDisconnect:
            pass
        except Exception as exc:  # noqa: BLE001
            log.warning("error en ws", error=str(exc))
        finally:
            await self.cancel_all()
            log.info("cliente ws desconectado")

    async def dispatch(self, raw: dict) -> None:
        kind = raw.get("type")
        if kind == "chat.start":
            await self.start_chat(raw)
        elif kind == "chat.stop":
            self.stop_chat(raw)
        elif kind == "ping":
            await self.emit({"type": "pong"})
        else:
            await self.emit({"type": "error", "code": "UNKNOWN_EVENT", "message": f"Evento desconocido: {kind}"})

    async def start_chat(self, raw: dict) -> None:
        try:
            chat_id = UUID(str(raw["conversation_id"]))
            content = str(raw.get("content", "")).strip()
            if not content:
                await self.emit({"type": "error", "code": "EMPTY_CONTENT", "message": "Mensaje vacío."})
                return
        except (KeyError, ValueError):
            await self.emit({"type": "error", "code": "BAD_REQUEST", "message": "Payload inválido."})
            return

        key = str(chat_id)
        if key in self.active:
            await self.emit({"type": "error", "code": "BUSY", "message": "Ya hay una generación en curso."})
            return

        task = asyncio.create_task(self._run_chat(chat_id, raw, content))
        self.active[key] = task
        task.add_done_callback(lambda _t: self.active.pop(key, None))

    async def _run_chat(self, chat_id: UUID, raw: dict, content: str) -> None:
        sessionmaker = get_sessionmaker()
        async with sessionmaker() as session:
            repo = SqlChatRepository(session)
            chat = await repo.get_chat(chat_id)
            if not chat:
                await self.emit({"type": "error", "code": "NOT_FOUND", "message": "Conversación no encontrada."})
                return
            service = ChatService(session, self.ollama, self.settings, self.runs)
            await service.run(
                chat=chat,
                content=content,
                emit=self.emit,
                parent_id=_uuid_or_none(raw.get("parent_id")),
                model=_str_or_none(raw.get("model")),
                temperature=_float_or_none(raw.get("temperature")),
                system_prompt=_str_or_none(raw.get("system_prompt")),
                attachments=_uuid_list(raw.get("attachments")),
            )

    def stop_chat(self, raw: dict) -> None:
        chat_id = str(raw.get("conversation_id", ""))
        if not chat_id:
            return
        if self.runs.cancel(UUID(chat_id)):
            log.info("generación detenida", chat_id=chat_id)

    async def cancel_all(self) -> None:
        for task in list(self.active.values()):
            task.cancel()
        if self.active:
            await asyncio.gather(*self.active.values(), return_exceptions=True)


def _uuid_list(value: object) -> list[UUID] | None:
    if not isinstance(value, list):
        return None
    result: list[UUID] = []
    for item in value:
        parsed = _uuid_or_none(item)
        if parsed:
            result.append(parsed)
    return result or None


def _uuid_or_none(value: object) -> UUID | None:
    try:
        return UUID(str(value)) if value else None
    except ValueError:
        return None


def _str_or_none(value: object) -> str | None:
    return str(value) if value else None


def _float_or_none(value: object) -> float | None:
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None
