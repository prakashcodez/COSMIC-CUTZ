"""Small, local SQLite store for projects, clips, jobs, exports, and preferences."""

from __future__ import annotations

import json
import sqlite3
import threading
from pathlib import Path

LOCK = threading.RLock()
DB_PATH: Path | None = None


def configure(path: Path) -> None:
    global DB_PATH
    DB_PATH = path
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with connect() as con:
        con.executescript(
            """
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS projects (
              id TEXT PRIMARY KEY, title TEXT NOT NULL, source_name TEXT NOT NULL,
              source_path TEXT, thumb_name TEXT, source_kind TEXT NOT NULL DEFAULT 'file',
              duration REAL NOT NULL DEFAULT 0, width INTEGER NOT NULL DEFAULT 0,
              height INTEGER NOT NULL DEFAULT 0, fps REAL NOT NULL DEFAULT 0,
              codec TEXT NOT NULL DEFAULT '', bytes INTEGER NOT NULL DEFAULT 0,
              waveform_json TEXT NOT NULL DEFAULT '[]',
              state TEXT NOT NULL DEFAULT 'ready', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS clips (
              id TEXT PRIMARY KEY, project_id TEXT NOT NULL, title TEXT NOT NULL,
              start REAL NOT NULL, end REAL NOT NULL, transcript TEXT NOT NULL DEFAULT '',
              category TEXT NOT NULL DEFAULT 'Moment', reason TEXT NOT NULL DEFAULT '',
              score INTEGER NOT NULL DEFAULT 0, thumbnail_name TEXT NOT NULL DEFAULT '',
              decision TEXT NOT NULL DEFAULT 'suggested', edit_json TEXT NOT NULL DEFAULT '{}',
              created_at TEXT NOT NULL, FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS clips_by_project ON clips(project_id, start);
            CREATE TABLE IF NOT EXISTS jobs (
              id TEXT PRIMARY KEY, project_id TEXT, kind TEXT NOT NULL, state TEXT NOT NULL,
              stage TEXT NOT NULL DEFAULT '', progress REAL NOT NULL DEFAULT 0,
              error TEXT NOT NULL DEFAULT '', payload_json TEXT NOT NULL DEFAULT '{}',
              created_at TEXT NOT NULL, updated_at TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS jobs_by_project ON jobs(project_id, created_at DESC);
            CREATE TABLE IF NOT EXISTS exports (
              id TEXT PRIMARY KEY, job_id TEXT NOT NULL, project_id TEXT NOT NULL,
              clip_id TEXT NOT NULL, path TEXT NOT NULL DEFAULT '', status TEXT NOT NULL,
              progress REAL NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT '',
              created_at TEXT NOT NULL, FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
            );
            CREATE TABLE IF NOT EXISTS settings (
              key TEXT PRIMARY KEY, value_json TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS live_sessions (
              id TEXT PRIMARY KEY, name TEXT NOT NULL, input_url TEXT NOT NULL,
              state TEXT NOT NULL, started_at TEXT NOT NULL, error TEXT NOT NULL DEFAULT '',
              buffer_limit_bytes INTEGER NOT NULL, events_json TEXT NOT NULL DEFAULT '[]',
              source_type TEXT NOT NULL DEFAULT 'rtmp', window_seconds INTEGER NOT NULL DEFAULT 0,
              capture_path TEXT NOT NULL DEFAULT '', project_id TEXT NOT NULL DEFAULT '',
              analysis_job_id TEXT NOT NULL DEFAULT '', status_message TEXT NOT NULL DEFAULT ''
            );
            """
        )
        columns = {row["name"] for row in con.execute("PRAGMA table_info(projects)").fetchall()}
        if "waveform_json" not in columns:
            con.execute("ALTER TABLE projects ADD COLUMN waveform_json TEXT NOT NULL DEFAULT '[]'")
        live_columns = {row["name"] for row in con.execute("PRAGMA table_info(live_sessions)").fetchall()}
        for name, definition in (
            ("source_type", "TEXT NOT NULL DEFAULT 'rtmp'"),
            ("window_seconds", "INTEGER NOT NULL DEFAULT 0"),
            ("capture_path", "TEXT NOT NULL DEFAULT ''"),
            ("project_id", "TEXT NOT NULL DEFAULT ''"),
            ("analysis_job_id", "TEXT NOT NULL DEFAULT ''"),
            ("status_message", "TEXT NOT NULL DEFAULT ''"),
        ):
            if name not in live_columns:
                con.execute(f"ALTER TABLE live_sessions ADD COLUMN {name} {definition}")


def connect() -> sqlite3.Connection:
    if DB_PATH is None:
        raise RuntimeError("Database has not been configured")
    con = sqlite3.connect(DB_PATH, timeout=30)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    return con


def settings() -> dict:
    with connect() as con:
        rows = con.execute("SELECT key, value_json FROM settings").fetchall()
    return {row["key"]: json.loads(row["value_json"]) for row in rows}


def save_settings(values: dict) -> dict:
    with LOCK, connect() as con:
        for key, value in values.items():
            con.execute(
                "INSERT INTO settings(key,value_json) VALUES(?,?) "
                "ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json",
                (key, json.dumps(value)),
            )
    return settings()


def get_project(project_id: str):
    with connect() as con:
        return con.execute("SELECT * FROM projects WHERE id=?", (project_id,)).fetchone()


def get_clip(clip_id: str):
    with connect() as con:
        return con.execute("SELECT * FROM clips WHERE id=?", (clip_id,)).fetchone()


def get_job(job_id: str):
    with connect() as con:
        return con.execute("SELECT * FROM jobs WHERE id=?", (job_id,)).fetchone()


def project_clips(project_id: str):
    with connect() as con:
        return con.execute("SELECT * FROM clips WHERE project_id=? ORDER BY start", (project_id,)).fetchall()


def clip_dict(row: sqlite3.Row) -> dict:
    value = dict(row)
    value["edit"] = json.loads(value.pop("edit_json", "{}"))
    value["duration"] = max(0.0, value["end"] - value["start"])
    return value


def job_dict(row: sqlite3.Row) -> dict:
    value = dict(row)
    value["payload"] = json.loads(value.pop("payload_json", "{}"))
    return value


def project_dict(row: sqlite3.Row, *, include_source=False) -> dict:
    value = dict(row)
    value["thumbnail_url"] = f"/api/projects/{value['id']}/thumbnail" if value.get("thumb_name") else ""
    value["source_url"] = f"/api/projects/{value['id']}/source" if value.get("source_path") else ""
    value.pop("thumb_name", None)
    value.pop("waveform_json", None)
    if not include_source:
        value.pop("source_path", None)
    return value

