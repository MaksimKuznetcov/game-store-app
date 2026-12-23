# GameStore

Веб-приложение магазина цифровых ключей для игр (FastAPI + SQLite + Vanilla JS).
Проект создан как тестовый стенд для практики API и UI автоматизации.

## Что реализовано

* Регистрация и авторизация пользователей по JWT-токенам (роли `user` и `admin`).
* Каталог игр с поиском по названию и фильтрацией по жанру и платформе.
* Виртуальный кошелек с пополнением баланса.
* Покупка игр с проверкой остатков, применением промокода `SALE20` (скидка 20% от 1000 руб.) и генерацией уникального ключа активации.
* Разметка интерфейса атрибутами `data-testid` для стабильных UI-тестов.

## Локальный запуск

1. Клонируйте репозиторий и перейдите в папку проекта:
   ```bash
   git clone https://github.com/MaksimKuznetcov/game-store-app.git
   cd game-store-app
   ```

2. Создайте и активируйте виртуальное окружение:
   * **Windows (Git Bash / MINGW64):**
     ```bash
     py -3.13 -m venv .venv
     source .venv/Scripts/activate
     ```
   * **Windows (PowerShell):**
     ```powershell
     py -3.13 -m venv .venv
     .venv\Scripts\Activate.ps1
     ```
   * **Linux / macOS:**
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. Установите зависимости (из зафиксированного `requirements.txt` или через `pip-tools`):
   ```bash
   pip install -r requirements.txt
   ```

4. Запустите сервер:
   ```bash
   uvicorn app.main:app --reload
   ```

После запуска сайт откроется по адресу `http://localhost:8000`, а интерактивная документация API (Swagger) — по адресу `http://localhost:8000/docs`.

При первом старте автоматически создается тестовый аккаунт администратора (`admin` / `admin123`) и наполняется базовый каталог игр.

## Запуск в Docker

```bash
docker compose up -d --build
```

Остановить и удалить контейнер:

```bash
docker compose down
```