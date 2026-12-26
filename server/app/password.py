"""Задать пароль: python -m app.password"""

from getpass import getpass

from .security import Vault
from .settings import Settings

if __name__ == "__main__":
    first = getpass("Новый пароль (при вводе не виден): ")
    if not first:
        raise SystemExit("Пустой пароль нельзя")
    if first != getpass("Ещё раз: "):
        raise SystemExit("Пароли не совпали, ничего не изменено")
    settings = Settings()
    Vault(settings.data_dir).save_password(first)
    print(f"Готово. Логин: {settings.login}")
