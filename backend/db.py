import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator


DATABASE_PATH = Path(__file__).resolve().parent / "deals.db"


@contextmanager
def _connection() -> Iterator[sqlite3.Connection]:
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def init_db() -> None:
    with _connection() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS deals (
                id TEXT PRIMARY KEY,
                client_name TEXT NOT NULL,
                stage TEXT NOT NULL,
                status TEXT NOT NULL,
                summary TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS call_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                deal_id TEXT NOT NULL REFERENCES deals(id),
                call_number INTEGER NOT NULL,
                transcript TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (deal_id, call_number)
            );
            """
        )


def _dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    return dict(row) if row is not None else None


def list_deals() -> list[dict[str, Any]]:
    with _connection() as connection:
        rows = connection.execute(
            "SELECT id, client_name, stage, status, summary FROM deals ORDER BY client_name"
        ).fetchall()
    return [dict(row) for row in rows]


def get_deal(deal_id: str) -> dict[str, Any] | None:
    with _connection() as connection:
        row = connection.execute(
            "SELECT id, client_name, stage, status, summary FROM deals WHERE id = ?",
            (deal_id,),
        ).fetchone()
    return _dict(row)


def get_timeline(deal_id: str) -> list[dict[str, Any]]:
    with _connection() as connection:
        rows = connection.execute(
            """
            SELECT id, deal_id, call_number, transcript, created_at
            FROM call_logs WHERE deal_id = ?
            ORDER BY call_number, id
            """,
            (deal_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def save_call(
    deal_id: str, transcript: str, call_number: int | None = None
) -> dict[str, Any]:
    with _connection() as connection:
        if call_number is None:
            row = connection.execute(
                "SELECT COALESCE(MAX(call_number), 0) + 1 FROM call_logs WHERE deal_id = ?",
                (deal_id,),
            ).fetchone()
            call_number = int(row[0])
        cursor = connection.execute(
            """
            INSERT INTO call_logs (deal_id, call_number, transcript)
            VALUES (?, ?, ?)
            """,
            (deal_id, call_number, transcript),
        )
        row = connection.execute(
            """
            SELECT id, deal_id, call_number, transcript, created_at
            FROM call_logs WHERE id = ?
            """,
            (cursor.lastrowid,),
        ).fetchone()
    result = _dict(row)
    if result is None:
        raise RuntimeError("The saved call could not be read back from SQLite.")
    return result


def seed_deal(
    deal_id: str, client_name: str, stage: str, status: str, summary: str
) -> None:
    with _connection() as connection:
        connection.execute(
            """
            INSERT INTO deals (id, client_name, stage, status, summary)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                client_name = excluded.client_name,
                stage = excluded.stage,
                status = excluded.status,
                summary = excluded.summary
            """,
            (deal_id, client_name, stage, status, summary),
        )


def seed_call(
    deal_id: str, call_number: int, transcript: str, created_at: str
) -> dict[str, Any]:
    with _connection() as connection:
        connection.execute(
            """
            INSERT INTO call_logs (deal_id, call_number, transcript, created_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(deal_id, call_number) DO UPDATE SET
                transcript = excluded.transcript,
                created_at = excluded.created_at
            """,
            (deal_id, call_number, transcript, created_at),
        )
        row = connection.execute(
            """
            SELECT id, deal_id, call_number, transcript, created_at
            FROM call_logs WHERE deal_id = ? AND call_number = ?
            """,
            (deal_id, call_number),
        ).fetchone()
    result = _dict(row)
    if result is None:
        raise RuntimeError("The seeded call could not be read back from SQLite.")
    return result


def update_deal_outcome(deal_id: str, outcome: str) -> dict[str, Any] | None:
    stage = "Closed Won" if outcome == "Won" else "Closed Lost"
    with _connection() as connection:
        connection.execute(
            "UPDATE deals SET status = ?, stage = ? WHERE id = ?",
            (outcome, stage, deal_id),
        )
        row = connection.execute(
            "SELECT id, client_name, stage, status, summary FROM deals WHERE id = ?",
            (deal_id,),
        ).fetchone()
    return _dict(row)


init_db()
