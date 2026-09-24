from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import os
import secrets
import jwt
from fastapi import Depends, Header, HTTPException

from .config import JWT_SECRET, JWT_EXPIRE_HOURS


def hash_password(password: str) -> str:
    n, r, p, dklen = 16384, 8, 1, 64
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode('utf-8'), salt=salt, n=n, r=r, p=p, dklen=dklen)
    return f'scrypt${n}${r}${p}${salt.hex()}${digest.hex()}'


def verify_password(password: str, encoded: str) -> bool:
    try:
        scheme, n, r, p, salt_hex, digest_hex = encoded.split('$')
        if scheme != 'scrypt':
            return False
        digest = hashlib.scrypt(
            password.encode('utf-8'), salt=bytes.fromhex(salt_hex),
            n=int(n), r=int(r), p=int(p), dklen=len(bytes.fromhex(digest_hex)),
        )
        return hmac.compare_digest(digest.hex(), digest_hex)
    except (ValueError, TypeError):
        return False


def create_token(subject: str, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        'sub': str(subject),
        'role': role,
        'iat': int(now.timestamp()),
        'exp': int((now + timedelta(hours=JWT_EXPIRE_HOURS)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm='HS256')


def current_identity(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith('bearer '):
        raise HTTPException(status_code=401, detail={'field': 'general', 'message': 'Sesión requerida.'})
    token = authorization.split(' ', 1)[1].strip()
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        return payload
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail={'field': 'general', 'message': 'La sesión expiró o no es válida.'})


def require_role(role: str):
    def dep(identity=Depends(current_identity)):
        if identity.get('role') != role:
            raise HTTPException(status_code=403, detail={'field': 'general', 'message': 'No tenés permisos para realizar esta operación.'})
        return identity
    return dep
