import pytest
from httpx import ASGITransport, AsyncClient

from app.main import COOKIE, create_app
from app.security import Vault
from app.settings import Settings

pytestmark = pytest.mark.anyio
GOOD = {"login": "admin", "password": "test-only"}


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def vault(tmp_path):
    (tmp_path / "dist/assets").mkdir(parents=True)
    (tmp_path / "dist/index.html").write_text("APP")
    (tmp_path / "dist/assets/a.js").write_text("CODE")
    (tmp_path / "dist/favicon.svg").write_text("<svg/>")
    v = Vault(tmp_path)
    v.save_password(GOOD["password"])
    return v


@pytest.fixture
async def http(tmp_path, vault):
    app = create_app(Settings(data_dir=tmp_path, static_dir=tmp_path / "dist"))
    async with AsyncClient(transport=ASGITransport(app), base_url="https://t") as client:
        yield client


async def test_closed_without_session(http):
    r = await http.get("/")
    assert (r.status_code, r.headers["location"]) == (303, "/login")
    for path in ["/index.html", "/assets/a.js", "/api/me", "/mines.json", "//assets/a.js", "/login/../assets/a.js"]:
        r = await http.get(path)
        assert r.status_code in (303, 401) and "CODE" not in r.text and "APP" not in r.text, path
    assert (await http.get("/login")).status_code == 200
    assert (await http.get("/favicon.svg")).status_code == 200
    assert (await http.get("/health")).json() == {"ok": True}


async def test_login_and_logout(http):
    r = await http.post("/api/login", json=GOOD)
    assert r.status_code == 204
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "secure" in cookie and "samesite=lax" in cookie
    assert (await http.get("/")).text == "APP"
    assert (await http.get("/assets/a.js")).text == "CODE"
    assert (await http.get("/api/me")).json() == {"login": "admin"}
    assert (await http.get("/login")).status_code == 303
    await http.post("/api/logout")
    assert (await http.get("/api/me")).status_code == 401


async def test_wrong_and_limit(http):
    assert (await http.post("/api/login", json={"login": "admin"})).status_code == 422
    assert (await http.post("/api/login", json={**GOOD, "login": "root"})).status_code == 401
    for _ in range(7):
        assert (await http.post("/api/login", json={**GOOD, "password": "нет"})).status_code == 401
    assert (await http.post("/api/login", json=GOOD)).status_code == 429
    r = await http.post("/api/login", json=GOOD, headers={"cf-connecting-ip": "203.0.113.9"})
    assert r.status_code == 204


async def test_tokens(http, vault):
    token = vault.issue(60)
    assert vault.valid(token)
    assert not vault.valid(vault.issue(-1))
    expires, sign = token.split(".")
    for bad in [None, "", "x", f"{int(expires) + 999}.{sign}", f"{expires}.", f"{expires}.é"]:
        assert not vault.valid(bad)
    vault.save_password("other")
    assert not vault.valid(token)
    http.cookies.set(COOKIE, token)
    assert (await http.get("/api/me")).status_code == 401


async def test_password_not_set(http, tmp_path):
    (tmp_path / "password").unlink()
    assert (await http.post("/api/login", json=GOOD)).status_code == 503
