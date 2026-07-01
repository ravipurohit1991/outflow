import os
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import __version__
from .database import Base, SessionLocal, engine
from .routers import analytics, auth, categories, data_io, settings, subscriptions
from .routers.auth import require_auth
from .seed import ensure_categories, get_settings_row


def _static_dir() -> Path:
    configured = os.environ.get("OUTFLOW_STATIC_DIR")
    if configured:
        return Path(configured)
    return Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"


def create_app() -> FastAPI:
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        get_settings_row(db)
        ensure_categories(db)

    app = FastAPI(
        title="Outflow",
        version=__version__,
        description="Self-hosted subscription tracker: every recurring charge, on your own server.",
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url=None,
    )

    cors_origins = os.environ.get(
        "OUTFLOW_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in cors_origins.split(",") if o.strip()],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/health", include_in_schema=False)
    def health() -> JSONResponse:
        return JSONResponse({"status": "ok", "version": __version__})

    app.include_router(auth.router)
    for module in (subscriptions, categories, analytics, settings, data_io):
        app.include_router(module.router, dependencies=[Depends(require_auth)])

    static_dir = _static_dir()
    index_file = static_dir / "index.html"
    if index_file.is_file():
        app.mount(
            "/assets", StaticFiles(directory=static_dir / "assets"), name="assets"
        )

        @app.get("/{full_path:path}", include_in_schema=False)
        def spa(full_path: str) -> FileResponse:
            candidate = (static_dir / full_path).resolve()
            inside = str(candidate).startswith(str(static_dir.resolve()))
            if full_path and inside and candidate.is_file():
                return FileResponse(candidate)
            return FileResponse(index_file)

    return app


app = create_app()
