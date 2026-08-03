from __future__ import annotations

from slazx.infrastructure.ollama.client import OllamaProvider


class ModelsService:
    def __init__(self, ollama: OllamaProvider) -> None:
        self.ollama = ollama

    async def list(self) -> list[dict]:
        models = await self.ollama.list_models()
        return [m.to_dict() for m in models]

    async def list_chat_models(self) -> list[dict]:
        return [m for m in await self.list() if m.get("kind") == "chat"]

    async def list_loaded(self) -> list[str]:
        return await self.ollama.list_loaded()

    async def load(self, model: str) -> bool:
        return await self.ollama.load_model(model)
