"""DATABASE_URL이 있으면 Supabase(Postgres), 없으면 SQLite를 쓴다.

SQL은 SQLite 표기(?, :name)로 쓰고 Postgres에서는 여기서 바꿔 준다.
"""
import json
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from .config import DATA_DIR, settings

SQLITE_SCHEMA = Path(__file__).with_name("schema.sql")
POSTGRES_SCHEMA = Path(__file__).with_name("schema_postgres.sql")
IntegrityError = (sqlite3.IntegrityError, psycopg.IntegrityError)

_pool: ConnectionPool | None = None


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _to_postgres(sql: str) -> str:
    return re.sub(r"(?<![:\w]):([a-z_]+)", r"%(\1)s", sql.replace("?", "%s"))


class Database:
    """execute()와 트랜잭션(with db:)만 제공하는 얇은 래퍼"""

    def __init__(self, conn, postgres: bool):
        self.conn = conn
        self.postgres = postgres
        self._transaction = None

    def execute(self, sql: str, params=()):
        return self.conn.execute(_to_postgres(sql) if self.postgres else sql, params)

    def __enter__(self):
        self._transaction = self.conn.transaction() if self.postgres else self.conn
        self._transaction.__enter__()
        return self

    def __exit__(self, *error):
        return self._transaction.__exit__(*error)


def _get_pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        _pool = ConnectionPool(
            settings.database_url,
            min_size=1,
            max_size=5,
            timeout=15,
            # prepare_threshold=None: Supabase 트랜잭션 풀러는 prepared statement를 지원하지 않는다
            kwargs={"autocommit": True, "row_factory": dict_row, "prepare_threshold": None},
            check=ConnectionPool.check_connection,
            open=True,
        )
    return _pool


def close_pool() -> None:
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


def get_db():
    if settings.database_url:
        with _get_pool().connection() as conn:
            yield Database(conn, postgres=True)
        return
    conn = sqlite3.connect(settings.db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield Database(conn, postgres=False)
    finally:
        conn.close()


def seed_programs(db: Database) -> int:
    data = json.loads((DATA_DIR / "programs.json").read_text(encoding="utf-8"))
    with db:
        db.execute("DELETE FROM programs")
        for order, program in enumerate(data["programs"]):
            db.execute(
                "INSERT INTO programs (id,name,status,benefit,target,period,deadline,source,sort_order) "
                "VALUES (:id,:name,:status,:benefit,:target,:period,:deadline,:source,:sort_order)",
                {"deadline": None, "source": None, **program, "sort_order": order},
            )
        db.execute(
            "INSERT INTO meta (key, value) VALUES ('asOf', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
            (data["asOf"],),
        )
    return len(data["programs"])


def init_db() -> None:
    session = get_db()
    db = next(session)
    try:
        if db.postgres:
            with db:
                db.conn.execute(POSTGRES_SCHEMA.read_text(encoding="utf-8"))
        else:
            db.conn.executescript(SQLITE_SCHEMA.read_text(encoding="utf-8"))
        if db.execute("SELECT count(*) AS n FROM programs").fetchone()["n"] == 0:
            seed_programs(db)
    finally:
        session.close()
