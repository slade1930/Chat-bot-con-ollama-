from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from slazx.application.conversations_service import ConversationsService
from slazx.core.config import Settings
from slazx.domain.chat import Chat, Message, MessageStatus, Role
from slazx.infrastructure.db.models import Agent, AuditLog, UsageStat
from slazx.infrastructure.db.repositories import SqlChatRepository
from slazx.infrastructure.ollama.client import OllamaProvider

Emit = Callable[[dict], Awaitable[None]]

CHAR_PER_TOKEN = 4.0


class RunCancelled(Exception):
    pass


class RunManager:
    """Registro de generaciones activas para permitir detenerlas desde la UI."""

    def __init__(self) -> None:
        self._events: dict[str, asyncio.Event] = {}

    def register(self, conversation_id: UUID, message_id: UUID) -> asyncio.Event:
        key = f"{conversation_id}:{message_id}"
        event = asyncio.Event()
        self._events[key] = event
        return event

    def unregister(self, conversation_id: UUID, message_id: UUID) -> None:
        self._events.pop(f"{conversation_id}:{message_id}", None)

    def cancel(self, conversation_id: UUID, message_id: UUID | None = None) -> bool:
        if message_id is not None:
            event = self._events.get(f"{conversation_id}:{message_id}")
            if event:
                event.set()
                return True
            return False
        found = False
        for key, event in list(self._events.items()):
            if key.startswith(f"{conversation_id}:"):
                event.set()
                found = True
        return found


