from pathlib import Path

from .config import MYSQL_DB
from .db import connect

PROJECT_ROOT = Path(__file__).resolve().parents[3]
SCHEMA_PATH = PROJECT_ROOT / "database" / "schema.sql"
SEED_PATH = PROJECT_ROOT / "database" / "seed.sql"


def _execute_file(conn, path: Path) -> None:
    sql = path.read_text(encoding="utf-8")
    # The project SQL files do not contain semicolons inside quoted strings,
    # so a simple split is enough and keeps the deploy image dependency-free.
    for statement in sql.split(";"):
        cleaned = statement.strip()
        if not cleaned:
            continue
        conn.cursor().execute(cleaned)


def bootstrap_database(seed: bool = False) -> None:
    # Connect without selecting a database so the bootstrap can create it.
    conn = connect("")
    try:
        cur = conn.cursor()
        cur.execute(f"CREATE DATABASE IF NOT EXISTS `{MYSQL_DB}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
        conn.commit()
    finally:
        conn.close()

    conn = connect(MYSQL_DB)
    try:
        _execute_file(conn, SCHEMA_PATH)
        if seed:
            cur = conn.cursor()
            cur.execute(
                "CREATE TABLE IF NOT EXISTS SistemaConfig ("
                "Clave VARCHAR(80) NOT NULL PRIMARY KEY, "
                "Valor VARCHAR(255) NULL, "
                "Fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP"
                ") ENGINE=InnoDB"
            )
            cur.execute("SELECT Valor FROM SistemaConfig WHERE Clave='seed_v1'")
            already_seeded = cur.fetchone() is not None
            if not already_seeded:
                _execute_file(conn, SEED_PATH)
                cur.execute(
                    "INSERT INTO SistemaConfig (Clave,Valor) VALUES ('seed_v1','ok')"
                )
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
