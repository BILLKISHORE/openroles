"""The JSON envelope every careers response uses, and the handlers that keep errors in it.

The handlers are registered on the app, so they run inside Starlette's ExceptionMiddleware,
which sits inside CORSMiddleware. Error responses therefore still get CORS headers.
"""

import logging
from collections.abc import Mapping, Sequence
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)

DATABASE_DOWN_MESSAGE = "The service is temporarily unavailable. Please try again."

LOCATION_SOURCES = frozenset({"body", "query", "path", "header"})


class CareersError(Exception):
    """An expected failure with a message that is safe to show a user."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def envelope(
    data: Any, status_code: int = 200, meta: Mapping[str, Any] | None = None
) -> JSONResponse:
    content: dict[str, Any] = {"success": True, "data": data, "error": None}
    if meta is not None:
        content["meta"] = dict(meta)
    return JSONResponse(status_code=status_code, content=content)


def error_envelope(status_code: int, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"success": False, "data": None, "error": message},
    )


def _field_name(location: Sequence[Any]) -> str:
    parts = [str(part) for part in location]
    if parts and parts[0] in LOCATION_SOURCES:
        parts = parts[1:]
    return ".".join(parts) or "request"


def validation_message(errors: Sequence[Mapping[str, Any]]) -> str:
    """Name each bad field and why. Uses only `loc` and `msg`, never the submitted input."""
    details = [f"{_field_name(error.get('loc', ()))}: {error.get('msg', '')}" for error in errors]
    return "Invalid request. " + "; ".join(details)


async def handle_careers_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, CareersError)
    return error_envelope(exc.status_code, exc.message)


async def handle_validation_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    return error_envelope(422, validation_message(exc.errors()))


async def handle_http_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, StarletteHTTPException)
    if exc.status_code >= 500:
        logger.error("HTTP %s raised: %s", exc.status_code, exc.detail)
        return error_envelope(exc.status_code, "Something went wrong. Please try again.")
    return error_envelope(exc.status_code, f"{exc.detail}.")


async def handle_database_error(_: Request, exc: Exception) -> JSONResponse:
    # Class name only: SQLAlchemy messages include statement parameters, such as candidate emails.
    logger.error("Careers request failed on the database: %s", type(exc).__name__)
    return error_envelope(503, DATABASE_DOWN_MESSAGE)


def register_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(CareersError, handle_careers_error)
    app.add_exception_handler(SQLAlchemyError, handle_database_error)
    app.add_exception_handler(OSError, handle_database_error)
    app.add_exception_handler(RequestValidationError, handle_validation_error)
    app.add_exception_handler(StarletteHTTPException, handle_http_error)
