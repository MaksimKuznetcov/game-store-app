from sqlalchemy.orm import Session
from app import models
from app.auth import hash_password


def seed_initial_data(db: Session) -> None:
    if not db.query(models.User).filter(models.User.username == "admin").first():
        admin = models.User(
            username="admin",
            hashed_password=hash_password("admin123"),
            balance=10000.0,
            is_admin=True,
        )
        db.add(admin)

    if db.query(models.Game).count() == 0:
        sample_games = [
            models.Game(title="Cyberpunk 2077", genre="RPG", platform="PC", price=1999.0, stock=15),
            models.Game(title="The Witcher 3: Wild Hunt", genre="RPG", platform="PC", price=899.0, stock=25),
            models.Game(title="God of War Ragnarok", genre="Action", platform="PS5", price=3499.0, stock=8),
            models.Game(title="Hollow Knight", genre="Indie", platform="PC", price=499.0, stock=30),
            models.Game(title="Red Dead Redemption 2", genre="Action", platform="PC", price=2499.0, stock=12),
            models.Game(title="Hades II", genre="Indie", platform="PC", price=1100.0, stock=5),
        ]
        db.add_all(sample_games)

    db.commit()
