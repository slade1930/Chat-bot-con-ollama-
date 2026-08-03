from __future__ import annotations

from dataclasses import dataclass, field

from slazx.core.config import Settings, get_settings
from slazx.infrastructure.ollama.client import OllamaProvider


@dataclass
class Container:
    settings: Settings = field(default_factory=get_settings)
    ollama: OllamaProvider = field(init=False)

    def __post_init__(self) -> None:
        self.ollama = OllamaProvider(self.settings)

    async def aclose(self) -> None:
        await self.ollama.aclose()


_container: Container | None = None


def get_container() -> Container:
    global _container
    if _container is None:
        _container = Container()
    return _container


async def close_container() -> None:
    global _container
    if _container is not None:
        await _container.aclose()
        _container = None
