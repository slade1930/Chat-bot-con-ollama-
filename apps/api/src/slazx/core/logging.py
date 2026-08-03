from __future__ import annotations

import logging
import sys

import structlog

_CONFIGURED = False


def configure_logging(env: str = "development") -> None:
    global _CONFIGURED
    if _CONFIGURED:
        return

    level = logging.DEBUG if env != "production" else logging.INFO
    logging.basicConfig(level=level, format="%(message)s", stream=sys.stdout)

    processors: list = [
        structlog.contextvars.merge_contextvars,
        structlog.processors.add_log_level,
        structlog.processors.TimeStamper(fmt="iso", utc=True),
    ]
    if env != "production":
        processors.append(structlog.dev.ConsoleRenderer(colors=True))
    else:
        processors.append(structlog.processors.JSONRenderer())

    structlog.configure(
        processors=processors,
        wrapper_class=structlog.make_filtering_bound_logger(level),
        cache_logger_on_first_use=True,
    )
    _CONFIGURED = True


def get_logger(name: str = "slazx") -> structlog.stdlib.BoundLogger:
    return structlog.get_logger(name)
