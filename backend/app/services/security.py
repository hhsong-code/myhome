import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import HTTPException

from ..config import settings
from ..db import Database

_hasher = PasswordHasher()
_events: dict[str, deque] = defaultdict(deque)


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(hashed: str, password: str) -> bool:
    try:
        return _hasher.verify(hashed, password)
    except VerifyMismatchError:
        return False


def ip_hash(conn: Database, ip: str) -> str:
    secret = settings.ip_hash_secret
    if not secret:
        # 환경 변수가 없으면 한 번 만들어 DB에 둔다
        with conn:
            conn.execute("INSERT INTO meta (key, value) VALUES ('ipSecret', ?) ON CONFLICT (key) DO NOTHING", (secrets.token_hex(32),))
        secret = conn.execute("SELECT value FROM meta WHERE key='ipSecret'").fetchone()["value"]
    return hmac.new(secret.encode(), ip.encode(), hashlib.sha256).hexdigest()


def _recent(key: str, window: int) -> deque:
    events = _events[key]
    while events and events[0] <= time.monotonic() - window:
        events.popleft()
    return events


def check_limit(key: str, limit: int, window: int) -> None:
    if len(_recent(key, window)) >= limit:
        raise HTTPException(429, "요청이 너무 많습니다. 잠시 뒤에 다시 시도하세요.")


def record(key: str) -> None:
    _events[key].append(time.monotonic())


def reset_limits() -> None:
    _events.clear()
