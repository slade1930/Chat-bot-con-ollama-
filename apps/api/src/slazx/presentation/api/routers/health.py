from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from slazx.core.container import Container, get_container
from slazx.infrastructure.db.database import get_session

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
async def health(
    session: Annotated[AsyncSession, Depends(get_session)],
    container: Annotated[Container, Depends(get_container)],
) -> dict:
    db_ok = True
    try:
        await session.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001
        db_ok = False

    models = []
    try:
        models = [m.name for m in await container.ollama.list_models()]
    except Exception:  # noqa: BLE001
        pass

    return {"status": "ok", "db": db_ok, "ollama_models": models}


@router.get("/ping")
async def ping() -> dict:
    return {"pong": True}
