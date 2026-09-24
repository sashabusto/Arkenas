import os
from contextlib import contextmanager
from pathlib import Path
import pymysql
from pymysql.cursors import DictCursor

from .config import (
    MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DB,
    MYSQL_SSL, MYSQL_SSL_CA, MYSQL_SSL_VERIFY_CERT, MYSQL_SSL_VERIFY_IDENTITY,
)


def _ssl_config():
    if not MYSQL_SSL:
        return None
    cfg = {}
    if MYSQL_SSL_CA and Path(MYSQL_SSL_CA).exists():
        cfg['ca'] = MYSQL_SSL_CA
    # PyMySQL supports these flags through Python's SSLContext only in newer versions.
    # Using the CA file gives certificate verification; hostname verification is handled
    # by the server/certificate layer when available.
    if MYSQL_SSL_VERIFY_CERT:
        cfg['check_hostname'] = bool(MYSQL_SSL_VERIFY_IDENTITY)
    return cfg


@contextmanager
def db_conn():
    conn = pymysql.connect(
        host=MYSQL_HOST,
        port=MYSQL_PORT,
        user=MYSQL_USER,
        password=MYSQL_PASSWORD,
        database=MYSQL_DB,
        cursorclass=DictCursor,
        autocommit=False,
        charset='utf8mb4',
        connect_timeout=15,
        read_timeout=30,
        write_timeout=30,
        ssl=_ssl_config(),
    )
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
