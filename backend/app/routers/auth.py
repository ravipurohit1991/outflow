"""Optional single-password auth.

Auth is enabled by setting the OUTFLOW_PASSWORD environment variable. When it
is unset (the default for a private LAN install), the API is open. When set,
every /api route except this router requires `Authorization: Bearer <token>`,
where the token is derived from the instance secret and the password.
"""

import hashlib
import hmac
import os

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas import AuthStatusOut, LoginIn, TokenOut
from ..seed import get_settings_row

router = APIRouter(prefix="/api/auth", tags=["auth"])


def configured_password() -> str | None:
    password = os.environ.get("OUTFLOW_PASSWORD", "").strip()
    return password or None


def auth_enabled() -> bool:
    return configured_password() is not None


def session_token(db: Session) -> str:
    settings = get_settings_row(db)
    message = f"outflow-session:{configured_password()}".encode()
    return hmac.new(settings.app_secret.encode(), message, hashlib.sha256).hexdigest()


def require_auth(request: Request, db: Session = Depends(get_db)) -> None:
    if not auth_enabled():
        return
    header = request.headers.get("Authorization", "")
    token = header.removeprefix("Bearer ").strip()
    if not token or not hmac.compare_digest(token, session_token(db)):
        raise HTTPException(status_code=401, detail="Not authenticated")


@router.get("/status", response_model=AuthStatusOut)
def auth_status() -> AuthStatusOut:
    return AuthStatusOut(enabled=auth_enabled())


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, db: Session = Depends(get_db)) -> TokenOut:
    password = configured_password()
    if password is None:
        raise HTTPException(
            status_code=400, detail="Authentication is not enabled on this server"
        )
    if not hmac.compare_digest(body.password.encode(), password.encode()):
        raise HTTPException(status_code=401, detail="Incorrect password")
    return TokenOut(token=session_token(db))
