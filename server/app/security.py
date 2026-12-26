"""Хеш пароля, подпись сессии и ограничение попыток входа."""

import hashlib
import hmac
import os
import secrets
import time
from collections import defaultdict, deque
from pathlib import Path

_SCRYPT = {"n": 2**14, "r": 8, "p": 1}


def _write_private(path: Path, value: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(path.name + ".tmp")
    with os.fdopen(os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as file:
        file.write(value)
    temp.replace(path)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}:{hashlib.scrypt(password.encode(), salt=salt, **_SCRYPT).hex()}"


def check_password(password: str, stored: str) -> bool:
    salt, digest = stored.split(":")
    actual = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), **_SCRYPT)
    return hmac.compare_digest(actual, bytes.fromhex(digest))


class Vault:
    """Хеш пароля и ключ подписи лежат файлами с правами 600."""

    def __init__(self, folder: Path) -> None:
        self._password = folder / "password"
        self._key = folder / "key"

    def save_password(self, password: str) -> None:
        _write_private(self._password, hash_password(password))

    def password_hash(self) -> str | None:
        return self._password.read_text().strip() if self._password.exists() else None

    def _sign(self, expires: str) -> str:
        if not self._key.exists():
            _write_private(self._key, secrets.token_hex(32))
        # Хеш пароля входит в подпись: смена пароля закрывает все старые сессии.
        message = f"{expires}|{self.password_hash()}".encode()
        return hmac.new(self._key.read_text().encode(), message, hashlib.sha256).hexdigest()

    def issue(self, seconds: int) -> str:
        expires = str(int(time.time()) + seconds)
        return f"{expires}.{self._sign(expires)}"

    def valid(self, token: str | None) -> bool:
        expires, _, signature = (token or "").partition(".")
        if not (expires.isascii() and expires.isdigit()) or not signature.isascii():
            return False
        if self.password_hash() is None or int(expires) < time.time():
            return False
        return hmac.compare_digest(signature, self._sign(expires))


class Limiter:
    """Не больше limit неудачных попыток за window секунд на один ключ."""

    def __init__(self, limit: int, window: int = 900) -> None:
        self._limit, self._window = limit, window
        self._fails: dict[str, deque[float]] = defaultdict(deque)

    def blocked(self, key: str) -> bool:
        now = time.monotonic()
        for name in [k for k, v in self._fails.items() if not v or v[-1] < now - self._window]:
            del self._fails[name]
        fails = self._fails.get(key)
        while fails and fails[0] < now - self._window:
            fails.popleft()
        return bool(fails) and len(fails) >= self._limit

    def fail(self, key: str) -> None:
        self._fails[key].append(time.monotonic())
