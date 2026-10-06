"""One-shot database initializer used by the Docker deployment."""
from app.bootstrap import bootstrap_database
from app.config import AUTO_SEED, MYSQL_DB


if __name__ == "__main__":
    print(f"[Arkenas] DB bootstrap: {MYSQL_DB} (seed={AUTO_SEED})")
    bootstrap_database(seed=AUTO_SEED)
    print("[Arkenas] DB bootstrap OK")
