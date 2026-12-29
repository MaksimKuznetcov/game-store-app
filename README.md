# GameStore

Веб-приложение магазина цифровых ключей для игр (FastAPI + PostgreSQL/SQLite + Vanilla JS).\
Проект создан как тестовый стенд для практики API и UI автоматизации.

## Что реализовано

* Регистрация и авторизация пользователей по JWT-токенам (роли `user` и `admin`).
* Каталог игр с поиском по названию и фильтрацией по жанру и платформе.
* Отдельная страница пополнения кошелька с выбором способа оплаты (банковская карта, СБП) и валидацией полей.
* Покупка игр с проверкой остатков, применением промокода `SALE20` (скидка 20% от 1000 руб.) и генерацией уникального ключа активации.
* Личный кабинет с историей заказов, маскированием ключей и копированием в буфер обмена.
* Админ-панель для добавления новых игр в каталог.
* Разметка всех интерактивных элементов атрибутами `data-testid` для UI автотестов.

## Запуск в Docker (PostgreSQL + FastAPI)

Рекомендуемый способ запуска со всеми сервисами:

```bash
docker compose up -d --build
```

Остановить и удалить контейнеры:

```bash
docker compose down
```

## Локальный запуск (SQLite)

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

3. Установите зависимости:
   ```bash
   pip install -r requirements.txt
   ```

4. Запустите сервер:
   ```bash
   uvicorn app.main:app --reload
   ```

После запуска сайт откроется по адресу `http://localhost:8000`, а интерактивная документация API (Swagger) — по адресу `http://localhost:8000/docs`.

При первом старте автоматически создается тестовый аккаунт администратора (`admin` / `admin123`) и наполняется базовый каталог игр.

## Автоматизированное тестирование (CI/CD)

>При каждом пуше в `main` через GitHub Actions автоматически запускаются два набора автотестов с публикацией отчетов на GitHub Pages:

* **API и DB тесты** (`Pytest` + `Requests` + `Pydantic` + `Psycopg`):
   * [Репозиторий: GameStore API & DB Automated Tests](https://github.com/MaksimKuznetcov/game-store-api-tests)
   * [Отчет: Allure Report](https://maksimkuznetcov.github.io/game-store-api-tests/)
* **UI тесты** (`Pytest` + `Playwright`):
   * [Репозиторий: GameStore UI Automated Tests](https://github.com/MaksimKuznetcov/game-store-ui-tests)
   * [Отчет: Allure Report](https://maksimkuznetcov.github.io/game-store-ui-tests/)

## Нагрузочное тестирование

Отдельный проект для проверки производительности под нагрузкой (профили `Load`, `Stress`, `Spike` и проверка гонки данных при покупке ключей):

* **Нагрузочные тесты** (`Python` + `Locust`):
  * [Репозиторий: GameStore Load Tests](https://github.com/MaksimKuznetcov/game-store-load-tests)
  * [Отчет: Locust Load Report](https://maksimkuznetcov.github.io/game-store-load-tests/)

## Версия с багами (`app_buggy`)

Для проверки работы автотестов и генерации наглядных отчётов в проекте есть вторая папка `app_buggy/` с несколькими заложенными багами (в фильтрах, расчёте промокода, списании баланса, валидации карты и копировании ключа). Основная папка `app/` остаётся чистой.

### Запуск локально:

* **Linux / macOS / Git Bash:**
  ```bash
  APP_DIR=app_buggy docker compose up -d --build
  ```
* **Windows (PowerShell):**
  ```powershell
  \$env:APP_DIR="app_buggy"; docker compose up -d --build
  ```
* **Windows (CMD):**
  ```cmd
  set APP_DIR=app_buggy && docker compose up -d --build
  ```

Чтобы вернуть обычный режим, достаточно заново выполнить `docker compose up -d --build`.

### Запуск в GitHub Actions:

Во вкладке Actions репозитория `game-store-app` (или любого из проектов с тестами) можно запустить workflow вручную через Run workflow и выставить галочку `buggy_mode: true`.
