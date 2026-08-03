from __future__ import annotations

import asyncio
import os
from collections.abc import AsyncIterator
from typing import Any

import httpx

from slazx.core.config import Settings
from slazx.core.logging import get_logger
from slazx.domain.ports.providers import LLMChunk, ModelInfo

log = get_logger(__name__)


class OllamaError(RuntimeError):
    pass


class OllamaProvider:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.base_url = settings.ollama_base_url.rstrip("/")
        self._client: httpx.AsyncClient | None = None
        self._warmup_lock = asyncio.Lock()
        self._warmed: set[str] = set()

    @property
    def client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(
                base_url=self.base_url,
                timeout=httpx.Timeout(self.settings.ollama_timeout, connect=5.0),
            )
        return self._client

    async def aclose(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    # ---- Catálogo -----------------------------------------------------------

    async def list_models(self) -> list[ModelInfo]:
        try:
            tags = await self.client.get("/api/tags")
            tags.raise_for_status()
        except httpx.HTTPError as exc:
            raise OllamaError(f"No se pudo contactar a Ollama: {exc}") from exc

        loaded = set(await self.list_loaded())
        models: list[ModelInfo] = []
        for m in tags.json().get("models", []):
            info = m.get("details") or {}
            ctx = None
            model_file = (m.get("model_info") or {})
            if "llama.context_length" in model_file:
                ctx = model_file["llama.context_length"]
            models.append(
                ModelInfo(
                    name=m["name"],
                    size_bytes=int(m.get("size", 0)),
                    family=info.get("family"),
                    context_length=int(ctx) if ctx else None,
                    ram_bytes=int(m.get("size", 0)) if m["name"] in loaded else None,
                    loaded=m["name"] in loaded,
                    details=m,
                )
            )
        models.sort(key=lambda x: x.name)
        return models

    async def list_loaded(self) -> list[str]:
        try:
            res = await self.client.get("/api/ps")
            res.raise_for_status()
        except httpx.HTTPError:
            return []
        return [m.get("name", "") for m in res.json().get("models", [])]

    async def warmup(self, model: str) -> None:
        """Precarga el modelo en RAM (keep_alive) para minimizar el primer token."""
        if model in self._warmed:
            return
        async with self._warmup_lock:
            if model in self._warmed:
                return
            try:
                await self.client.post(
                    "/api/generate",
                    json={"model": model, "prompt": "", "keep_alive": self.settings.ollama_keep_alive, "stream": False},
                )
                self._warmed.add(model)
                log.info("modelo precargado", model=model)
            except httpx.HTTPError as exc:
                log.warning("no se pudo precargar el modelo", model=model, error=str(exc))

    async def load_model(self, model: str) -> bool:
        """Fuerza la carga de un modelo (p. ej. al cambiar de modelo en la UI)."""
        async with self._warmup_lock:
            try:
                await self.client.post(
                    "/api/generate",
                    json={"model": model, "prompt": "", "keep_alive": self.settings.ollama_keep_alive, "stream": False},
                )
                self._warmed.add(model)
                log.info("modelo cargado bajo demanda", model=model)
                return True
            except httpx.HTTPError as exc:
                log.warning("no se pudo cargar el modelo", model=model, error=str(exc))
                return False

    # ---- Chat streaming -----------------------------------------------------

    async def stream(
        self,
        *,
        model: str,
        messages: list[dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int | None = None,
    ) -> AsyncIterator[LLMChunk]:
        payload: dict[str, Any] = {
            "model": model,
            "messages": messages,
            "stream": True,
            "keep_alive": self.settings.ollama_keep_alive,
            "options": {
                "temperature": temperature,
                "num_predict": max_tokens or self.settings.max_output_tokens,
                "num_ctx": self.settings.default_num_ctx,
                "num_thread": self.settings.num_threads or (os.cpu_count() or 4),
            },
        }
        try:
            async with self.client.stream("POST", "/api/chat", json=payload) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if not line.strip():
                        continue
                    import json

                    try:
                        data = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    chunk = LLMChunk(
                        token=data.get("message", {}).get("content", ""),
                        done=bool(data.get("done")),
                        eval_count=int(data.get("eval_count") or 0),
                        eval_duration_ns=int(data.get("eval_duration") or 0),
                        prompt_eval_count=int(data.get("prompt_eval_count") or 0),
                    )
                    yield chunk
        except httpx.HTTPError as exc:
            log.error("streaming ollama falló", model=model, error=str(exc))
            raise OllamaError(f"Error al generar respuesta: {exc}") from exc

    async def complete(self, *, model: str, prompt: str, temperature: float = 0.0, max_tokens: int = 512) -> str:
        parts: list[str] = []
        async for chunk in self.stream(
            model=model,
            messages=[{"role": "user", "content": prompt}],
            temperature=temperature,
            max_tokens=max_tokens,
        ):
            parts.append(chunk.token)
        return "".join(parts)

    async def embed(self, texts: list[str], model: str | None = None) -> list[list[float]]:
        model = model or self.settings.embedding_model
        try:
            res = await self.client.post("/api/embed", json={"model": model, "input": texts})
            res.raise_for_status()
        except httpx.HTTPError as exc:
            log.error("embeddings fallaron", error=str(exc))
            raise OllamaError(f"Error al generar embeddings: {exc}") from exc
        return res.json().get("embeddings", [])
