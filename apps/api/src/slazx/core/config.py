from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="SLASZX_", env_file=".env", extra="ignore")

    # Core
    env: str = "development"
    host: str = "0.0.0.0"
    port: int = 8000
    data_dir: Path = Path("./data")
    sandbox_dir: Path = Field(default=Path("./data/sandbox"))
    upload_dir: Path = Field(default=Path("./data/uploads"))

    # Database
    database_url: str = "postgresql+asyncpg://slazx:slazx_dev@localhost:5432/slazx"

    # Ollama
    ollama_base_url: str = "http://localhost:11434"
    default_model: str = "qwen2.5:3b"
    embedding_model: str = "nomic-embed-text"
    ollama_keep_alive: int = 1800
    ollama_timeout: float = 300.0
    model_warmup: bool = True

    # Generación
    max_input_tokens: int = 16384
    max_output_tokens: int = 4096
    default_temperature: float = 0.7
    max_context_chars: int = 10000
    default_num_ctx: int = 8192
    num_threads: int = 0  # 0 = usar todos los núcleos

    # Web / CORS
    cors_origins: list[str] = ["http://localhost:3000"]

    # Seguridad
    max_upload_bytes: int = 50 * 1024 * 1024
    llm_rate_per_minute: int = 6
    api_rate_per_minute: int = 120

    @property
    def is_prod(self) -> bool:
        return self.env == "production"

    def ensure_dirs(self) -> None:
        for d in (self.data_dir, self.sandbox_dir, self.upload_dir):
            d.mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    return Settings()
