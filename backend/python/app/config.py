from pathlib import Path
import os
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[3]
load_dotenv(ROOT / '.env')
load_dotenv()

UPLOAD_DIR = Path(os.getenv('UPLOAD_DIR', str(ROOT / 'uploads')))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_UPLOAD_MB = int(os.getenv('MAX_UPLOAD_MB', '5'))
MAX_EVENT_PHOTOS = int(os.getenv('MAX_EVENT_PHOTOS', '6'))
MAX_PROVIDER_PHOTOS = int(os.getenv('MAX_PROVIDER_PHOTOS', '6'))
MAX_SUGGESTION_PHOTOS = int(os.getenv('MAX_SUGGESTION_PHOTOS', '6'))

MYSQL_HOST = os.getenv('MYSQL_HOST', '127.0.0.1')
MYSQL_PORT = int(os.getenv('MYSQL_PORT', '4000'))
MYSQL_USER = os.getenv('MYSQL_USER', 'root')
MYSQL_PASSWORD = os.getenv('MYSQL_PASSWORD', '')
MYSQL_DB = os.getenv('MYSQL_DB', 'arkenas')
MYSQL_SSL = os.getenv('MYSQL_SSL', 'true').lower() in {'1', 'true', 'yes', 'on'}
MYSQL_SSL_VERIFY_CERT = os.getenv('MYSQL_SSL_VERIFY_CERT', 'true').lower() in {'1', 'true', 'yes', 'on'}
MYSQL_SSL_VERIFY_IDENTITY = os.getenv('MYSQL_SSL_VERIFY_IDENTITY', 'true').lower() in {'1', 'true', 'yes', 'on'}
MYSQL_SSL_CA = os.getenv('MYSQL_SSL_CA', '')

JWT_SECRET = os.getenv('JWT_SECRET', 'dev-only-change-me')
JWT_EXPIRE_HOURS = int(os.getenv('JWT_EXPIRE_HOURS', '8'))
