"""FastAPI application: health check, careers API and the LLM proxy the sites pay for."""

import logging

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.careers.responses import register_error_handlers
from app.careers.routes import router as careers_router
from app.config import Settings, get_settings
from app.db.session import get_engine
from app.llm_proxy.routes import register_llm_proxy

logger = logging.getLogger(__name__)

DATABASE_DOWN_MESSAGE = "The database is not reachable."


async def database_is_up() -> bool:
    try:
        async with get_engine().connect() as connection:
            await connection.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError):
        logger.exception("Health check could not reach the database")
        return False
    return True


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(title="OpenRoles API", version="0.1.0")
    app.state.settings = settings
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.get("/health")
    async def health(is_up: bool = Depends(database_is_up)) -> JSONResponse:
        if not is_up:
            return JSONResponse(
                status_code=503,
                content={
                    "success": False,
                    "data": {"status": "degraded", "database": "down"},
                    "error": DATABASE_DOWN_MESSAGE,
                },
            )
        return JSONResponse(
            content={
                "success": True,
                "data": {"status": "ok", "database": "up"},
                "error": None,
            }
        )

    register_error_handlers(app)
    app.include_router(careers_router)
    register_llm_proxy(app, settings)
    return app


def app() -> FastAPI:
    """Factory for uvicorn: `uvicorn app.main:app --factory`."""
    return create_app()
