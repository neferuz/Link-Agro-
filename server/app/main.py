import hmac
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .security import Limiter, Vault, check_password
from .settings import Settings

COOKIE = "karals_session"
OPEN = {"/login", "/api/login", "/api/logout", "/health", "/favicon.svg", "/robots.txt"}


class Credentials(BaseModel):
    login: str = Field(max_length=100)
    password: str = Field(min_length=1, max_length=200)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    vault = Vault(settings.data_dir)
    # Адрес клиента от Cloudflare можно подделать, поэтому второй, общий предел на соединение.
    per_client, per_peer = Limiter(8), Limiter(60)
    app = FastAPI(title="Karals", docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def guard(request: Request, call_next):
        path = request.url.path
        if path not in OPEN and not vault.valid(request.cookies.get(COOKIE)):
            if path == "/":
                response: Response = RedirectResponse("/login", status_code=303)
            else:
                response = JSONResponse({"detail": "Нужно войти"}, status_code=401)
        else:
            response = await call_next(request)
        cached = path.startswith("/assets/") and response.status_code == 200
        response.headers["Cache-Control"] = "private, max-age=31536000, immutable" if cached else "no-store"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Robots-Tag"] = "noindex"
        return response

    app.add_middleware(GZipMiddleware, minimum_size=1000)

    @app.get("/health")
    async def health() -> dict[str, bool]:
        return {"ok": True}

    @app.get("/login")
    async def login_page(request: Request) -> Response:
        if vault.valid(request.cookies.get(COOKIE)):
            return RedirectResponse("/", status_code=303)
        return FileResponse(Path(__file__).with_name("login.html"))

    @app.post("/api/login", status_code=204)
    def login(body: Credentials, request: Request, response: Response) -> None:
        peer = request.headers.get("x-real-ip") or (request.client.host if request.client else "")
        client = request.headers.get("cf-connecting-ip") or peer
        if per_client.blocked(client) or per_peer.blocked(peer):
            raise HTTPException(429, "Слишком много попыток. Подождите 15 минут")
        stored = vault.password_hash()
        if stored is None:
            raise HTTPException(503, "Пароль ещё не задан на сервере")
        right_password = check_password(body.password, stored)
        right_login = hmac.compare_digest(body.login.strip().lower().encode(), settings.login.lower().encode())
        if not (right_password and right_login):
            per_client.fail(client)
            per_peer.fail(peer)
            raise HTTPException(401, "Неверный логин или пароль")
        age = settings.session_days * 86400
        response.set_cookie(COOKIE, vault.issue(age), max_age=age, httponly=True, secure=settings.secure_cookie, samesite="lax")

    @app.post("/api/logout", status_code=204)
    async def logout(response: Response) -> None:
        response.delete_cookie(COOKIE, httponly=True, secure=settings.secure_cookie, samesite="lax")

    @app.get("/api/me")
    async def me() -> dict[str, str]:
        return {"login": settings.login}

    app.mount("/", StaticFiles(directory=settings.static_dir, html=True), name="static")
    return app
