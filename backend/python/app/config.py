from pathlib import Path
import os
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[3]
load_dotenv(ROOT / '.env')
load_dotenv()

UPLOAD_DIR = Path(os.getenv('UPLOAD_DIR', str(ROOT / 'uploads')))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

def _env(name: str, default: str = '') -> str:
    # Render/secret inputs can occasionally contain a trailing newline; normalize it.
    return os.getenv(name, default).strip()


MAX_UPLOAD_MB = int(_env('MAX_UPLOAD_MB', '5'))
MAX_EVENT_PHOTOS = int(_env('MAX_EVENT_PHOTOS', '6'))
MAX_PROVIDER_PHOTOS = int(_env('MAX_PROVIDER_PHOTOS', '6'))
MAX_SUGGESTION_PHOTOS = int(_env('MAX_SUGGESTION_PHOTOS', '6'))

MYSQL_HOST = _env('MYSQL_HOST', '127.0.0.1')
MYSQL_PORT = int(_env('MYSQL_PORT', '4000'))
MYSQL_USER = _env('MYSQL_USER', 'root')
MYSQL_PASSWORD = _env('MYSQL_PASSWORD', '')
MYSQL_DB = _env('MYSQL_DB', 'arkenas')
MYSQL_SSL = _env('MYSQL_SSL', 'true').lower() in {'1', 'true', 'yes', 'on'}
MYSQL_SSL_VERIFY_CERT = _env('MYSQL_SSL_VERIFY_CERT', 'true').lower() in {'1', 'true', 'yes', 'on'}
MYSQL_SSL_VERIFY_IDENTITY = _env('MYSQL_SSL_VERIFY_IDENTITY', 'true').lower() in {'1', 'true', 'yes', 'on'}
MYSQL_SSL_CA = _env('MYSQL_SSL_CA', '')

JWT_SECRET = _env('JWT_SECRET', 'dev-only-change-me')
JWT_EXPIRE_HOURS = int(_env('JWT_EXPIRE_HOURS', '8'))
CREATE_DEMO_ACCOUNTS = _env('CREATE_DEMO_ACCOUNTS', 'false').lower() in {'1', 'true', 'yes', 'on'}
