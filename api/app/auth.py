"""Autenticació: comptes amb contrasenya i sessions amb JWT.

- Contrasenyes: es desa només el hash **bcrypt** (cost 12, amb sal pròpia per usuari). bcrypt és
  lent a propòsit (~0,2 s per hash): provar contrasenyes a la força amb una còpia de la BD surt
  car. Mai es desa ni es registra la contrasenya en clar.
- Sessions: en entrar es retorna un **JWT** signat amb HS256 que caduca (`jwt_expire_minutes`).
  L'app l'envia a cada petició (`Authorization: Bearer <token>`). L'API no desa sessions: comprova
  la signatura i la caducitat, i així qualsevol rèplica pot atendre qualsevol petició.
- Força bruta: després de `login_max_failures` intents fallits seguits per a un mateix correu,
  aquest correu queda bloquejat uns minuts (comptador a Redis). Si Redis cau, no es bloqueja.
"""
import logging
import secrets
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt
import redis
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .cache import Cache
from .config import settings
from .db import get_session
from .models import ApiSecret, User

log = logging.getLogger(__name__)

BCRYPT_ROUNDS = 12
ALGORITHM = "HS256"

# Hash d'una contrasenya qualsevol: si el correu no existeix, es compara igualment contra aquest
# perquè la resposta trigui el mateix i no reveli quins correus tenen compte.
_DUMMY_HASH = bcrypt.hashpw(b"no-es-cap-contrasenya", bcrypt.gensalt(BCRYPT_ROUNDS))


# Contrasenyes


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(BCRYPT_ROUNDS)).decode()


def check_password(password: str, password_hash: str | None) -> bool:
    if password_hash is None:
        bcrypt.checkpw(password.encode(), _DUMMY_HASH)
        return False
    return bcrypt.checkpw(password.encode(), password_hash.encode())


# Tokens

_secret_cache: str | None = None


def jwt_secret(session: Session) -> str:
    """La clau de l'entorn (JWT_SECRET) o, si no n'hi ha, la de la BD (creada el primer cop)."""
    global _secret_cache
    if settings.jwt_secret:
        return settings.jwt_secret
    if _secret_cache is None:
        # ON CONFLICT DO NOTHING: si dues rèpliques hi arriben alhora, guanya una i l'altra llegeix.
        session.execute(
            insert(ApiSecret)
            .values(name="jwt", value=secrets.token_urlsafe(48))
            .on_conflict_do_nothing(index_elements=["name"])
        )
        session.commit()
        _secret_cache = session.scalar(select(ApiSecret.value).where(ApiSecret.name == "jwt"))
    return _secret_cache


def create_token(session: Session, user: User, expires_in: timedelta | None = None) -> str:
    now = datetime.now(UTC)
    expires_in = expires_in or timedelta(minutes=settings.jwt_expire_minutes)
    claims = {"sub": str(user.id), "iat": now, "exp": now + expires_in}
    return jwt.encode(claims, jwt_secret(session), algorithm=ALGORITHM)


# Usuari de la petició

_bearer = HTTPBearer(auto_error=False, description="Token de `/auth/login` o `/auth/register`")


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    session: Session = Depends(get_session),
) -> User:
    """Dependència de FastAPI per a les rutes que necessiten sessió."""
    if credentials is None:
        raise _unauthorized("Hace falta iniciar sesión")
    try:
        # algorithms fix: no s'accepta un token que digui "alg: none" ni cap altre algorisme.
        claims = jwt.decode(
            credentials.credentials, jwt_secret(session), algorithms=[ALGORITHM],
            options={"require": ["exp", "sub"]},
        )
    except jwt.ExpiredSignatureError:
        raise _unauthorized("La sesión ha caducado: vuelve a iniciar sesión") from None
    except jwt.InvalidTokenError:
        raise _unauthorized("Sesión no válida") from None
    user = session.get(User, int(claims["sub"]))
    if user is None:  # compte esborrat després de fer el token
        raise _unauthorized("Sesión no válida")
    return user


# Límit d'intents de login (Redis)


def _failures_key(email: str) -> str:
    return f"login-fail:{email}"


def is_locked(cache: Cache, email: str) -> bool:
    try:
        failures = cache.client.get(_failures_key(email))
    except redis.RedisError as exc:
        log.warning("redis no disponible (login): %s", exc)
        return False
    return failures is not None and int(failures) >= settings.login_max_failures


def register_failure(cache: Cache, email: str) -> None:
    try:
        pipe = cache.client.pipeline()
        pipe.incr(_failures_key(email))
        pipe.expire(_failures_key(email), settings.login_lock_seconds)
        pipe.execute()
    except redis.RedisError as exc:
        log.warning("redis no disponible (login): %s", exc)


def clear_failures(cache: Cache, email: str) -> None:
    try:
        cache.client.delete(_failures_key(email))
    except redis.RedisError as exc:
        log.warning("redis no disponible (login): %s", exc)
