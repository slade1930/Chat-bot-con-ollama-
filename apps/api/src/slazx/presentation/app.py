from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from slazx.core.config import get_settings
from slazx.core.container import close_container, get_container
from slazx.core.logging import configure_logging, get_logger
from slazx.infrastructure.db.database import get_sessionmaker
from slazx.infrastructure.db.seed import seed_if_empty
from slazx.presentation.api.routers import chats, files, health, messages, models
from slazx.presentation.ws.chat_ws import ChatConnection

log = get_logger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    configure_logging(settings.env)
    settings.ensure_dirs()

    async with get_sessionmaker()() as session:
        await seed_if_empty(session)

    container = get_container()
    if settings.model_warmup and not settings.is_prod:
        import asyncio

        loop = asyncio.get_running_loop()
        loop.create_task(container.ollama.warmup(settings.default_model))
        loop.create_task(container.ollama.warmup(settings.embedding_model))

    log.info("slazx api iniciada", env=settings.env)
    yield
    await close_container()


app = FastAPI(title="Slazx API", version="0.1.0", lifespan=lifespan)

settings = get_settings()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next: Any):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    return response


@app.exception_handler(WebSocketDisconnect)
async def _ws_disconnect(_req: Request, exc: WebSocketDisconnect):
    return JSONResponse(status_code=400, content={"ok": False})


app.include_router(health.router)
app.include_router(chats.router)
app.include_router(messages.router)
app.include_router(models.router)
app.include_router(files.router)


@app.websocket("/ws/chat")
async def ws_chat(websocket: WebSocket) -> None:
    container = get_container()
    connection = ChatConnection(websocket, container.ollama, get_settings())
    await connection.handler()
