from __future__ import annotations

from typing import Any, Protocol


class ModelInfo:
    """Catálogo de un modelo Ollama: nombre, tamaño, RAM, contexto, velocidad."""

    def __init__(
        self,
        *,
        name: str,
        size_bytes: int,
        family: str | None = None,
        context_length: int | None = None,
        ram_bytes: int | None = None,
        loaded: bool = False,
        details: dict[str, Any] | None = None,
    ) -> None:
        self.name = name
        self.size_bytes = size_bytes
        self.family = family
        self.context_length = context_length
        self.ram_bytes = ram_bytes
        self.loaded = loaded
        self.details = details or {}

    @property
    def kind(self) -> str:
        name = self.name.lower()
        family = (self.family or "").lower()
        if "embed" in name or "nomic-bert" in family or "bert" in family:
            return "embedding"
        return "chat"

    def to_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "size": self.size_bytes,
            "sizeGigabytes": round(self.size_bytes / 1024**3, 2),
            "family": self.family,
            "contextLength": self.context_length,
            "ram": self.ram_bytes,
            "loaded": self.loaded,
            "kind": self.kind,
        }


class ModelCatalogPort(Protocol):
    async def list_models(self) -> list[ModelInfo]: ...

    async def list_loaded(self) -> list[str]: ...


class LLMChunk:
    def __init__(
        self,
        token: str,
        done: bool = False,
        eval_count: int = 0,
        eval_duration_ns: int = 0,
        prompt_eval_count: int = 0,
    ) -> None:
        self.token = token
        self.done = done
        self.eval_count = eval_count
        self.eval_duration_ns = eval_duration_ns
        self.prompt_eval_count = prompt_eval_count


class LLMPort(Protocol):
    async def stream(
        self,
        *,
        model: str,
        messages: list[dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int | None = None,
    ) -> Any:  # async iterator de LLMChunk
        ...

    async def complete(self, *, model: str, prompt: str, temperature: float = 0.0, max_tokens: int = 512) -> str: ...
