from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, StrictFloat, StrictInt


class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=4, max_length=100)


class UserResponse(BaseModel):
    id: int
    username: str
    balance: float
    is_admin: bool

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class GameCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=100)
    genre: str = Field(..., min_length=2, max_length=50)
    platform: str = Field(default="PC", max_length=30)
    price: float = Field(..., gt=0)
    stock: int = Field(default=10, ge=0)


class GameResponse(BaseModel):
    id: int
    title: str
    genre: str
    platform: str
    price: float
    stock: int

    model_config = ConfigDict(from_attributes=True)


class PurchaseRequest(BaseModel):
    game_id: int
    promo_code: str | None = None


class OrderResponse(BaseModel):
    id: int
    game_id: int
    activation_key: str
    price_paid: float
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class WalletTopUp(BaseModel):
    amount: StrictFloat | StrictInt = Field(..., gt=0, le=50000)
