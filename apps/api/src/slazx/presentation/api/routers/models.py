from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from slazx.application.models_service import ModelsService
from slazx.core.container import Container, get_container
from slazx.presentation.schemas.chat import ModelOut

router = APIRouter(prefix="/api", tags=["models"])


def models_service(container: Annotated[Container, Depends(get_container)]) -> ModelsService:
    return ModelsService(container.ollama)


@router.get("/models", response_model=list[ModelOut])
async def list_models(svc: Annotated[ModelsService, Depends(models_service)]) -> list[ModelOut]:
    return [ModelOut.model_validate(m) for m in await svc.list()]


@router.get("/models/loaded", response_model=list[str])
async def list_loaded(svc: Annotated[ModelsService, Depends(models_service)]) -> list[str]:
    return await svc.list_loaded()


@router.post("/models/{model_name}/load")
async def load_model(
    model_name: str,
    svc: Annotated[ModelsService, Depends(models_service)],
) -> dict:
    ok = await svc.load(model_name)
    if not ok:
        raise HTTPException(status_code=502, detail=f"No se pudo cargar el modelo {model_name}")
    return {"ok": True, "model": model_name}
