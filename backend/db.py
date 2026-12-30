import os
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path
from typing import Any, Optional, Sequence

BACKEND_DIR = Path(__file__).resolve().parent
ROOT_DIR = BACKEND_DIR.parent
LOCAL_DB_PATH = ROOT_DIR / "database" / "magnus.db"
TMP_DB_PATH = Path("/tmp/magnus.db")

_db_initialized = False


def get_postgres_url() -> Optional[str]:
    url = (
        os.getenv("DATABASE_URL")
        or os.getenv("POSTGRES_URL")
        or os.getenv("POSTGRES_PRISMA_URL")
        or ""
    ).strip()
    if not url:
        return None
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://") :]
    return url


def is_vercel_runtime() -> bool:
    return bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENV"))


def get_storage_mode() -> str:
    if get_postgres_url():
        return "postgres"
    if is_vercel_runtime():
        return "ephemeral-tmp-sqlite"
    return "local-sqlite"


def get_sqlite_path() -> Path:
    custom = (os.getenv("SQLITE_DB_PATH") or "").strip()
    if custom:
        return Path(custom)
    if is_vercel_runtime():
        return TMP_DB_PATH
    return LOCAL_DB_PATH


def _get_sqlite_conn() -> sqlite3.Connection:
    db_path = get_sqlite_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn


def _get_pg_conn():
    pg_url = get_postgres_url()
    if not pg_url:
        raise RuntimeError("DATABASE_URL is not configured.")
    try:
        import psycopg
        from psycopg.rows import dict_row
    except ImportError as exc:
        raise RuntimeError(
            "psycopg is required for PostgreSQL. Install psycopg[binary]."
        ) from exc
    return psycopg.connect(pg_url, row_factory=dict_row)


def _to_pg_sql(sql: str) -> str:
    return sql.replace("?", "%s")


def ensure_db() -> None:
    global _db_initialized
    if _db_initialized:
        return

    pg_url = get_postgres_url()
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M")

    if pg_url:
        with _get_pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    CREATE TABLE IF NOT EXISTS users (
                        id SERIAL PRIMARY KEY,
                        name TEXT NOT NULL,
                        grade_level TEXT NOT NULL DEFAULT 'High School (Grades 9-10)',
                        preferred_language TEXT NOT NULL DEFAULT 'English',
                        created_at TEXT NOT NULL
                    )
                    """
                )
                cur.execute(
                    """
                    CREATE TABLE IF NOT EXISTS conversations (
                        id SERIAL PRIMARY KEY,
                        user_id INTEGER NOT NULL DEFAULT 1,
                        question TEXT NOT NULL,
                        answer TEXT NOT NULL,
                        grade_level TEXT NOT NULL,
                        subject TEXT NOT NULL,
                        language TEXT NOT NULL DEFAULT 'English',
                        has_image INTEGER NOT NULL DEFAULT 0,
                        created_at TEXT NOT NULL
                    )
                    """
                )
                cur.execute("SELECT COUNT(*) AS cnt FROM users")
                row = cur.fetchone()
                if not row or row["cnt"] == 0:
                    cur.execute(
                        """
                        INSERT INTO users (name, grade_level, preferred_language, created_at)
                        VALUES (%s, %s, %s, %s)
                        """,
                        ("Guest", "High School (Grades 9-10)", "English", now_str),
                    )
            conn.commit()
    else:
        with closing(_get_sqlite_conn()) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    grade_level TEXT NOT NULL DEFAULT 'High School (Grades 9-10)',
                    preferred_language TEXT NOT NULL DEFAULT 'English',
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS conversations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL DEFAULT 1,
                    question TEXT NOT NULL,
                    answer TEXT NOT NULL,
                    grade_level TEXT NOT NULL,
                    subject TEXT NOT NULL,
                    language TEXT NOT NULL DEFAULT 'English',
                    has_image INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                )
                """
            )
            for alter_sql in (
                "ALTER TABLE conversations ADD COLUMN language TEXT NOT NULL DEFAULT 'English'",
                "ALTER TABLE conversations ADD COLUMN has_image INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE conversations ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1",
            ):
                try:
                    conn.execute(alter_sql)
                except sqlite3.OperationalError:
                    pass

            count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            if count == 0:
                conn.execute(
                    """
                    INSERT INTO users (name, grade_level, preferred_language, created_at)
                    VALUES (?, ?, ?, ?)
                    """,
                    ("Guest", "High School (Grades 9-10)", "English", now_str),
                )
            conn.commit()

    _db_initialized = True


def db_query_all(sql: str, params: Sequence[Any] = ()) -> list[dict[str, Any]]:
    ensure_db()
    if get_postgres_url():
        with _get_pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(_to_pg_sql(sql), tuple(params))
                return [dict(r) for r in cur.fetchall()]
    with closing(_get_sqlite_conn()) as conn:
        rows = conn.execute(sql, tuple(params)).fetchall()
        return [dict(r) for r in rows]


def db_query_one(sql: str, params: Sequence[Any] = ()) -> Optional[dict[str, Any]]:
    ensure_db()
    if get_postgres_url():
        with _get_pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(_to_pg_sql(sql), tuple(params))
                row = cur.fetchone()
                return dict(row) if row else None
    with closing(_get_sqlite_conn()) as conn:
        row = conn.execute(sql, tuple(params)).fetchone()
        return dict(row) if row else None


def db_execute(
    sql: str, params: Sequence[Any] = (), returning_id: bool = False
) -> Optional[int]:
    ensure_db()
    if get_postgres_url():
        pg_sql = _to_pg_sql(sql).strip().rstrip(";")
        if returning_id and "returning " not in pg_sql.lower():
            pg_sql = f"{pg_sql} RETURNING id"
        with _get_pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(pg_sql, tuple(params))
                new_id = None
                if returning_id:
                    row = cur.fetchone()
                    new_id = row["id"] if row else None
            conn.commit()
            return new_id

    with closing(_get_sqlite_conn()) as conn:
        cur = conn.execute(sql, tuple(params))
        conn.commit()
        return cur.lastrowid if returning_id else None
