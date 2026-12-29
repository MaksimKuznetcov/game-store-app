import random
import string
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from app import auth, models, schemas
from app.database import SessionLocal, engine, get_db
from app.seed import seed_initial_data


def generate_activation_key() -> str:
    parts = [
        "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
        for _ in range(3)
    ]
    return "-".join(parts)


@asynccontextmanager
async def lifespan(app: FastAPI):
    models.Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="GameStore API",
    description="Тестовый магазин цифровых ключей для игр",
    version="0.3.0",
    lifespan=lifespan,
)


app.mount("/static", StaticFiles(directory="app/static"), name="static")


@app.get("/", include_in_schema=False)
def serve_frontend():
    return FileResponse("app/static/index.html")


@app.get("/profile", include_in_schema=False)
def serve_profile():
    return FileResponse("app/static/profile.html")


@app.get("/admin", include_in_schema=False)
def serve_admin():
    return FileResponse("app/static/admin.html")


@app.get("/topup", include_in_schema=False)
def serve_topup():
    return FileResponse("app/static/topup.html")


@app.get("/health", tags=["System"])
def health_check():
    return {"status": "ok"}


# --- AUTH ---

@app.post("/api/auth/register", response_model=schemas.UserResponse, status_code=201, tags=["Auth"])
def register(user_data: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.username == user_data.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Пользователь с таким именем уже существует")

    new_user = models.User(
        username=user_data.username,
        hashed_password=auth.hash_password(user_data.password),
        balance=0.0,
        is_admin=False,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user


@app.post("/api/auth/login", response_model=schemas.Token, tags=["Auth"])
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный логин или пароль",
        )
    token = auth.create_access_token(data={"sub": user.username})
    return {"access_token": token, "token_type": "bearer"}


@app.get("/api/auth/me", response_model=schemas.UserResponse, tags=["Auth"])
def read_current_user(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


# --- GAMES ---

@app.get("/api/games", response_model=list[schemas.GameResponse], tags=["Games"])
def get_games(
    genre: str | None = Query(default=None),
    platform: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(models.Game)
    if genre:
        query = query.filter(models.Game.genre == genre)
    # БАГ: забыли применить фильтр по platform
    # if platform:
    #     query = query.filter(models.Game.platform == platform)
    if search:
        query = query.filter(models.Game.title.ilike(f"%{search}%"))
    return query.all()


@app.post("/api/games", response_model=schemas.GameResponse, status_code=201, tags=["Games"])
def create_game(
    game_data: schemas.GameCreate,
    db: Session = Depends(get_db),
    _: models.User = Depends(auth.get_current_admin),
):
    existing = db.query(models.Game).filter(models.Game.title == game_data.title).first()
    if existing:
        raise HTTPException(status_code=400, detail="Игра с таким названием уже существует")

    new_game = models.Game(**game_data.model_dump())
    db.add(new_game)
    db.commit()
    db.refresh(new_game)
    return new_game


# --- WALLET & ORDERS ---

@app.post("/api/wallet/topup", response_model=schemas.UserResponse, tags=["Wallet"])
def topup_wallet(
    data: schemas.WalletTopUp,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    current_user.balance = round(current_user.balance + data.amount, 2)
    db.commit()
    db.refresh(current_user)
    return current_user


@app.post("/api/orders/buy", response_model=schemas.OrderResponse, status_code=201, tags=["Orders"])
def buy_game(
    order_data: schemas.PurchaseRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    game = db.query(models.Game).filter(models.Game.id == order_data.game_id).first()
    if not game:
        raise HTTPException(status_code=404, detail="Игра не найдена")

    if game.stock <= 0:
        raise HTTPException(status_code=400, detail="Ключи для этой игры закончились")

    final_price = game.price
    if order_data.promo_code:
        code = order_data.promo_code.strip().upper()
        if code != "SALE20":
            raise HTTPException(status_code=400, detail="Недействительный промокод")
        # БАГ №2: убрана проверка game.price < 1000
        # if game.price < 1000:
        #     raise HTTPException(
        #         status_code=400,
        #         detail="Промокод SALE20 действует только на игры от 1000 руб.",
        #     )
        final_price = round(game.price * 0.8, 2)

    if current_user.balance < final_price:
        raise HTTPException(status_code=400, detail="Недостаточно средств на балансе")

    # БАГ №3: с баланса списывается полная цена без учета скидки
    current_user.balance = round(current_user.balance - game.price, 2)
    game.stock -= 1

    new_order = models.Order(
        user_id=current_user.id,
        game_id=game.id,
        activation_key=generate_activation_key(),
        price_paid=final_price,
    )
    db.add(new_order)
    db.commit()
    db.refresh(new_order)
    return new_order


@app.get("/api/orders/my", response_model=list[schemas.OrderResponse], tags=["Orders"])
def get_my_orders(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    return db.query(models.Order).filter(models.Order.user_id == current_user.id).all()