class ChatService:
    def __init__(self, session: AsyncSession, ollama: OllamaProvider, settings: Settings, runs: RunManager) -> None:
        self.session = session
        self.repo = SqlChatRepository(session)
        self.ollama = ollama
        self.settings = settings
        self.runs = runs

    async def run(
        self,
        *,
        chat: Chat,
        content: str,
        emit: Emit,
        parent_id: UUID | None = None,
        model: str | None = None,
        temperature: float | None = None,
        system_prompt: str | None = None,
        attachments: list[UUID] | None = None,
    ) -> None:
        model = model or chat.model or self.settings.default_model
        temperature = temperature if temperature is not None else (chat.temperature or self.settings.default_temperature)
        system_prompt = system_prompt or chat.system_prompt or await self._agent_prompt(chat)

        is_first = len(await self.repo.list_messages(chat.id)) == 0
        user_msg = await self._save_user_message(chat.id, content, parent_id)

        if is_first and (not chat.title or chat.title == "Nueva conversación"):
            chat.title = ConversationsService.title_from_content(content)
            await self.repo.update_chat(chat)

        assistant = Message(
            conversation_id=chat.id,
            role=Role.ASSISTANT,
            status=MessageStatus.STREAMING,
            model=model,
            sequence=await self.repo.next_sequence(chat.id),
        )
        await self.repo.create_message(assistant)

        rag_context = await self._retrieve_context(chat.id, content, attachments)
        messages = await self._build_prompt(chat, system_prompt, rag_context=rag_context)
        stop_event = self.runs.register(chat.id, assistant.id)
        start = time.perf_counter()
        buffer: list[str] = []
        last_flush = time.monotonic()
        input_tokens = 0
        output_tokens = 0

        await emit({"type": "message_start", "message_id": str(assistant.id), "model": model})
        for citation in rag_context:
            await emit({
                "type": "citation",
                "message_id": str(assistant.id),
                "document_id": citation["document_id"],
                "title": citation["filename"],
                "snippet": citation["content"][:180],
            })

        agen = self.ollama.stream(
            model=model, messages=messages, temperature=temperature, max_tokens=self.settings.max_output_tokens
        )
        try:
            async for chunk in agen:
                if stop_event.is_set():
                    raise RunCancelled()
                if chunk.token:
                    buffer.append(chunk.token)
                    output_tokens += 1
                    await emit({"type": "token", "message_id": str(assistant.id), "delta": chunk.token})
                if chunk.prompt_eval_count:
                    input_tokens = chunk.prompt_eval_count
                if chunk.done:
                    if chunk.eval_count:
                        output_tokens = chunk.eval_count
                # Escritura por lotes (cada ~0.5s) para no saturar la DB
                if time.monotonic() - last_flush > 0.5:
                    await self._flush_buffer(assistant, buffer)
                    buffer = []
                    last_flush = time.monotonic()

            if stop_event.is_set():
                raise RunCancelled()

            await self._flush_buffer(assistant, buffer)
            assistant.status = MessageStatus.COMPLETE
            assistant.input_tokens = input_tokens
            assistant.output_tokens = output_tokens
            await self.repo.update_message(assistant)

        except RunCancelled:
            assistant.status = MessageStatus.INTERRUPTED
            assistant.content = assistant.content + "".join(buffer)
            await self.repo.update_message(assistant)
            await emit({"type": "interrupted", "message_id": str(assistant.id)})
            return
        except Exception as exc:  # noqa: BLE001
            self.session.rollback()
            assistant.status = MessageStatus.ERROR
            assistant.content = assistant.content + "".join(buffer)
            await self.repo.update_message(assistant)
            await emit({"type": "error", "code": "GENERATION_FAILED", "message": str(exc)})
            return
        finally:
            await agen.aclose()
            self.runs.unregister(chat.id, assistant.id)

        elapsed_ms = int((time.perf_counter() - start) * 1000)
        await self._record_usage(model, input_tokens, output_tokens, elapsed_ms)
        await emit(
            {
                "type": "message_complete",
                "message_id": str(assistant.id),
                "model": model,
                "input_tokens": input_tokens,
                "output_tokens": output_tokens,
                "latency_ms": elapsed_ms,
            }
        )

    # ---- Internos -----------------------------------------------------------

    async def _save_user_message(self, chat_id: UUID, content: str, parent_id: UUID | None) -> Message:
        msg = Message(
            conversation_id=chat_id,
            role=Role.USER,
            content=content,
            parent_id=parent_id,
            sequence=await self.repo.next_sequence(chat_id),
        )
        return await self.repo.create_message(msg)

    async def _agent_prompt(self, chat: Chat) -> str | None:
        if not chat.agent_key:
            return None
        row = (
            await self.session.execute(
                Agent.__table__.select().where(Agent.key == chat.agent_key, Agent.is_active.is_(True))
            )
        ).first()
        return row.system_prompt if row else None

    async def _retrieve_context(
        self, chat_id: UUID, query: str, attachments: list[UUID] | None
    ) -> list[dict]:
        from slazx.application.documents_service import DocumentsService

        docs_svc = DocumentsService(self.session, self.ollama, self.settings)
        has_docs = await docs_svc.has_ready_documents(chat_id, attachments)
        if not has_docs:
            return []
        context = await docs_svc.build_context(chat_id, query, top_k=4)
        if attachments:
            allowed = {str(a) for a in attachments}
            context = [c for c in context if c["document_id"] in allowed]
        return context

    async def _build_prompt(
        self,
        chat: Chat,
        system_prompt: str | None,
        rag_context: list[dict] | None = None,
    ) -> list[dict[str, str]]:
        history = await self.repo.list_messages(chat.id, limit=200)
        messages: list[dict[str, str]] = []

        parts: list[str] = []
        if system_prompt:
            parts.append(system_prompt)
        if rag_context:
            sources = "\n\n".join(
                f"[Documento: {c['filename']}]\n{c['content']}" for c in rag_context
            )
            parts.append(
                "CONTEXTO DE DOCUMENTOS (usa esta información para responder, "
                "cita el nombre del documento cuando corresponda):\n" + sources
            )
        if parts:
            messages.append({"role": "system", "content": "\n\n".join(parts)})

        budget_chars = min(
            int(self.settings.max_input_tokens * CHAR_PER_TOKEN),
            self.settings.max_context_chars,
        )
        used = sum(len(p) for p in parts)
        selected: list[dict[str, str]] = []
        for msg in reversed(history):
            if msg.role == Role.SYSTEM:
                continue
            used += len(msg.content) + 1
            if used > budget_chars:
                break
            selected.append({"role": msg.role.value, "content": msg.content})
        selected.reverse()
        messages.extend(selected)
        if not messages or messages[-1]["role"] != "user":
            messages.append({"role": "user", "content": "Continúa."})
        return messages

    async def _flush_buffer(self, message: Message, buffer: list[str]) -> None:
        if not buffer:
            return
        message.content += "".join(buffer)
        await self.repo.update_message(message)

    async def _record_usage(self, model: str, input_tokens: int, output_tokens: int, elapsed_ms: int) -> None:
        from datetime import date

        today = date.today()
        row = (
            await self.session.execute(
                UsageStat.__table__.select().where(
                    UsageStat.date == today, UsageStat.model == model
                )
            )
        ).first()
        if row is None:
            self.session.add(
                UsageStat(
                    date=today,
                    model=model,
                    input_tokens=input_tokens,
                    output_tokens=output_tokens,
                    requests=1,
                    total_duration_ms=elapsed_ms,
                    avg_latency_ms=float(elapsed_ms),
                )
            )
        else:
            await self.session.execute(
                UsageStat.__table__.update()
                .where(UsageStat.date == today, UsageStat.model == model)
                .values(
                    input_tokens=UsageStat.input_tokens + input_tokens,
                    output_tokens=UsageStat.output_tokens + output_tokens,
                    requests=UsageStat.requests + 1,
                    total_duration_ms=UsageStat.total_duration_ms + elapsed_ms,
                    avg_latency_ms=(UsageStat.total_duration_ms + elapsed_ms) / (UsageStat.requests + 1),
                )
            )
        await self.session.commit()

    async def audit(self, action: str, target_type: str | None = None, target_id: str | None = None,
                    details: dict | None = None) -> None:
        self.session.add(AuditLog(action=action, target_type=target_type, target_id=target_id, details=details))
        await self.session.commit()
