from fastapi import FastAPI

from app import models
from app.database import engine

models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="GameStore API",
    description="Тестовый магазин цифровых ключей для игр",
    version="0.1.0",
)


@app.get("/health", tags=["System"])
def health_check():
    return {"status": "ok"}
