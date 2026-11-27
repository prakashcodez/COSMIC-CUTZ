"""Loopback-only local service used by the Cosmic Cutz React app."""

from __future__ import annotations

import asyncio
import ctypes
import importlib.util
import json
import math
import os
import re
import shutil
import signal
import subprocess
import sys
import threading
import time
import uuid
from contextlib import asynccontextmanager
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

import numpy as np
import soundfile as sf
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from pydantic import BaseModel, Field

from . import database as db
from . import media

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("COSMIC_CUTZ_DATA") or (
    Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData" / "Local")) / "CosmicCutz"
)).expanduser().resolve()
PROJECTS_DIR = DATA_DIR / "projects"
OUTPUT_DIR = DATA_DIR / "exports"
TEMP_DIR = DATA_DIR / "temp"
LIVE_DIR = DATA_DIR / "live"
MAX_UPLOAD_BYTES = int(os.environ.get("COSMIC_CUTZ_MAX_UPLOAD_GB", "20")) * 1024**3
DATA_DIR.mkdir(parents=True, exist_ok=True)
PROJECTS_DIR.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
TEMP_DIR.mkdir(parents=True, exist_ok=True)

# PeakCut's ASR modules use this folder for the separately downloaded model.
os.environ.setdefault("PEAKCUT_DATA", str(DATA_DIR / "speech-engine"))
os.environ.setdefault("PEAKCUT_ASR_THREADS", str(min(4, max(2, (os.cpu_count() or 4) - 2))))
from .upstream.peakcut.studio import config as asr_config  # noqa: E402
from .upstream.peakcut.studio import fetch_model, transcribe  # noqa: E402

db.configure(DATA_DIR / "cosmic-cutz.sqlite3")
HEAVY_WORK = ThreadPoolExecutor(max_workers=1, thread_name_prefix="cosmic-media")
LIVE_ANALYSIS = ThreadPoolExecutor(max_workers=1, thread_name_prefix="cosmic-live-analysis")
ASR_LOCK = threading.Lock()
JOB_CANCEL: dict[str, threading.Event] = {}
JOB_PAUSE: dict[str, threading.Event] = {}
ACTIVE_PROCESS: dict[str, subprocess.Popen] = {}
LIVE_PROCESS: subprocess.Popen | None = None
LIVE_LOCK = threading.RLock()
LIVE_STATE: dict | None = None
LIVE_DIR.mkdir(parents=True, exist_ok=True)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _project_dir(project_id: str) -> Path:
    if not re.fullmatch(r"[a-f0-9-]{36}", project_id or ""):
        raise HTTPException(404, "Project not found")
    path = (PROJECTS_DIR / project_id).resolve()
    if not path.is_relative_to(PROJECTS_DIR.resolve()):
        raise HTTPException(404, "Project not found")
    return path


def _safe_filename(name: str) -> str:
    name = Path((name or "video").replace("\\", "/")).name
    name = re.sub(r"[^\w.() -]+", "_", name, flags=re.UNICODE).strip(" .")
    return (name or "video")[:140]


def _create_job(project_id: str | None, kind: str, payload: dict | None = None) -> str:
    job_id, now = str(uuid.uuid4()), utc_now()
    with db.LOCK, db.connect() as con:
        con.execute(
            "INSERT INTO jobs(id,project_id,kind,state,stage,progress,payload_json,created_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?,?,?)",
            (job_id, project_id, kind, "queued", "Waiting for the local media worker", 0, json.dumps(payload or {}), now, now),
        )
    JOB_CANCEL[job_id] = threading.Event()
    JOB_PAUSE[job_id] = threading.Event()
    return job_id


def _update_job(job_id: str, *, state=None, stage=None, progress=None, error=None, payload=None):
    fields, values = [], []
    for key, value in (("state", state), ("stage", stage), ("progress", progress), ("error", error)):
        if value is not None:
            fields.append(f"{key}=?")
            values.append(value)
    if payload is not None:
        fields.append("payload_json=?")
        values.append(json.dumps(payload))
    fields.append("updated_at=?")
    values.extend([utc_now(), job_id])
    with db.LOCK, db.connect() as con:
        con.execute(f"UPDATE jobs SET {','.join(fields)} WHERE id=?", values)


def _check_cancel(job_id: str):
    if JOB_CANCEL.get(job_id, threading.Event()).is_set():
        raise InterruptedError("Cancelled by the user.")


def _project_summary(project_id: str) -> dict:
    row = db.get_project(project_id)
    if not row:
        raise HTTPException(404, "Project not found")
    item = db.project_dict(row)
    with db.connect() as con:
        item["clip_count"] = con.execute("SELECT count(*) FROM clips WHERE project_id=?", (project_id,)).fetchone()[0]
        item["export_count"] = con.execute(
            "SELECT count(*) FROM exports WHERE project_id=? AND status='completed'", (project_id,)
        ).fetchone()[0]
    item["duration_label"] = timecode(item["duration"])
    item["source_resolution"] = f"{item['width']} × {item['height']}" if item["width"] else "Not inspected yet"
    return item


def timecode(seconds: float, frames=False) -> str:
    total = max(0, int(seconds))
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    return f"{h:02d}:{m:02d}:{s:02d}" if h else f"{m:02d}:{s:02d}"


def _make_project(title: str, source_name: str, source_path: Path, source_kind: str, info: dict, project_id: str | None = None) -> str:
    project_id, now = project_id or str(uuid.uuid4()), utc_now()
    project_dir = _project_dir(project_id)
    (project_dir / "previews").mkdir(parents=True, exist_ok=True)
    thumbnail_name = "source.jpg"
    media.make_thumbnail(source_path, project_dir / "previews" / thumbnail_name, min(8.0, info["duration"] * 0.3))
    with db.LOCK, db.connect() as con:
        con.execute(
            "INSERT INTO projects(id,title,source_name,source_path,thumb_name,source_kind,duration,width,height,fps,codec,bytes,state,created_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (project_id, title[:160], source_name, str(source_path.resolve()), thumbnail_name, source_kind,
             info["duration"], info["width"], info["height"], info["fps"], info["codec"], info["size"],
             "ready", now, now),
        )
    return project_id


def _add_clip(project_id: str, data: dict, default_aspect: str = "9:16"):
    clip_id, now = str(uuid.uuid4()), utc_now()
    default_edit = {
        "start": round(float(data["start"]), 2), "end": round(float(data["end"]), 2),
        "aspect": default_aspect if default_aspect in {"9:16", "16:9", "1:1", "Source"} else "9:16",
        "fit": "Fill", "zoom": 100, "x": 50, "y": 50, "audio": True, "cuts": data.get("cuts", []),
    }
    with db.LOCK, db.connect() as con:
        con.execute(
            "INSERT INTO clips(id,project_id,title,start,end,transcript,category,reason,score,thumbnail_name,decision,edit_json,created_at) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (clip_id, project_id, data["title"][:100], data["start"], data["end"], data.get("text", "")[:1600],
             data.get("category", "Moment"), data.get("reason", "")[:400], int(data.get("score", 75)), data.get("thumbnail_name", ""),
             "suggested", json.dumps(default_edit), now),
        )
    return clip_id


def _source_path(project_id: str) -> Path:
    project = db.get_project(project_id)
    if not project or not project["source_path"]:
        raise HTTPException(404, "Source video is not available for this project")
    source = Path(project["source_path"]).resolve()
    if not source.is_file():
        raise HTTPException(404, "The project source file is missing")
    return source


def _file_response(path: Path, range_header: str | None, media_type: str):
    size = path.stat().st_size
    headers = {"Accept-Ranges": "bytes", "Cache-Control": "no-store"}
    if not range_header:
        headers["Content-Length"] = str(size)
        return FileResponse(path, media_type=media_type, headers=headers)
    match = re.fullmatch(r"bytes=(\d*)-(\d*)", range_header.strip())
    if not match:
        return Response(status_code=416, headers={"Content-Range": f"bytes */{size}"})
    first = int(match.group(1) or 0)
    last = int(match.group(2) or size - 1)
    if first >= size or last < first:
        return Response(status_code=416, headers={"Content-Range": f"bytes */{size}"})
    last = min(last, size - 1)

    def read_range():
        with path.open("rb") as stream:
            stream.seek(first)
            remaining = last - first + 1
            while remaining:
                block = stream.read(min(1024 * 1024, remaining))
                if not block:
                    break
                remaining -= len(block)
                yield block

    headers.update({"Content-Length": str(last - first + 1), "Content-Range": f"bytes {first}-{last}/{size}"})
    return StreamingResponse(read_range(), status_code=206, media_type=media_type, headers=headers)


def _audio_energy(wav_path: Path, duration: float) -> np.ndarray:
    # Read one second at a time so a multi-hour source never occupies the laptop's RAM at once.
    levels = []
    with sf.SoundFile(str(wav_path)) as wav:
        for _ in range(max(1, math.ceil(duration))):
            block = wav.read(16000, dtype="int16", always_2d=False)
            if len(block) == 0:
                break
            values = block.astype(np.float32) / 32768.0
            rms = math.sqrt(float(np.mean(values * values)) + 1e-10)
            levels.append(20 * math.log10(max(rms, 1e-6)))
    return np.asarray(levels, dtype=np.float32)


def _prepare_model(job_id: str):
    if fetch_model.ready():
        return
    _update_job(job_id, stage="Downloading local speech model (one time, about 480 MB)", progress=0.04)
    outcome: list[BaseException | None] = [None]

    def download():
        try:
            fetch_model.ensure()
        except BaseException as exc:  # passed back to the media worker thread
            outcome[0] = exc

    worker = threading.Thread(target=download, name="cosmic-model-setup", daemon=True)
    worker.start()
    last = -1
    while worker.is_alive():
        percent = int(fetch_model.state.get("percent", 0))
        if percent != last:
            _update_job(job_id, stage=f"Downloading local speech model · {percent}%", progress=0.04 + 0.12 * percent / 100)
            last = percent
        time.sleep(0.4)
    worker.join()
    if outcome[0]:
        raise RuntimeError(str(outcome[0]))


def _analyse(job_id: str, project_id: str, options: dict):
    try:
        _update_job(job_id, state="running", stage="Inspecting source", progress=0.01)
        _check_cancel(job_id)
        source = _source_path(project_id)
        info = media.inspect(source)
        with db.LOCK, db.connect() as con:
            con.execute(
                "UPDATE projects SET duration=?,width=?,height=?,fps=?,codec=?,bytes=?,state='analysing',updated_at=? WHERE id=?",
                (info["duration"], info["width"], info["height"], info["fps"], info["codec"], info["size"], utc_now(), project_id),
            )
        _update_job(job_id, stage="Analyzing audio features & timeline", progress=0.03)
        work = _project_dir(project_id) / "work"
        work.mkdir(parents=True, exist_ok=True)
        from . import evidence
        timeline = evidence.load_audio_timeline(source, work)
        wav_path = work / "analysis-audio.wav"
        media.run([
            media.command_path("ffmpeg") or "ffmpeg", "-y", "-hide_banner", "-nostdin", "-loglevel", "error",
            "-i", str(source), "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(wav_path),
        ], timeout=max(600, min(14400, int(info["duration"] * 2.5))))
        _check_cancel(job_id)
        energy = timeline.rms if (timeline and len(timeline.rms) > 0) else _audio_energy(wav_path, info["duration"])
        waveform = json.dumps(np.round(energy[::5], 1).tolist())
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE projects SET waveform_json=? WHERE id=?", (waveform, project_id))
        _prepare_model(job_id)
        _update_job(job_id, stage="Transcribing speech locally", progress=0.18)
        words: list[dict] = []
        chunk_seconds = 10 * 60
        with ASR_LOCK:
            with sf.SoundFile(str(wav_path)) as wav:
                total_frames = len(wav)
                starts = list(range(0, total_frames, chunk_seconds * 16000))
                for chunk_index, frame_start in enumerate(starts):
                    _check_cancel(job_id)
                    frames = min(chunk_seconds * 16000, total_frames - frame_start)
                    wav.seek(frame_start)
                    audio_chunk = wav.read(frames, dtype="int16", always_2d=False)
                    offset = frame_start / 16000

                    def report_chunk(progress, base=chunk_index):
                        total = max(1, len(starts))
                        value = 0.18 + 0.55 * min(1.0, (base + progress) / total)
                        _update_job(job_id, stage=f"Transcribing speech · part {base + 1} of {total}", progress=value)

                    local_words = transcribe.transcribe(audio_chunk, on_progress=report_chunk)
                    words.extend({**word, "s": round(float(word["s"]) + offset, 2),
                                  "e": round(float(word["e"]) + offset, 2)} for word in local_words)
                    del audio_chunk, local_words
        _check_cancel(job_id)
        _update_job(job_id, stage="Checking scene changes", progress=0.76)
        scenes = media.scene_times(source, info["duration"], lambda: _check_cancel(job_id))
        _update_job(job_id, stage="Ranking continuous moments", progress=0.86)
        max_clips = max(1, min(50, int(options.get("max_clips", 30))))
        min_length = max(8, min(60, int(options.get("min_seconds", 15))))
        max_length = max(min_length, min(90, int(options.get("max_seconds", 60))))
        candidates = media.find_candidates(
            words, energy, scenes, info["duration"], max_clips, min_length, max_length,
            options.get("pause_mode", "Gentle"), timeline=timeline,
        )
        _check_cancel(job_id)
        previews = _project_dir(project_id) / "previews"
        for row in db.project_clips(project_id):
            thumb = db.clip_dict(row).get("thumbnail_name", "")
            if thumb:
                media.stream_thumbnail(_project_dir(project_id), thumb).unlink(missing_ok=True)
        with db.LOCK, db.connect() as con:
            con.execute("DELETE FROM clips WHERE project_id=?", (project_id,))
        for index, candidate in enumerate(candidates, start=1):
            _check_cancel(job_id)
            thumb_name = f"clip-{uuid.uuid4().hex[:10]}.jpg"
            media.make_thumbnail(source, previews / thumb_name, candidate["start"] + min(2.0, (candidate["end"] - candidate["start"]) * 0.25))
            candidate["thumbnail_name"] = thumb_name
            clip_id = _add_clip(project_id, candidate, options.get("aspect", "9:16"))
            candidate["id"] = clip_id
            _update_job(job_id, stage=f"Preparing real frame previews · {index} of {len(candidates)}", progress=0.88 + 0.1 * index / max(1, len(candidates)))
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE projects SET state='ready',updated_at=? WHERE id=?", (utc_now(), project_id))
        _update_job(job_id, state="completed", stage=f"Analysis complete · {len(candidates)} review moments", progress=1.0,
                    payload={"candidate_count": len(candidates), "transcript_words": len(words), "scene_changes": len(scenes),
                             "ranking": "Local transcript, audio energy, and sampled scene changes; heuristic review aid."})
    except InterruptedError:
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE projects SET state='ready',updated_at=? WHERE id=?", (utc_now(), project_id))
        _update_job(job_id, state="cancelled", stage="Analysis cancelled", error="", progress=0)
    except Exception as exc:
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE projects SET state='error',updated_at=? WHERE id=?", (utc_now(), project_id))
        _update_job(job_id, state="failed", stage="Analysis needs attention", error=str(exc)[-1000:])


class AnalyseOptions(BaseModel):
    max_clips: int = Field(default=30, ge=1, le=50)
    min_seconds: int = Field(default=15, ge=8, le=60)
    max_seconds: int = Field(default=60, ge=15, le=90)
    pause_mode: str = Field(default="Gentle")
    aspect: str = "9:16"


class PauseCut(BaseModel):
    start: float = Field(ge=0)
    end: float = Field(gt=0)


class CreateClipRequest(BaseModel):
    title: str = "Clip"
    start: float = Field(ge=0)
    end: float = Field(gt=0)
    aspect: str = "9:16"
    category: str = "Moment"
    reason: str = "Manual continuous interval"


class ClipEdit(BaseModel):
    start: float | None = None
    end: float | None = None
    aspect: str = "9:16"
    custom_w: int = 1080
    custom_h: int = 1920
    fit: str = "Fill"
    zoom: float = 100
    x: float = 50
    y: float = 50
    audio: bool = True
    cuts: list[PauseCut] | None = Field(default=None, max_length=120)
    decision: str | None = None


class ExportRequest(BaseModel):
    project_id: str
    clip_ids: list[str] = Field(min_length=1, max_length=100)
    resolution: str = "1080p"
    codec: str = "H.264"
    quality: str = "High Quality"
    audio_bitrate: str = "192k"
    aspect: str = "Keep each clip"
    preserve_fps: bool = True
    output_dir: str = ""


class SettingsRequest(BaseModel):
    output_dir: str | None = None
    buffer_limit_gb: float | None = Field(default=None, ge=0.5, le=20)
    max_upload_gb: int | None = Field(default=None, ge=1, le=100)
    prefer_nvidia: bool | None = None
    auto_cleanup: bool | None = None
    preserve_fps: bool | None = None
    ytarchive_path: str | None = Field(default=None, max_length=1000)
    live_quality: str | None = Field(default=None, max_length=50)
    export_resolution: str | None = Field(default=None, max_length=40)
    export_codec: str | None = Field(default=None, max_length=20)
    export_quality: str | None = Field(default=None, max_length=40)
    export_audio_bitrate: str | None = Field(default=None, max_length=20)


class URLImportRequest(BaseModel):
    url: str
    authorized: bool = False


app = FastAPI(title="Cosmic Cutz Local Engine", docs_url=None, redoc_url=None, openapi_url=None)


@asynccontextmanager
async def lifespan(_app):
    with db.LOCK, db.connect() as con:
        con.execute("UPDATE jobs SET state='failed',stage='Interrupted when the local app closed',error='Restart the task to continue.' WHERE state IN ('queued','running','paused','cancelling')")
        con.execute("UPDATE live_sessions SET state='interrupted',error='The local app closed while this stream was active.' WHERE state IN ('connecting','running')")
    yield


app.router.lifespan_context = lifespan
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173", "http://127.0.0.1:4173", "http://localhost:4173"],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Range"],
)


@app.get("/api/health")
def health():
    return {"ok": True, "app": "Cosmic Cutz", "service": "local", "speech_model_ready": fetch_model.ready(),
            "data_dir": str(DATA_DIR)}


@app.get("/api/system/metrics")
def system_metrics():
    import psutil
    cpu_percent = psutil.cpu_percent(interval=None)
    mem = psutil.virtual_memory()
    disk = shutil.disk_usage(DATA_DIR)
    
    gpu = media.command_path("nvidia-smi")
    gpu_name = "Not detected"
    gpu_percent = 0
    vram_used_mb = 0
    vram_total_mb = 0
    if gpu:
        result = media.run([gpu, "--query-gpu=name,utilization.gpu,memory.used,memory.total", "--format=csv,noheader,nounits"], timeout=3, check=False)
        if result.returncode == 0 and result.stdout.strip():
            parts = [p.strip() for p in result.stdout.strip().split(",")]
            if len(parts) >= 4:
                gpu_name = parts[0]
                try:
                    gpu_percent = int(parts[1])
                    vram_used_mb = int(parts[2])
                    vram_total_mb = int(parts[3])
                except ValueError:
                    pass
    
    data_usage = sum(path.stat().st_size for path in DATA_DIR.rglob("*") if path.is_file())
    with db.connect() as con:
        videos_count = con.execute("SELECT count(*) FROM projects").fetchone()[0]
        clips_count = con.execute("SELECT count(*) FROM clips").fetchone()[0]
        latest_project_row = con.execute(
            "SELECT id, title, thumb_name, duration, updated_at FROM projects ORDER BY updated_at DESC LIMIT 1"
        ).fetchone()
        
    latest_project = None
    if latest_project_row:
        p_id = latest_project_row[0]
        latest_project = {
            "id": p_id,
            "title": latest_project_row[1],
            "thumbnail_url": f"/api/projects/{p_id}/thumbnail",
            "duration": latest_project_row[3],
            "duration_label": timecode(latest_project_row[3]),
            "updated_at": latest_project_row[4],
        }

    return {
        "cpu": {"percent": cpu_percent},
        "ram": {
            "used_gb": round(mem.used / 1024**3, 1),
            "total_gb": round(mem.total / 1024**3, 1),
            "percent": mem.percent,
        },
        "vram": {
            "used_gb": round(vram_used_mb / 1024, 1),
            "total_gb": round(vram_total_mb / 1024, 1),
            "percent": round(vram_used_mb / max(1, vram_total_mb) * 100, 1) if vram_total_mb else 0,
        },
        "gpu": {
            "name": gpu_name,
            "percent": gpu_percent,
        },
        "storage": {
            "free_gb": round(disk.free / 1024**3, 1),
            "total_gb": round(disk.total / 1024**3, 1),
            "used_gb": round((disk.total - disk.free) / 1024**3, 1),
            "percent": round((disk.total - disk.free) / max(1, disk.total) * 100, 1),
        },
        "analytics": {
            "videos_processed": videos_count,
            "clips_generated": clips_count,
            "storage_used_gb": round(data_usage / 1024**3, 1),
        },
        "continue_working": latest_project,
        "engine_online": True,
        "speech_model_ready": fetch_model.ready(),
    }


@app.get("/api/diagnostics")
def diagnostics():
    ffmpeg, ffprobe = media.command_path("ffmpeg"), media.command_path("ffprobe")
    encoders = ""
    if ffmpeg:
        result = media.run([ffmpeg, "-hide_banner", "-encoders"], timeout=15, check=False)
        encoders = result.stdout + result.stderr
    gpu = media.command_path("nvidia-smi")
    gpu_name, gpu_state = "Not detected", "unavailable"
    if gpu:
        result = media.run([gpu, "--query-gpu=name,memory.total", "--format=csv,noheader"], timeout=5, check=False)
        if result.returncode == 0 and result.stdout.strip():
            gpu_name, gpu_state = result.stdout.strip(), "detected"
    data_usage = sum(path.stat().st_size for path in DATA_DIR.rglob("*") if path.is_file())
    speech_dir = DATA_DIR / "speech-engine"
    models_usage = sum(p.stat().st_size for p in speech_dir.rglob("*") if p.is_file()) if speech_dir.is_dir() else 0
    cache_usage = max(0, data_usage - models_usage)
    ytarchive = _ytarchive_path()
    try:
        free_bytes = shutil.disk_usage(DATA_DIR).free
    except OSError:
        free_bytes = 0
    return {
        "ffmpeg": {"available": bool(ffmpeg), "path": ffmpeg or "", "version": _version(ffmpeg) if ffmpeg else "Not detected",
                   "h264": "libx264" in encoders, "hevc": "libx265" in encoders, "nvenc": "h264_nvenc" in encoders},
        "ffprobe": {"available": bool(ffprobe), "path": ffprobe or "", "version": _version(ffprobe) if ffprobe else "Not detected"},
        "speech": {"available": True, "model_ready": fetch_model.ready(), "model": asr_config.ASR_MODEL_NAME,
                   "language_note": "Parakeet currently transcribes English; other languages are not enabled in this build."},
        "gpu": {"state": gpu_state, "name": gpu_name, "ai_device": "CPU (sherpa-onnx configuration)",
                "video_encoder": "NVIDIA NVENC available" if "h264_nvenc" in encoders else "CPU FFmpeg encoder"},
        "storage": {
            "used_bytes": data_usage,
            "models_bytes": models_usage,
            "cache_bytes": cache_usage,
            "free_bytes": free_bytes,
            "path": str(DATA_DIR)
        },
        "youtube_live": {"available": bool(_streamlink_path()), "path": _streamlink_path() or "",
                         "configured": True,
                         "note": "Streamlink high-speed engine for rock-solid YouTube livestream recording with zero tokens."},
        "youtube_live_edge": {"available": importlib.util.find_spec("yt_dlp") is not None,
                              "path": sys.executable,
                              "note": "Token-free live-edge capture via yt-dlp HLS when the stream exposes a compatible format; does not backfill earlier DVR."},
    }


def _version(binary: str) -> str:
    result = media.run([binary, "-version"], timeout=5, check=False)
    return (result.stdout or result.stderr).splitlines()[0][:180] if (result.stdout or result.stderr) else "Version unavailable"


def _streamlink_path() -> str | None:
    venv_exe = Path(sys.prefix) / "Scripts" / "streamlink.exe"
    if venv_exe.is_file():
        return str(venv_exe.resolve())
    local_venv = ROOT / ".venv" / "Scripts" / "streamlink.exe"
    if local_venv.is_file():
        return str(local_venv.resolve())
    return shutil.which("streamlink") or shutil.which("streamlink.exe")


def _ytarchive_path() -> str | None:
    configured = str(db.settings().get("ytarchive_path", "") or "").strip()
    if configured:
        path = Path(configured).expanduser()
        return str(path.resolve()) if path.is_file() else None
    for candidate in [
        r"C:\CODING FILES\YTARCHIVE\ytarchive.exe",
        str(ROOT.parent / "YTARCHIVE" / "ytarchive.exe"),
        str(ROOT / "ytarchive.exe"),
    ]:
        p = Path(candidate)
        if p.is_file():
            return str(p.resolve())
    return shutil.which("ytarchive") or shutil.which("ytarchive.exe")


VALID_EXPORT_RESOLUTIONS = {"720p", "1080p", "1440p", "2160p"}
VALID_EXPORT_CODECS = {"H.264", "HEVC"}
VALID_EXPORT_QUALITIES = {"High Quality", "Balanced", "Smaller File"}
VALID_EXPORT_AUDIO_BITRATES = {"192k", "320k"}


class _GUID(ctypes.Structure):
    _fields_ = [
        ("Data1", ctypes.c_uint32),
        ("Data2", ctypes.c_uint16),
        ("Data3", ctypes.c_uint16),
        ("Data4", ctypes.c_ubyte * 8),
    ]


def _windows_known_folder(guid_str: str, fallback: Path) -> Path:
    if os.name != "nt":
        return fallback
    try:
        u = uuid.UUID(guid_str)
        guid = _GUID(
            u.time_low,
            u.time_mid,
            u.time_hi_version,
            (ctypes.c_ubyte * 8)(*u.bytes[8:]),
        )
        p_path = ctypes.c_void_p()
        ole32 = ctypes.windll.ole32
        ole32.CoTaskMemFree.argtypes = [ctypes.c_void_p]
        hr = ctypes.windll.shell32.SHGetKnownFolderPath(ctypes.byref(guid), 0, None, ctypes.byref(p_path))
        try:
            if hr == 0 and p_path.value:
                resolved = ctypes.wstring_at(p_path.value)
                if resolved:
                    return Path(resolved)
        finally:
            if p_path.value:
                ole32.CoTaskMemFree(p_path)
    except Exception:
        pass
    return fallback


def _normalize_export_resolution(value: str | None) -> str:
    raw = str(value or "1080p").strip()
    if raw == "2160p · 4K":
        return "2160p"
    match = re.search(r"\b(720|1080|1440|2160)p?\b", raw)
    if match:
        return f"{match.group(1)}p"
    return raw


@app.get("/api/settings")
def get_settings():
    values = db.settings()
    user_home = Path.home()
    videos_dir = _windows_known_folder("{18989B1D-99B5-455B-841C-AB7C74E4DDFC}", user_home / "Videos")
    desktop_dir = _windows_known_folder("{B4BFCC3A-DB2C-424C-B029-7FE99A87C641}", user_home / "Desktop")
    downloads_dir = _windows_known_folder("{374DE290-123F-4565-9164-39C4925E467B}", user_home / "Downloads")
    documents_dir = _windows_known_folder("{FDD39AD0-238F-46AF-ADB4-6C85480369C7}", user_home / "Documents")
    export_resolution = _normalize_export_resolution(values.get("export_resolution", "1080p"))
    if export_resolution not in VALID_EXPORT_RESOLUTIONS:
        export_resolution = "1080p"
    export_codec = values.get("export_codec", "H.264")
    if export_codec not in VALID_EXPORT_CODECS:
        export_codec = "H.264"
    export_quality = values.get("export_quality", "High Quality")
    if export_quality not in VALID_EXPORT_QUALITIES:
        export_quality = "High Quality"
    export_audio_bitrate = values.get("export_audio_bitrate", "192k")
    if export_audio_bitrate not in VALID_EXPORT_AUDIO_BITRATES:
        export_audio_bitrate = "192k"
    return {
        "output_dir": values.get("output_dir", str(OUTPUT_DIR)),
        "buffer_limit_gb": values.get("buffer_limit_gb", 2),
        "max_upload_gb": values.get("max_upload_gb", MAX_UPLOAD_BYTES // 1024**3),
        "preserve_fps": values.get("preserve_fps", True),
        "prefer_nvidia": values.get("prefer_nvidia", True),
        "auto_cleanup": values.get("auto_cleanup", False),
        "ytarchive_path": values.get("ytarchive_path", ""),
        "live_quality": values.get("live_quality", "best"),
        "export_resolution": export_resolution,
        "export_codec": export_codec,
        "export_quality": export_quality,
        "export_audio_bitrate": export_audio_bitrate,
        "common_folders": {
            "videos": str(videos_dir / "Cosmic Cutz"),
            "desktop": str(desktop_dir / "Cosmic Cutz"),
            "downloads": str(downloads_dir / "Cosmic Cutz"),
            "documents": str(documents_dir / "Cosmic Cutz"),
        },
    }


@app.put("/api/settings")
def put_settings(body: SettingsRequest):
    values = body.model_dump(exclude_none=True)
    if "output_dir" in values:
        path = Path(values["output_dir"]).expanduser()
        if not path.is_absolute():
            raise HTTPException(400, "Choose an absolute output folder path.")
        values["output_dir"] = str(path.resolve())
    if "ytarchive_path" in values:
        raw_path = str(values["ytarchive_path"] or "").strip()
        if raw_path:
            path = Path(raw_path).expanduser()
            if not path.is_absolute() or not path.is_file():
                raise HTTPException(400, "Choose the absolute path to an installed ytarchive executable.")
            values["ytarchive_path"] = str(path.resolve())
        else:
            values["ytarchive_path"] = ""
    if "export_resolution" in values:
        norm_res = _normalize_export_resolution(values["export_resolution"])
        if norm_res not in VALID_EXPORT_RESOLUTIONS:
            raise HTTPException(422, "Choose 720p, 1080p, 1440p, or 2160p.")
        values["export_resolution"] = norm_res
    if "export_codec" in values:
        if values["export_codec"] not in VALID_EXPORT_CODECS:
            raise HTTPException(422, "Choose H.264 or HEVC.")
    if "export_quality" in values:
        if values["export_quality"] not in VALID_EXPORT_QUALITIES:
            raise HTTPException(422, "Choose High Quality, Balanced, or Smaller File.")
    if "export_audio_bitrate" in values:
        if values["export_audio_bitrate"] not in VALID_EXPORT_AUDIO_BITRATES:
            raise HTTPException(422, "Choose 192k or 320k audio bitrate.")
    db.save_settings(values)
    return get_settings()


@app.post("/api/settings/browse-folder")
def browse_folder():
    if os.name == "nt":
        try:
            ctypes.windll.user32.AllowSetForegroundWindow(-1)
        except Exception:
            pass
        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        # 1. Ultra-fast native Tkinter file dialog (<150ms startup, foreground window)
        script = (
            "import ctypes, sys, tkinter as tk; from tkinter import filedialog; "
            "root = tk.Tk(); root.withdraw(); root.update_idletasks(); "
            "root.attributes('-topmost', True); root.lift(); "
            "try: "
            "hwnd = ctypes.windll.user32.GetParent(root.winfo_id()) or root.winfo_id(); "
            "ctypes.windll.user32.SetForegroundWindow(hwnd); "
            "except Exception: pass; "
            "root.focus_force(); "
            "p = filedialog.askdirectory(parent=root, title='Select Cosmic Cutz Export Folder'); "
            "root.destroy(); "
            "print(p if p else '')"
        )
        tk_failed = False
        try:
            res = subprocess.run(
                [sys.executable, "-c", script],
                capture_output=True,
                text=True,
                timeout=120,
                creationflags=creationflags,
            )
            if res.returncode == 0:
                selected = res.stdout.strip()
                if selected and Path(selected).is_dir():
                    return {"path": selected, "cancelled": False}
                return {"path": None, "cancelled": True}
            tk_failed = True
        except Exception:
            tk_failed = True

        # 2. Fallback to PowerShell STA mode only if Tkinter helper failed
        if tk_failed:
            ps_script = (
                "Add-Type -AssemblyName System.Windows.Forms; "
                "$owner = New-Object System.Windows.Forms.Form; "
                "$owner.TopMost = $true; $owner.ShowInTaskbar = $false; "
                "$owner.StartPosition = 'Manual'; $owner.Location = New-Object System.Drawing.Point(-32000, -32000); "
                "$owner.Size = New-Object System.Drawing.Size(1, 1); "
                "$f = New-Object System.Windows.Forms.FolderBrowserDialog; "
                "$f.Description = 'Select Cosmic Cutz Export Folder'; "
                "$f.ShowNewFolderButton = $true; "
                "if($f.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK){ Write-Output $f.SelectedPath }; "
                "$owner.Dispose()"
            )
            cmd = ["powershell", "-NoProfile", "-Sta", "-Command", ps_script]
            try:
                res = subprocess.run(
                    cmd,
                    capture_output=True,
                    text=True,
                    timeout=40,
                    creationflags=creationflags,
                )
                selected = res.stdout.strip()
                if selected and Path(selected).is_dir():
                    return {"path": selected, "cancelled": False}
            except Exception:
                pass
    return {"path": None, "cancelled": True}


@app.post("/api/settings/clear-cache")
def clear_cache():
    freed = 0
    # 1. Clear temp directory
    if TEMP_DIR.is_dir():
        for item in TEMP_DIR.iterdir():
            try:
                if item.is_file():
                    freed += item.stat().st_size
                    item.unlink()
                elif item.is_dir():
                    freed += sum(p.stat().st_size for p in item.rglob("*") if p.is_file())
                    shutil.rmtree(item, ignore_errors=True)
            except Exception:
                pass

    # 2. Clear inactive live buffer files (protect active recording)
    with LIVE_LOCK:
        active_id = LIVE_STATE.get("id") if LIVE_STATE else None
    if LIVE_DIR.is_dir():
        for item in LIVE_DIR.iterdir():
            if active_id and active_id in item.name:
                continue
            try:
                if item.is_file():
                    freed += item.stat().st_size
                    item.unlink()
                elif item.is_dir():
                    freed += sum(p.stat().st_size for p in item.rglob("*") if p.is_file())
                    shutil.rmtree(item, ignore_errors=True)
            except Exception:
                pass

    # 3. Clear project temporary work scratch folders (preserving source, previews, clips metadata)
    if PROJECTS_DIR.is_dir():
        for pdir in PROJECTS_DIR.iterdir():
            if pdir.is_dir():
                work_dir = pdir / "work"
                if work_dir.is_dir():
                    freed += sum(p.stat().st_size for p in work_dir.rglob("*") if p.is_file())
                    shutil.rmtree(work_dir, ignore_errors=True)

    return {"ok": True, "freed_bytes": freed}


@app.get("/api/projects")
def list_projects():
    with db.connect() as con:
        rows = con.execute("SELECT id FROM projects ORDER BY updated_at DESC").fetchall()
    return {"projects": [_project_summary(row["id"]) for row in rows]}


@app.get("/api/projects/{project_id}")
def get_project(project_id: str):
    project = _project_summary(project_id)
    clips = []
    for row in db.project_clips(project_id):
        item = db.clip_dict(row)
        item["thumbnail_url"] = f"/api/projects/{project_id}/clips/{item['id']}/thumbnail" if item["thumbnail_name"] else ""
        item["duration_label"] = timecode(item["duration"])
        item["start_label"] = timecode(item["start"])
        item["end_label"] = timecode(item["end"])
        clips.append(item)
    with db.connect() as con:
        job_rows = con.execute("SELECT * FROM jobs WHERE project_id=? ORDER BY created_at DESC LIMIT 8", (project_id,)).fetchall()
    project["waveform"] = json.loads(db.get_project(project_id)["waveform_json"] or "[]")
    return {"project": project, "clips": clips, "jobs": [db.job_dict(row) for row in job_rows]}


@app.post("/api/projects/import")
async def import_file(file: UploadFile = File(...), project_title: str = Form("")):
    if not file.filename:
        raise HTTPException(400, "Choose a video file first.")
    filename = _safe_filename(file.filename)
    if Path(filename).suffix.lower() not in {".mp4", ".mov", ".mkv", ".avi", ".webm", ".m4v", ".ts"}:
        raise HTTPException(415, "Supported files: MP4, MOV, MKV, AVI, WebM, M4V, or TS.")
    usage = shutil.disk_usage(DATA_DIR)
    if usage.free < 2 * 1024**3:
        raise HTTPException(507, "Less than 2 GB is free on the media drive. Free space before importing.")
    upload_cap = int(db.settings().get("max_upload_gb", MAX_UPLOAD_BYTES // 1024**3)) * 1024**3
    project_id = str(uuid.uuid4())
    folder = _project_dir(project_id)
    source_dir = folder / "source"
    source_dir.mkdir(parents=True, exist_ok=True)
    source = source_dir / filename
    written = 0
    try:
        with source.open("wb") as output:
            while chunk := await file.read(8 * 1024 * 1024):
                written += len(chunk)
                if written > upload_cap:
                    raise HTTPException(413, f"The local upload exceeds the {upload_cap // 1024**3} GB limit.")
                output.write(chunk)
        info = media.inspect(source)
        _make_project(project_title.strip() or Path(filename).stem, filename, source, "file", info, project_id=project_id)
        return {"project": _project_summary(project_id)}
    except HTTPException:
        shutil.rmtree(folder, ignore_errors=True)
        raise
    except Exception as exc:
        shutil.rmtree(folder, ignore_errors=True)
        raise HTTPException(422, f"This file could not be opened as a video: {str(exc)[-700:]}") from exc
    finally:
        await file.close()


@app.get("/api/projects/{project_id}/source")
def get_source(project_id: str, range_header: str | None = Header(default=None, alias="Range")):
    path = _source_path(project_id)
    content_type = {
        ".mp4": "video/mp4", ".m4v": "video/mp4", ".mov": "video/quicktime",
        ".webm": "video/webm", ".mkv": "video/x-matroska", ".avi": "video/x-msvideo", ".ts": "video/mp2t",
    }.get(path.suffix.lower(), "application/octet-stream")
    return _file_response(path, range_header, content_type)


@app.get("/api/projects/{project_id}/thumbnail")
def get_project_thumbnail(project_id: str):
    row = db.get_project(project_id)
    if not row or not row["thumb_name"]:
        raise HTTPException(404, "Project thumbnail not found")
    path = media.stream_thumbnail(_project_dir(project_id), row["thumb_name"])
    if not path.is_file():
        raise HTTPException(404, "Project thumbnail not found")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@app.get("/api/projects/{project_id}/clips/{clip_id}/thumbnail")
def get_clip_thumbnail(project_id: str, clip_id: str):
    row = db.get_clip(clip_id)
    if not row or row["project_id"] != project_id or not row["thumbnail_name"]:
        raise HTTPException(404, "Clip thumbnail not found")
    path = media.stream_thumbnail(_project_dir(project_id), row["thumbnail_name"])
    if not path.is_file():
        raise HTTPException(404, "Clip thumbnail not found")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@app.post("/api/projects/{project_id}/analyse")
def start_analysis(project_id: str, body: AnalyseOptions):
    _source_path(project_id)
    with db.connect() as con:
        active = con.execute(
            "SELECT id FROM jobs WHERE project_id=? AND kind='analysis' AND state IN ('queued','running') LIMIT 1",
            (project_id,),
        ).fetchone()
    if active:
        return {"job": db.job_dict(db.get_job(active["id"]))}
    job_id = _create_job(project_id, "analysis", body.model_dump())
    HEAVY_WORK.submit(_analyse, job_id, project_id, body.model_dump())
    return {"job": db.job_dict(db.get_job(job_id))}


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str):
    row = db.get_job(job_id)
    if not row:
        raise HTTPException(404, "Job not found")
    return {"job": db.job_dict(row)}


@app.post("/api/jobs/{job_id}/cancel")
def cancel_job(job_id: str):
    row = db.get_job(job_id)
    if not row:
        raise HTTPException(404, "Job not found")
    if row["state"] in ("completed", "failed", "cancelled"):
        return {"job": db.job_dict(row)}
    JOB_CANCEL.setdefault(job_id, threading.Event()).set()
    _update_job(job_id, state="cancelling", stage="Stopping at the next safe point")
    process = ACTIVE_PROCESS.get(job_id)
    if process and process.poll() is None:
        process.terminate()
    return {"ok": True}


@app.post("/api/projects/{project_id}/clips")
def create_clip(project_id: str, body: CreateClipRequest):
    project = db.get_project(project_id)
    if not project:
        raise HTTPException(404, "Project not found")
    if body.start < 0 or body.end > project["duration"] + 0.1 or body.end <= body.start:
        raise HTTPException(422, "Clip start and end must form a valid interval inside the source video.")
    source = _source_path(project_id)
    previews = _project_dir(project_id) / "previews"
    previews.mkdir(parents=True, exist_ok=True)
    thumb_name = f"clip-{uuid.uuid4().hex[:10]}.jpg"
    thumb_pos = body.start + min(2.0, (body.end - body.start) * 0.25)
    media.make_thumbnail(source, previews / thumb_name, thumb_pos)
    clip_id = _add_clip(project_id, {
        "title": body.title,
        "start": body.start,
        "end": body.end,
        "thumbnail_name": thumb_name,
        "category": body.category,
        "reason": body.reason,
        "score": 85,
    }, default_aspect=body.aspect)
    result = db.clip_dict(db.get_clip(clip_id))
    result["thumbnail_url"] = f"/api/projects/{project_id}/clips/{clip_id}/thumbnail"
    return {"clip": result}


@app.put("/api/projects/{project_id}/clips/{clip_id}")
def update_clip(project_id: str, clip_id: str, body: ClipEdit):
    row = db.get_clip(clip_id)
    project = db.get_project(project_id)
    if not row or not project or row["project_id"] != project_id:
        raise HTTPException(404, "Clip not found")
    current = db.clip_dict(row)
    edit = {**current["edit"], **body.model_dump(exclude_none=True)}
    start, end = float(edit["start"]), float(edit["end"])
    if start < 0 or end > project["duration"] + 0.1 or end <= start:
        raise HTTPException(422, "Clip start and end must form a valid interval inside the source video.")
    if end - start < 1:
        raise HTTPException(422, "A clip must be at least one second long.")
    if edit["aspect"] not in {"9:16", "16:9", "1:1", "Custom", "Source"}:
        raise HTTPException(422, "Unsupported aspect ratio.")
    if edit["fit"] not in {"Fit", "Fill"}:
        raise HTTPException(422, "Choose Fit or Fill.")
    cuts = sorted(edit.get("cuts", []), key=lambda interval: float(interval["start"]))
    previous_end = start
    for interval in cuts:
        cut_start, cut_end = float(interval["start"]), float(interval["end"])
        if cut_start < start or cut_end > end or cut_end - cut_start < 0.2 or cut_start < previous_end:
            raise HTTPException(422, "Pause cuts must be non-overlapping intervals inside this clip trim.")
        previous_end = cut_end
    edit["cuts"] = cuts
    edit["zoom"] = max(70, min(180, float(edit["zoom"])))
    edit["x"] = max(0, min(100, float(edit["x"])))
    edit["y"] = max(0, min(100, float(edit["y"])))
    decision = body.decision or row["decision"]
    with db.LOCK, db.connect() as con:
        con.execute("UPDATE clips SET edit_json=?, decision=? WHERE id=?", (json.dumps(edit), decision, clip_id))
    result = db.clip_dict(db.get_clip(clip_id))
    result["thumbnail_url"] = f"/api/projects/{project_id}/clips/{clip_id}/thumbnail"
    return {"clip": result}


@app.post("/api/projects/{project_id}/clips/{clip_id}/decision")
def decide_clip(project_id: str, clip_id: str, body: dict):
    decision = body.get("decision")
    if decision not in {"suggested", "accepted", "rejected"}:
        raise HTTPException(422, "Decision must be suggested, accepted, or rejected.")
    with db.LOCK, db.connect() as con:
        updated = con.execute("UPDATE clips SET decision=? WHERE id=? AND project_id=?", (decision, clip_id, project_id)).rowcount
    if not updated:
        raise HTTPException(404, "Clip not found")
    return {"ok": True, "decision": decision}


@app.delete("/api/projects/{project_id}")
def delete_project(project_id: str, confirm: bool = False):
    if not confirm:
        raise HTTPException(400, "Confirm project removal first.")
    _project_dir(project_id)
    with db.LOCK, db.connect() as con:
        con.execute("UPDATE live_sessions SET project_id=NULL, analysis_job_id=NULL WHERE project_id=?", (project_id,))
        con.execute("DELETE FROM exports WHERE project_id=?", (project_id,))
        con.execute("DELETE FROM projects WHERE id=?", (project_id,))
    shutil.rmtree(PROJECTS_DIR / project_id, ignore_errors=True)
    # Export files live outside the project folder and are intentionally retained.
    return {"ok": True, "exports_preserved": True}


@app.post("/api/projects/{project_id}/cleanup")
def cleanup_project(project_id: str, confirm: bool = False):
    if not confirm:
        raise HTTPException(400, "Confirm temporary media cleanup first.")
    folder = _project_dir(project_id)
    if not db.get_project(project_id):
        raise HTTPException(404, "Project not found")
    shutil.rmtree(folder / "work", ignore_errors=True)
    (folder / "work").mkdir(parents=True, exist_ok=True)
    return {"ok": True, "message": "Temporary analysis audio removed; project source and final exports kept."}


def _allowed_video_url(value: str) -> str:
    parsed = urlparse(value.strip())
    host = (parsed.hostname or "").lower().rstrip(".")
    allowed_hosts = ("youtube.com", "youtu.be", "twitch.tv", "kick.com")
    if parsed.scheme != "https" or not any(host == base or host.endswith("." + base) for base in allowed_hosts):
        raise HTTPException(422, "Use a public VOD URL from YouTube, Twitch, or Kick. Direct file URLs and other sites are not enabled.")
    if parsed.username or parsed.password:
        raise HTTPException(422, "Do not put account credentials into a source URL. Sign-in protected sources are not supported.")
    return value.strip()


def _download_vod(job_id: str, url: str):
    project_id = None
    folder = None
    try:
        import yt_dlp
        _update_job(job_id, state="running", stage="Checking the supported VOD source", progress=0.01)
        temp_id = str(uuid.uuid4())
        folder = _project_dir(temp_id)
        source_dir = folder / "source"
        source_dir.mkdir(parents=True, exist_ok=True)
        out_template = str(source_dir / "source.%(ext)s")
        max_size = int(db.settings().get("max_upload_gb", MAX_UPLOAD_BYTES // 1024**3)) * 1024**3

        def hook(info):
            if JOB_CANCEL.get(job_id, threading.Event()).is_set():
                raise InterruptedError("Cancelled by the user.")
            total = info.get("total_bytes") or info.get("total_bytes_estimate") or 0
            done = info.get("downloaded_bytes") or 0
            percent = min(89, round(done / total * 88)) if total else 0
            _update_job(job_id, stage="Downloading permitted VOD · source resolution up to 4K", progress=0.02 + percent / 100)
            if done > max_size:
                raise RuntimeError(f"VOD exceeds the configured {max_size // 1024**3} GB source limit.")

        options = {
            "outtmpl": out_template,
            "noplaylist": True,
            "quiet": True,
            "no_warnings": True,
            "format": "bestvideo[height<=2160]+bestaudio/best[height<=2160]/best",
            "merge_output_format": "mp4",
            "max_filesize": max_size,
            "socket_timeout": 20,
            "concurrent_fragment_downloads": 2,
            "progress_hooks": [hook],
            "restrictfilenames": True,
        }
        _check_cancel(job_id)
        with yt_dlp.YoutubeDL(options) as client:
            info = client.extract_info(url, download=False)
            if info.get("_type") not in (None, "video") or info.get("is_live"):
                raise RuntimeError("Choose a single VOD. Live sources belong in Live Monitor.")
            title = str(info.get("title") or "Video project")[:160]
            client.download([url])
        _check_cancel(job_id)
        files = [path for path in source_dir.iterdir() if path.is_file() and path.suffix.lower() not in (".part", ".ytdl")]
        if not files:
            raise RuntimeError("The source connector finished without a video file.")
        source = max(files, key=lambda path: path.stat().st_size)
        if source.stat().st_size > max_size:
            raise RuntimeError(f"VOD exceeds the configured {max_size // 1024**3} GB source limit.")
        info = media.inspect(source)
        project_id = temp_id
        now = utc_now()
        thumb_name = "source.jpg"
        media.make_thumbnail(source, folder / "previews" / thumb_name, min(8, info["duration"] * 0.3))
        with db.LOCK, db.connect() as con:
            con.execute(
                "INSERT INTO projects(id,title,source_name,source_path,thumb_name,source_kind,duration,width,height,fps,codec,bytes,state,created_at,updated_at) "
                "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                (project_id, title, source.name, str(source.resolve()), thumb_name, "url", info["duration"],
                 info["width"], info["height"], info["fps"], info["codec"], info["size"], "ready", now, now),
            )
            con.execute("UPDATE jobs SET project_id=? WHERE id=?", (project_id, job_id))
        _update_job(job_id, state="completed", stage="VOD ready for analysis", progress=1,
                    payload={"project_id": project_id, "source_title": title})
    except InterruptedError:
        if folder:
            shutil.rmtree(folder, ignore_errors=True)
        _update_job(job_id, state="cancelled", stage="VOD download cancelled")
    except Exception as exc:
        if folder:
            shutil.rmtree(folder, ignore_errors=True)
        message = str(exc).replace(url, "the supplied VOD URL")
        _update_job(job_id, state="failed", stage="VOD source unavailable", error=message[-1000:])


@app.post("/api/projects/from-url")
def import_url(body: URLImportRequest):
    url = _allowed_video_url(body.url)
    if not body.authorized:
        raise HTTPException(400, "Confirm that you have permission to process this video and that the source permits access.")
    job_id = _create_job(None, "download", {"source_kind": "supported_vod"})
    HEAVY_WORK.submit(_download_vod, job_id, url)
    return {"job": db.job_dict(db.get_job(job_id))}


def _output_dimensions(resolution: str, aspect: str, project, edit: dict) -> tuple[int, int]:
    match = re.search(r"(720|1080|1440|2160)", resolution)
    if not match:
        raise ValueError("Choose 720p, 1080p, 1440p, or 2160p.")
    long_edge = {720: 1280, 1080: 1920, 1440: 2560, 2160: 3840}[int(match.group(1))]
    ratio_name = edit.get("aspect", "9:16") if aspect == "Keep each clip" else aspect
    if ratio_name == "9:16":
        ratio = 9 / 16
    elif ratio_name == "16:9":
        ratio = 16 / 9
    elif ratio_name == "1:1":
        ratio = 1.0
    elif ratio_name == "Custom":
        ratio = max(0.05, min(20, int(edit.get("custom_w", 1080)) / max(1, int(edit.get("custom_h", 1920)))))
    elif ratio_name == "Source":
        ratio = float(project["width"]) / max(1, int(project["height"]))
    else:
        ratio = 9 / 16
    if ratio >= 1:
        width, height = long_edge, long_edge / ratio
    else:
        width, height = long_edge * ratio, long_edge
    return max(2, int(round(width / 2) * 2)), max(2, int(round(height / 2) * 2))


def _video_filter(width: int, height: int, edit: dict, mode: str) -> str:
    zoom = max(0.7, min(1.8, float(edit.get("zoom", 100)) / 100))
    x = max(0, min(100, float(edit.get("x", 50)))) / 100
    y = max(0, min(100, float(edit.get("y", 50)))) / 100
    if mode == "Fit":
        # The source is scaled inside the target canvas and padded; a zoom crops the padded canvas deliberately.
        return (f"scale={width * zoom:.0f}:{height * zoom:.0f}:force_original_aspect_ratio=decrease:force_divisible_by=2,"
                f"pad=max(iw\\,{width}):max(ih\\,{height}):(ow-iw)*{x:.4f}:(oh-ih)*{y:.4f}:color=black,"
                f"crop={width}:{height}:(iw-ow)*{x:.4f}:(ih-oh)*{y:.4f},setsar=1")
    return (f"scale={width * zoom:.0f}:{height * zoom:.0f}:force_original_aspect_ratio=increase:force_divisible_by=2,"
            f"pad=max(iw\\,{width}):max(ih\\,{height}):(ow-iw)*{x:.4f}:(oh-ih)*{y:.4f}:color=black,"
            f"crop={width}:{height}:(iw-ow)*{x:.4f}:(ih-oh)*{y:.4f},setsar=1")


def _render_ranges(start: float, end: float, cuts: list[dict]) -> list[tuple[float, float]]:
    ranges, cursor = [], start
    for interval in sorted(cuts, key=lambda item: float(item["start"])):
        cut_start, cut_end = float(interval["start"]), float(interval["end"])
        if cut_start > cursor + 0.01:
            ranges.append((cursor, cut_start))
        cursor = max(cursor, cut_end)
    if cursor < end - 0.01:
        ranges.append((cursor, end))
    return ranges or [(start, end)]


def _cut_filter_graph(vf: str, ranges: list[tuple[float, float]], include_audio: bool) -> str:
    filters, concat_inputs = [], []
    if len(ranges) > 1:
        filters.append(f"[0:v]split={len(ranges)}" + "".join(f"[vin{index}]" for index in range(len(ranges))))
        if include_audio:
            filters.append(f"[0:a]asplit={len(ranges)}" + "".join(f"[ain{index}]" for index in range(len(ranges))))
    for index, (start, end) in enumerate(ranges):
        video_source = f"[vin{index}]" if len(ranges) > 1 else "[0:v]"
        filters.append(f"{video_source}trim=start={start:.3f}:end={end:.3f},setpts=PTS-STARTPTS,{vf}[v{index}]")
        concat_inputs.append(f"[v{index}]")
        if include_audio:
            audio_source = f"[ain{index}]" if len(ranges) > 1 else "[0:a]"
            filters.append(f"{audio_source}atrim=start={start:.3f}:end={end:.3f},asetpts=PTS-STARTPTS[a{index}]")
            concat_inputs.append(f"[a{index}]")
    audio_count = 1 if include_audio else 0
    output_labels = "[vout][aout]" if include_audio else "[vout]"
    filters.append(f"{''.join(concat_inputs)}concat=n={len(ranges)}:v=1:a={audio_count}{output_labels}")
    return ";".join(filters)


def _encoder_info() -> tuple[bool, bool]:
    ffmpeg = media.command_path("ffmpeg")
    if not ffmpeg:
        return False, False
    result = media.run([ffmpeg, "-hide_banner", "-encoders"], timeout=15, check=False)
    details = result.stdout + result.stderr
    gpu = media.command_path("nvidia-smi") is not None
    return "h264_nvenc" in details and gpu, "libx264" in details


def _render_one(job_id: str, item: dict, settings: dict, position: int, total: int):
    project_id, clip_id = item["project_id"], item["clip_id"]
    source = _source_path(project_id)
    project = db.get_project(project_id)
    clip_row = db.get_clip(clip_id)
    if not clip_row or clip_row["project_id"] != project_id:
        raise RuntimeError("A selected clip no longer exists.")
    clip = db.clip_dict(clip_row)
    edit = clip["edit"]
    start = float(edit.get("start", clip["start"]))
    end = float(edit.get("end", clip["end"]))
    if end <= start:
        raise RuntimeError(f"{clip['title']} has an invalid trim range.")
    ranges = _render_ranges(start, end, edit.get("cuts", []))
    output_duration = sum(range_end - range_start for range_start, range_end in ranges)
    width, height = _output_dimensions(settings["resolution"], settings["aspect"], project, edit)
    vf = _video_filter(width, height, edit, edit.get("fit", "Fill"))
    output_dir = Path(settings["output_dir"]).expanduser().resolve()
    output_dir.mkdir(parents=True, exist_ok=True)
    base = _safe_filename(f"{project['title']} - {clip['title']}")
    out_path = output_dir / f"{base}.mp4"
    if out_path.exists():
        out_path = output_dir / f"{base}-{clip_id[:6]}.mp4"
    preset_crf = {"High Quality": 18, "Balanced": 21, "Smaller File": 25}.get(settings["quality"], 18)
    ffmpeg = media.command_path("ffmpeg") or "ffmpeg"
    nvenc, x264 = _encoder_info()
    prefer_nvidia = bool(settings.get("prefer_nvidia", True))
    attempt_encoders = ["h264_nvenc", "libx264"] if prefer_nvidia and nvenc else ["libx264"]
    if settings["codec"] == "HEVC":
        result = media.run([ffmpeg, "-hide_banner", "-encoders"], timeout=15, check=False)
        encoders = result.stdout + result.stderr
        if "libx265" not in encoders:
            raise RuntimeError("This FFmpeg build does not include the HEVC encoder. Choose H.264 or install an FFmpeg build with libx265.")
        attempt_encoders = ["libx265"]
    elif not x264 and not nvenc:
        raise RuntimeError("FFmpeg has no compatible H.264 encoder.")

    with db.LOCK, db.connect() as con:
        con.execute("UPDATE exports SET status='processing',progress=0 WHERE id=?", (item["id"],))
    last_error = ""
    for encoder_index, encoder in enumerate(attempt_encoders):
        _check_cancel(job_id)
        temp_out = out_path.with_name(out_path.stem + ".partial.mp4")
        stderr_file = temp_out.with_suffix(".stderr.log")
        if temp_out.exists():
            temp_out.unlink()
        command = [ffmpeg, "-y", "-hide_banner", "-nostdin", "-loglevel", "warning", "-i", str(source)]
        if edit.get("cuts"):
            include_audio = bool(edit.get("audio", True))
            command += ["-filter_complex", _cut_filter_graph(vf, ranges, include_audio), "-map", "[vout]"]
            if include_audio:
                command += ["-map", "[aout]"]
        else:
            command += ["-ss", f"{start:.3f}", "-t", f"{end - start:.3f}", "-vf", vf]
        command += ["-c:v", encoder]
        if encoder == "h264_nvenc":
            command += ["-preset", "p5", "-cq", str(preset_crf), "-b:v", "0"]
        elif encoder == "libx265":
            command += ["-preset", "medium", "-crf", str(preset_crf + 2)]
        else:
            command += ["-preset", "medium", "-crf", str(preset_crf)]
        command += ["-pix_fmt", "yuv420p"]
        if not settings.get("preserve_fps", True):
            command += ["-r", "30"]
        if edit.get("audio", True):
            audio_bitrate = settings.get("audio_bitrate") if settings.get("audio_bitrate") in VALID_EXPORT_AUDIO_BITRATES else "192k"
            command += ["-c:a", "aac", "-b:a", audio_bitrate]
        else:
            command += ["-an"]
        command += ["-movflags", "+faststart", "-progress", "pipe:1", "-nostats", str(temp_out)]
        with stderr_file.open("w", encoding="utf-8", errors="replace") as errors:
            proc = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=errors, text=True,
                                    encoding="utf-8", errors="replace", creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            ACTIVE_PROCESS[job_id] = proc
            try:
                assert proc.stdout is not None
                for line in proc.stdout:
                    if JOB_CANCEL.get(job_id, threading.Event()).is_set():
                        proc.terminate()
                        raise InterruptedError("Export cancelled by the user.")
                    key, sep, value = line.strip().partition("=")
                    if sep and key in {"out_time_us", "out_time_ms"}:
                        try:
                            seconds = float(value) / 1_000_000
                            fraction = min(0.99, seconds / max(0.1, output_duration))
                            progress = (position + fraction) / total
                            _update_job(job_id, stage=f"Rendering {position + 1} of {total} · {clip['title']}", progress=progress)
                            with db.LOCK, db.connect() as con:
                                con.execute("UPDATE exports SET progress=? WHERE id=?", (fraction, item["id"]))
                        except ValueError:
                            pass
                exit_code = proc.wait()
            finally:
                ACTIVE_PROCESS.pop(job_id, None)
        if exit_code == 0 and temp_out.is_file() and temp_out.stat().st_size > 0:
            temp_out.replace(out_path)
            stderr_file.unlink(missing_ok=True)
            break
        last_error = stderr_file.read_text(encoding="utf-8", errors="replace")[-900:]
        temp_out.unlink(missing_ok=True)
        if encoder_index + 1 < len(attempt_encoders):
            continue
        raise RuntimeError(last_error.strip() or f"FFmpeg could not encode with {encoder}.")
    # A successful render is probed before it is called complete.
    result = media.run([
        media.command_path("ffprobe") or "ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(out_path)
    ], timeout=45)
    verify = json.loads(result.stdout)
    video = next((stream for stream in verify.get("streams", []) if stream.get("codec_type") == "video"), None)
    if not video or not video.get("width") or not video.get("height"):
        out_path.unlink(missing_ok=True)
        raise RuntimeError("FFprobe could not verify the exported video.")
    with db.LOCK, db.connect() as con:
        con.execute("UPDATE exports SET status='completed',progress=1,path='',error='' WHERE id=?", (item["id"],))
        con.execute("UPDATE exports SET path=? WHERE id=?", (str(out_path), item["id"]))


def _export_batch(job_id: str, export_ids: list[str], request_values: dict):
    try:
        _update_job(job_id, state="running", stage="Starting sequential export", progress=0)
        for index, export_id in enumerate(export_ids):
            _check_cancel(job_id)
            pause_event = JOB_PAUSE[job_id]
            if pause_event.is_set():
                _update_job(job_id, state="paused", stage="Paused between clips")
                while pause_event.is_set() and not JOB_CANCEL[job_id].is_set():
                    time.sleep(0.2)
                _check_cancel(job_id)
                _update_job(job_id, state="running", stage="Resuming export queue")
            with db.connect() as con:
                row = con.execute("SELECT * FROM exports WHERE id=?", (export_id,)).fetchone()
            item = dict(row)
            try:
                _render_one(job_id, item, request_values, index, len(export_ids))
            except InterruptedError:
                with db.LOCK, db.connect() as con:
                    con.execute("UPDATE exports SET status='cancelled' WHERE id=? AND status!='completed'", (export_id,))
                raise
            except Exception as exc:
                with db.LOCK, db.connect() as con:
                    con.execute("UPDATE exports SET status='failed',error=? WHERE id=?", (str(exc)[-1000:], export_id))
            _update_job(job_id, progress=(index + 1) / len(export_ids))
        with db.connect() as con:
            failed = con.execute("SELECT count(*) FROM exports WHERE job_id=? AND status='failed'", (job_id,)).fetchone()[0]
            completed = con.execute("SELECT count(*) FROM exports WHERE job_id=? AND status='completed'", (job_id,)).fetchone()[0]
            project_row = con.execute("SELECT project_id FROM exports WHERE job_id=? LIMIT 1", (job_id,)).fetchone()
        if completed and project_row and db.settings().get("auto_cleanup"):
            work = _project_dir(project_row["project_id"]) / "work"
            shutil.rmtree(work, ignore_errors=True)
            work.mkdir(parents=True, exist_ok=True)
        state = "failed" if failed and not completed else "completed"
        _update_job(job_id, state=state, stage=f"Export complete · {completed} ready · {failed} failed", progress=1,
                    payload={"completed": completed, "failed": failed})
    except InterruptedError:
        _update_job(job_id, state="cancelled", stage="Queue stopped; completed files are preserved")
    except Exception as exc:
        _update_job(job_id, state="failed", stage="Export queue failed", error=str(exc)[-1000:])


def _start_export(project_id: str, clip_ids: list[str], settings: dict, *, retry_ids=None):
    if not clip_ids:
        raise HTTPException(400, "Select at least one clip to export.")
    if not _source_path(project_id).is_file():
        raise HTTPException(404, "The project source is missing.")
    output_dir = Path(settings.get("output_dir") or OUTPUT_DIR).expanduser()
    if not output_dir.is_absolute():
        raise HTTPException(400, "Choose an absolute export folder.")
    settings["output_dir"] = str(output_dir.resolve())
    settings["resolution"] = _normalize_export_resolution(settings.get("resolution", "1080p"))
    settings["codec"] = settings.get("codec", "H.264")
    settings["quality"] = settings.get("quality", "High Quality")
    audio_bitrate = settings.get("audio_bitrate") or db.settings().get("export_audio_bitrate") or "192k"
    settings["audio_bitrate"] = audio_bitrate if audio_bitrate in VALID_EXPORT_AUDIO_BITRATES else "192k"
    settings["aspect"] = settings.get("aspect", "Keep each clip")
    settings["preserve_fps"] = bool(settings.get("preserve_fps", True))
    job_id = _create_job(project_id, "export", settings)
    now = utc_now()
    export_ids = []
    with db.LOCK, db.connect() as con:
        for clip_id in clip_ids:
            clip = con.execute("SELECT id FROM clips WHERE id=? AND project_id=?", (clip_id, project_id)).fetchone()
            if not clip:
                continue
            export_id = str(uuid.uuid4())
            export_ids.append(export_id)
            con.execute(
                "INSERT INTO exports(id,job_id,project_id,clip_id,path,status,progress,created_at) VALUES(?,?,?,?,?,?,?,?)",
                (export_id, job_id, project_id, clip_id, "", "pending", 0, now),
            )
    if not export_ids:
        raise HTTPException(404, "No selected clips belong to this project.")
    HEAVY_WORK.submit(_export_batch, job_id, export_ids, settings)
    return job_id


@app.post("/api/exports")
def start_exports(body: ExportRequest):
    if body.codec not in VALID_EXPORT_CODECS:
        raise HTTPException(422, "Choose H.264 or HEVC.")
    if body.quality not in VALID_EXPORT_QUALITIES:
        raise HTTPException(422, "Choose a supported quality preset.")
    if body.audio_bitrate not in VALID_EXPORT_AUDIO_BITRATES:
        raise HTTPException(422, "Choose 192k or 320k audio bitrate.")
    values = {**db.settings(), **body.model_dump()}
    if not values.get("output_dir"):
        values["output_dir"] = db.settings().get("output_dir", str(OUTPUT_DIR))
    job_id = _start_export(body.project_id, body.clip_ids, values)
    return {"job": db.job_dict(db.get_job(job_id))}


@app.get("/api/exports")
def list_exports(project_id: str | None = None):
    with db.connect() as con:
        if project_id:
            rows = con.execute("SELECT * FROM exports WHERE project_id=? ORDER BY created_at DESC", (project_id,)).fetchall()
        else:
            rows = con.execute("SELECT * FROM exports ORDER BY created_at DESC LIMIT 200").fetchall()
    return {"exports": [dict(row) for row in rows]}


@app.post("/api/exports/{job_id}/pause")
def pause_exports(job_id: str):
    row = db.get_job(job_id)
    if not row or row["kind"] != "export":
        raise HTTPException(404, "Export queue not found")
    JOB_PAUSE.setdefault(job_id, threading.Event()).set()
    _update_job(job_id, stage="Pause requested · the current clip will finish first")
    return {"ok": True, "message": "The queue pauses after its current clip."}


@app.post("/api/exports/{job_id}/resume")
def resume_exports(job_id: str):
    JOB_PAUSE.setdefault(job_id, threading.Event()).clear()
    return {"ok": True}


@app.post("/api/exports/{job_id}/cancel")
def cancel_exports(job_id: str):
    if not db.get_job(job_id):
        raise HTTPException(404, "Export queue not found")
    JOB_CANCEL.setdefault(job_id, threading.Event()).set()
    JOB_PAUSE.setdefault(job_id, threading.Event()).clear()
    process = ACTIVE_PROCESS.get(job_id)
    if process and process.poll() is None:
        process.terminate()
    return {"ok": True}


@app.post("/api/exports/{job_id}/retry")
def retry_failed_exports(job_id: str):
    with db.connect() as con:
        failed = con.execute("SELECT project_id,clip_id FROM exports WHERE job_id=? AND status='failed'", (job_id,)).fetchall()
        source_job = con.execute("SELECT payload_json FROM jobs WHERE id=?", (job_id,)).fetchone()
    if not failed or not source_job:
        raise HTTPException(404, "There are no failed clips to retry.")
    values = json.loads(source_job["payload_json"])
    new_job = _start_export(failed[0]["project_id"], [row["clip_id"] for row in failed], values)
    return {"job": db.job_dict(db.get_job(new_job))}


@app.post("/api/exports/open-folder")
def open_export_folder(body: dict | None = None):
    values = db.settings()
    path = Path((body or {}).get("path") or values.get("output_dir") or OUTPUT_DIR).expanduser()
    if not path.is_absolute():
        raise HTTPException(400, "Choose an absolute folder path.")
    path.mkdir(parents=True, exist_ok=True)
    if os.name == "nt":
        os.startfile(str(path.resolve()))  # type: ignore[attr-defined]
    elif shutil.which("xdg-open"):
        subprocess.Popen(["xdg-open", str(path.resolve())])
    return {"ok": True, "path": str(path.resolve())}


@app.delete("/api/exports/{export_id}")
def remove_export_record(export_id: str, delete_file: bool = False, confirm: bool = False):
    with db.connect() as con:
        row = con.execute("SELECT * FROM exports WHERE id=?", (export_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Export not found")
    if delete_file:
        if not confirm:
            raise HTTPException(400, "Confirm deletion of this final export first.")
        path = Path(row["path"])
        if path.is_file():
            path.unlink()
    with db.LOCK, db.connect() as con:
        con.execute("DELETE FROM exports WHERE id=?", (export_id,))
    return {"ok": True}


class LiveStartRequest(BaseModel):
    url: str = Field(min_length=1, max_length=2048)
    name: str = "Live session"
    authorized: bool = False
    detect_moments: bool = True
    source_type: str = "rtmp"
    window_hours: float = Field(default=1, ge=0, le=12)
    po_token: str = Field(default="", max_length=1000)


def _live_session_row(session_id: str):
    with db.connect() as con:
        return con.execute("SELECT * FROM live_sessions WHERE id=?", (session_id,)).fetchone()


def _live_events(row) -> list[dict]:
    try:
        return json.loads(row["events_json"] or "[]")
    except (TypeError, ValueError):
        return []


def _live_snapshot(session_id: str) -> dict:
    row = _live_session_row(session_id)
    if not row:
        raise HTTPException(404, "Live session not found")
    folder = LIVE_DIR / session_id / "segments"
    segments = sorted(folder.glob("part-*.ts")) if folder.exists() else []
    source_type = row["source_type"] or "rtmp"
    capture_dir = Path(row["capture_path"]) if row["capture_path"] else None
    if source_type in {"youtube", "youtube_live_edge"} and capture_dir and capture_dir.is_dir():
        try:
            used = sum(item.stat().st_size for item in capture_dir.rglob("*") if item.is_file())
        except OSError:
            used = 0
    else:
        used = sum(item.stat().st_size for item in segments if item.exists())
    limit = row["buffer_limit_bytes"]
    events = _live_events(row)
    for event in events:
        event["thumbnail_url"] = f"/api/live/{session_id}/events/{event['id']}/thumbnail" if event.get("thumbnail_name") else ""
        event.pop("segment_names", None)
        event.pop("thumbnail_name", None)
    with LIVE_LOCK:
        detector_state = LIVE_STATE.get("detector_state", "off") if LIVE_STATE and LIVE_STATE.get("id") == session_id else "off"
    project_id = row["project_id"]
    analysis_job_id = row["analysis_job_id"]
    if project_id and not db.get_project(project_id):
        project_id = None
        analysis_job_id = None
    return {
        "id": session_id, "name": row["name"], "state": row["state"], "started_at": row["started_at"],
        "error": row["error"], "segments": len(segments), "buffer_bytes": used,
        "buffer_limit_bytes": limit, "buffer_percent": min(100, round(used / max(1, limit) * 100)),
        "buffer_age_seconds": max(0, int(time.time() - segments[0].stat().st_mtime)) if segments else 0,
        "events": events, "detector_state": detector_state,
        "detector_progress": LIVE_STATE.get("detector_progress", 0) if LIVE_STATE and LIVE_STATE.get("id") == session_id else 0,
        "transcription_language": "English local speech detection",
        "source_type": source_type, "window_seconds": row["window_seconds"],
        "status_message": row["status_message"], "project_id": project_id,
        "analysis_job_id": analysis_job_id,
    }


def _save_live_events(session_id: str, events: list[dict]):
    with db.LOCK, db.connect() as con:
        con.execute("UPDATE live_sessions SET events_json=? WHERE id=?", (json.dumps(events), session_id))


def _load_live_model(session_id: str):
    with LIVE_LOCK:
        if not LIVE_STATE or LIVE_STATE.get("id") != session_id or not LIVE_STATE.get("detect_moments"):
            return
        LIVE_STATE["detector_state"] = "downloading"
    try:
        fetch_model.ensure()
        with LIVE_LOCK:
            if LIVE_STATE and LIVE_STATE.get("id") == session_id:
                LIVE_STATE["detector_state"] = "ready"
    except Exception as exc:
        with LIVE_LOCK:
            if LIVE_STATE and LIVE_STATE.get("id") == session_id:
                LIVE_STATE["detector_state"] = "unavailable"
                LIVE_STATE["detector_error"] = str(exc)[-300:]


def _concat_segments(paths: list[Path], playlist: Path, output: Path):
    def quote_path(path: Path):
        return "file '" + path.resolve().as_posix().replace("'", "'\\''") + "'\n"
    playlist.write_text("".join(quote_path(path) for path in paths), encoding="utf-8")
    media.run([
        media.command_path("ffmpeg") or "ffmpeg", "-y", "-hide_banner", "-nostdin", "-loglevel", "error",
        "-f", "concat", "-safe", "0", "-i", str(playlist), "-c", "copy", "-f", "mpegts", str(output),
    ], timeout=180)


def _live_analyse_pair(session_id: str, pair_names: list[str], pair_marker: str):
    try:
        folder = LIVE_DIR / session_id
        seg_dir = folder / "segments"
        paths = [seg_dir / name for name in pair_names]
        if not all(path.is_file() for path in paths):
            return
        wav = folder / "live-analysis.wav"
        list_path = folder / "live-analysis.txt"
        # Join the two closed transport-stream segments and decode only a short audio window.
        joined = folder / "live-analysis.ts"
        _concat_segments(paths, list_path, joined)
        media.run([
            media.command_path("ffmpeg") or "ffmpeg", "-y", "-hide_banner", "-nostdin", "-loglevel", "error",
            "-i", str(joined), "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(wav),
        ], timeout=120)
        info = media.inspect(joined)
        audio = media.load_audio(wav)
        words = transcribe.transcribe(audio)
        energy = media.loudness_per_second(audio)
        moments = media.find_candidates(words, energy, [], info["duration"], 1, 8, 58)
        if not moments:
            return
        candidate = moments[0]
        if candidate["score"] < 58:
            return
        thumbnail_name = f"event-{uuid.uuid4().hex[:10]}.jpg"
        preview_at = candidate["start"] + min(2.0, (candidate["end"] - candidate["start"]) * 0.25)
        media.make_thumbnail(joined, folder / thumbnail_name, preview_at)
        first_index = int(re.search(r"part-(\d+)", pair_names[0]).group(1)) if re.search(r"part-(\d+)", pair_names[0]) else 0
        event = {
            "id": str(uuid.uuid4()), "title": " ".join(candidate["text"].split()[:9]).strip(".,!? ")[:90] or "Live moment",
            "text": candidate["text"][:700], "category": candidate["category"], "reason": candidate["reason"],
            "score": candidate["score"], "start": round(first_index * 30 + candidate["start"], 2),
            "end": round(first_index * 30 + candidate["end"], 2), "thumbnail_name": thumbnail_name,
            "local_start": round(candidate["start"], 2), "local_end": round(candidate["end"], 2),
            "segment_names": pair_names, "created_at": utc_now(), "saved_project_id": "",
        }
        row = _live_session_row(session_id)
        if not row:
            return
        events = _live_events(row)
        # Do not add overlapping near-duplicates from adjacent pairs.
        if any(abs(float(old.get("start", -1000)) - event["start"]) < 25 for old in events):
            return
        events.insert(0, event)
        _save_live_events(session_id, events[:40])
    except Exception:
        # A failed moment check must never stop the rolling capture process.
        return
    finally:
        for candidate_path in (LIVE_DIR / session_id / "live-analysis.wav", LIVE_DIR / session_id / "live-analysis.txt", LIVE_DIR / session_id / "live-analysis.ts"):
            candidate_path.unlink(missing_ok=True)


def _live_watch(session_id: str):
    last_checked = ""
    last_analysis = 0.0
    while True:
        with LIVE_LOCK:
            state = LIVE_STATE if LIVE_STATE and LIVE_STATE.get("id") == session_id else None
            proc = LIVE_PROCESS
        if not state or not proc:
            break
        row = _live_session_row(session_id)
        if not row:
            break
        folder = LIVE_DIR / session_id / "segments"
        segments = sorted(folder.glob("part-*.ts")) if folder.exists() else []
        pinned = set()
        for event in _live_events(row):
            pinned.update(event.get("segment_names") or [])
        used = sum(path.stat().st_size for path in segments if path.exists())
        limit = int(row["buffer_limit_bytes"])
        while used > limit:
            removable = [path for path in segments[:-1] if path.name not in pinned and path.exists()]
            if not removable:
                with LIVE_LOCK:
                    if LIVE_PROCESS and LIVE_PROCESS.poll() is None:
                        LIVE_PROCESS.terminate()
                with db.LOCK, db.connect() as con:
                    con.execute("UPDATE live_sessions SET state='buffer_full',error=? WHERE id=?",
                                ("Pinned moment segments reached the temporary buffer limit. Dismiss or save an event before restarting capture.", session_id))
                break
            oldest = removable[0]
            try:
                size = oldest.stat().st_size
                oldest.unlink()
                used -= size
                segments.remove(oldest)
            except OSError:
                break
        if state.get("detect_moments") and state.get("detector_state") == "downloading":
            with LIVE_LOCK:
                if LIVE_STATE and LIVE_STATE.get("id") == session_id:
                    LIVE_STATE["detector_progress"] = int(fetch_model.state.get("percent", 0))
        if state.get("detect_moments") and state.get("detector_state") == "ready" and len(segments) >= 3:
            pair = segments[:-1][-2:]
            marker = pair[-1].name
            if marker != last_checked and time.time() - last_analysis >= 25:
                last_checked = marker
                last_analysis = time.time()
                if ASR_LOCK.acquire(blocking=False):
                    def run_analysis(names= [p.name for p in pair]):
                        try:
                            _live_analyse_pair(session_id, names, names[-1])
                        finally:
                            ASR_LOCK.release()
                    LIVE_ANALYSIS.submit(run_analysis)
        if proc.poll() is not None:
            current = _live_session_row(session_id)
            if current and current["state"] == "running":
                with db.LOCK, db.connect() as con:
                    con.execute("UPDATE live_sessions SET state='stopped',error=? WHERE id=?",
                                ("Capture process ended. Check the RTMP source and try again.", session_id))
            break
        time.sleep(2)


@app.get("/api/live")
def live_status():
    with LIVE_LOCK:
        state = LIVE_STATE
    if state:
        return {"session": _live_snapshot(state["id"])}
    with db.connect() as con:
        row = con.execute("SELECT id FROM live_sessions ORDER BY started_at DESC LIMIT 1").fetchone()
    return {"session": _live_snapshot(row["id"]) if row else None}


def _youtube_url_is_supported(parsed) -> bool:
    host = (parsed.hostname or "").lower().rstrip(".")
    return (parsed.scheme.lower() == "https" and not parsed.username and not parsed.password and
            (host == "youtu.be" or host == "youtube.com" or host.endswith(".youtube.com")))


def _request_process_stop(proc: subprocess.Popen):
    if proc.poll() is not None:
        return
    try:
        if os.name == "nt" and hasattr(signal, "CTRL_BREAK_EVENT"):
            proc.send_signal(signal.CTRL_BREAK_EVENT)
        else:
            proc.send_signal(signal.SIGINT)
        try:
            proc.wait(timeout=1.5)
            return
        except subprocess.TimeoutExpired:
            pass
    except (OSError, ValueError):
        pass
    try:
        proc.terminate()
        try:
            proc.wait(timeout=2.0)
            return
        except subprocess.TimeoutExpired:
            proc.kill()
    except (OSError, ValueError):
        pass


def _folder_bytes(folder: Path) -> int:
    try:
        return sum(path.stat().st_size for path in folder.rglob("*") if path.is_file())
    except OSError:
        return 0


def _read_live_capture_error(path: Path) -> str:
    """Return a short, URL-redacted error message for the Live Monitor UI."""
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return ""
    errors = [line.strip() for line in lines if any(k in line.lower() for k in ("error:", "error]", "failed", "could not"))]
    detail = errors[-1] if errors else next((line.strip() for line in reversed(lines) if line.strip()), "")
    detail = re.sub(r"https?://\S+", "[URL]", detail)
    return detail[:360]


def _youtube_live_watch(session_id: str, proc: subprocess.Popen, session_dir: Path, max_bytes: int, output_prefix: Path, log_file=None):
    global LIVE_PROCESS
    while proc.poll() is None:
        row = _live_session_row(session_id)
        if not row:
            _request_process_stop(proc)
            break
        from_live_edge = row["source_type"] == "youtube_live_edge"
        used = _folder_bytes(session_dir)
        state = "stopping" if row["state"] == "stopping" else "downloading"
        if state == "stopping":
            status = "Finalizing and packaging the stream capture."
        elif from_live_edge:
            status = f"Recording YouTube from the live edge; {used / 1024**2:.0f} MB saved"
        else:
            status = f"Capturing YouTube live stream; {used / 1024**2:.0f} MB saved"
        if used > max_bytes and (from_live_edge or not finalizing):
            state = "buffer_full"
            status = "Storage cap reached. Finalizing the partial capture before local analysis."
            with LIVE_LOCK:
                if LIVE_STATE and LIVE_STATE.get("id") == session_id:
                    LIVE_STATE["stop_reason"] = "storage_cap"
            _request_process_stop(proc)
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE live_sessions SET state=?,status_message=? WHERE id=? AND state IN ('downloading','stopping','finalizing','buffer_full')",
                        (state if state != "buffer_full" else "buffer_full", status, session_id))
        time.sleep(2)
    return_code = proc.wait()
    if log_file:
        try:
            log_file.close()
        except Exception:
            pass

    with LIVE_LOCK:
        current_state = LIVE_STATE if LIVE_STATE and LIVE_STATE.get("id") == session_id else {}
        requested_stop = bool(current_state.get("stop_requested"))
        stop_reason = current_state.get("stop_reason", "")

    row = _live_session_row(session_id)
    from_live_edge = bool(row and row["source_type"] == "youtube_live_edge")
    if row and row["state"] in {"stopping", "completed"}:
        requested_stop = True
    diagnostic_log = session_dir / "capture.log" if (session_dir / "capture.log").exists() else (session_dir / "capture.stderr.log" if (session_dir / "capture.stderr.log").exists() else session_dir / "yt-dlp.stderr.log")
    diagnostic = _read_live_capture_error(diagnostic_log)
    candidates = [path for path in session_dir.glob(output_prefix.name + "*")
                 if path.is_file() and path.suffix.lower() in {".mp4", ".mkv", ".mov", ".webm", ".ts"} and path.stat().st_size > 10_000]
    candidates.sort(key=lambda path: (path.suffix.lower() == ".mp4", path.stat().st_size), reverse=True)
    media_file = candidates[0] if candidates else None
    if not media_file or (return_code != 0 and not requested_stop and stop_reason != "storage_cap" and (not media_file or media_file.stat().st_size < 50_000)):
        engine = "Streamlink" if _streamlink_path() else ("yt-dlp" if from_live_edge else "recorder")
        message = ("The capture reached its storage cap before a playable file was finalized." if stop_reason == "storage_cap" and not media_file else
                   f"{engine} ended with code {return_code}. {diagnostic or 'The stream may not expose a compatible live format; confirm the URL and current YouTube support.'}")
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE live_sessions SET state='failed',error=?,status_message=? WHERE id=?",
                        (message, "Capture failed. Check the stream URL and selected capture mode.", session_id))
        with LIVE_LOCK:
            if LIVE_STATE and LIVE_STATE.get("id") == session_id:
                LIVE_STATE["detector_state"] = "off"
                LIVE_PROCESS = None
        return

    try:
        clean_mp4 = session_dir / f"clean_{output_prefix.name}.mp4"
        ffmpeg_bin = media.command_path("ffmpeg") or "ffmpeg"
        remux_cmd = [
            ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(media_file),
            "-c", "copy",
            "-movflags", "+faststart",
            "-avoid_negative_ts", "make_zero",
            str(clean_mp4),
        ]
        media.run(remux_cmd, timeout=90, check=False)
        if clean_mp4.is_file() and clean_mp4.stat().st_size > 10_000:
            try:
                media_file.unlink(missing_ok=True)
            except OSError:
                pass
            media_file = clean_mp4

        project_id = str(uuid.uuid4())
        project_dir = _project_dir(project_id)
        source_dir = project_dir / "source"
        source_dir.mkdir(parents=True, exist_ok=True)
        source_name = "youtube-live-edge" if from_live_edge else "youtube-live-window"
        source = source_dir / f"{source_name}.mp4"
        shutil.move(str(media_file), str(source))
        info = media.inspect(source)
        row = _live_session_row(session_id)
        project_suffix = "YouTube live capture" if from_live_edge else "YouTube live window"
        project_name = f"{row['name']} · {project_suffix}" if row else project_suffix
        _make_project(project_name, source.name, source, "youtube-live", info, project_id=project_id)
        options = AnalyseOptions(max_clips=30, min_seconds=15, max_seconds=60, pause_mode="Gentle", aspect="9:16").model_dump()
        job_id = _create_job(project_id, "analysis", options)
        completion_message = ("Storage cap reached. A playable partial capture was kept; local English analysis has started." if stop_reason == "storage_cap" else
                              f"Partial {'live-edge capture' if from_live_edge else 'window'} finalized at your request. Local English analysis has started." if requested_stop else
                              f"YouTube {'live capture' if from_live_edge else 'window'} finalized. Local English analysis has started.")
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE live_sessions SET state='completed',project_id=?,analysis_job_id=?,error=?,status_message=? WHERE id=?",
                        (project_id, job_id, "Storage cap reached; the finalized partial video was kept." if stop_reason == "storage_cap" else "",
                         completion_message, session_id))
        HEAVY_WORK.submit(_analyse, job_id, project_id, options)
    except Exception as exc:
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE live_sessions SET state='failed',error=?,status_message=? WHERE id=?",
                        (f"The capture was downloaded but could not enter the project workflow: {str(exc)[-500:]}",
                         "Capture finalization needs attention.", session_id))
    finally:
        with LIVE_LOCK:
            if LIVE_STATE and LIVE_STATE.get("id") == session_id:
                LIVE_STATE["detector_state"] = "off"
                LIVE_PROCESS = None


def _start_youtube_live(body: LiveStartRequest, parsed):
    """Capture YouTube live stream using Streamlink with DVR lookback."""
    return _start_youtube_live_edge(body, parsed, dvr_restart=True)


def _start_youtube_live_edge(body: LiveStartRequest, parsed, dvr_restart: bool = False):
    """Record a YouTube livestream with duration limit or manual stop using Streamlink (yt-dlp fallback)."""
    global LIVE_STATE, LIVE_PROCESS
    if not _youtube_url_is_supported(parsed):
        raise HTTPException(422, "Use an HTTPS YouTube livestream URL from youtube.com or youtu.be.")
    with LIVE_LOCK:
        if LIVE_PROCESS and LIVE_PROCESS.poll() is None:
            raise HTTPException(409, "A live capture is already running.")

    streamlink_bin = _streamlink_path()
    if not streamlink_bin and importlib.util.find_spec("yt_dlp") is None:
        raise HTTPException(503, "Neither Streamlink nor yt-dlp is available in the backend environment.")

    settings = db.settings()
    limit_bytes = int(float(settings.get("buffer_limit_gb", 2)) * 1024**3)
    seconds = int(round(body.window_hours * 3600)) if body.window_hours > 0 else 0
    session_id = str(uuid.uuid4())
    session_dir = LIVE_DIR / session_id
    session_dir.mkdir(parents=True, exist_ok=True)
    output_prefix = session_dir / f"cosmic-live-{session_id[:8]}"
    output_file = str(session_dir / f"cosmic-live-{session_id[:8]}.mp4")
    host = (parsed.hostname or "youtube.com").lower()
    safe_url = f"https://{host}/[livestream URL]"
    now = utc_now()
    source_type = "youtube" if dvr_restart else "youtube_live_edge"
    duration_status = (
        f"Recording YouTube live stream for {body.window_hours:g} hr{'s' if body.window_hours > 1 else ''} via Streamlink."
        if seconds > 0
        else "Recording YouTube from live edge via Streamlink; click Stop when ready to auto-clip."
    )
    with db.LOCK, db.connect() as con:
        con.execute(
            "INSERT INTO live_sessions(id,name,input_url,state,started_at,error,buffer_limit_bytes,events_json,source_type,window_seconds,capture_path,status_message) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
            (session_id, (body.name or "YouTube live capture")[:100], safe_url, "downloading", now, "", limit_bytes, "[]",
             source_type, seconds, str(session_dir), duration_status),
        )

    if streamlink_bin:
        args = [
            streamlink_bin,
            "--output", output_file,
            "--force",
        ]
        if dvr_restart:
            args.append("--hls-live-restart")
        if seconds > 0:
            args.extend(["--stream-segmented-duration", f"{seconds}s"])
        args.extend([body.url.strip(), "best"])
    else:
        args = [
            sys.executable, "-m", "yt_dlp", "--no-warnings", "--no-playlist", "--no-part",
            "--format", "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
            "--output", output_file,
        ]
        if seconds > 0:
            args.extend(["--downloader", "ffmpeg", "--downloader-args", f"ffmpeg_i:-t {seconds}"])
        args.append(body.url.strip())

    creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    if os.name == "nt":
        creationflags |= getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
    try:
        log_file = (session_dir / "capture.log").open("w", encoding="utf-8", errors="replace")
        proc = subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=log_file, stderr=subprocess.STDOUT,
                                creationflags=creationflags, start_new_session=os.name != "nt")
    except Exception as exc:
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE live_sessions SET state='failed',error=?,status_message=? WHERE id=?",
                        (f"Live capture could not start: {str(exc)[-300:]}", "Check the live capture installation.", session_id))
        raise HTTPException(503, "Live capture could not be started.") from exc

    with LIVE_LOCK:
        LIVE_PROCESS = proc
        LIVE_STATE = {"id": session_id, "folder": session_dir, "source_type": source_type, "window_seconds": seconds,
                      "detect_moments": False, "detector_state": "off", "detector_progress": 0,
                      "stop_requested": False, "stop_reason": ""}
    threading.Thread(target=_youtube_live_watch, args=(session_id, proc, session_dir, limit_bytes, output_prefix, log_file),
                     name="cosmic-youtube-live-capture", daemon=True).start()
    return {"session": _live_snapshot(session_id)}


@app.post("/api/live/start")
def live_start(body: LiveStartRequest):
    global LIVE_STATE, LIVE_PROCESS
    parsed = urlparse(body.url.strip())
    if body.source_type == "youtube":
        return _start_youtube_live(body, parsed)
    if body.source_type == "youtube_live_edge":
        return _start_youtube_live_edge(body, parsed)
    if body.source_type != "rtmp":
        raise HTTPException(422, "Choose a supported live source type.")
    if parsed.scheme.lower() not in {"rtmp", "rtmps"} or not parsed.hostname:
        raise HTTPException(422, "Live Monitor accepts an authorised RTMP or RTMPS ingest URL.")
    if parsed.username or parsed.password:
        # Keep the secret in memory for FFmpeg, never in SQLite or job logs.
        secret_url = body.url.strip()
    else:
        secret_url = body.url.strip()
    if not body.authorized:
        raise HTTPException(400, "Confirm that you own this stream or have permission to capture it.")
    if not media.command_path("ffmpeg"):
        raise HTTPException(503, "FFmpeg is required for live capture.")
    with LIVE_LOCK:
        if LIVE_PROCESS and LIVE_PROCESS.poll() is None:
            raise HTTPException(409, "A live capture is already running.")
    settings = db.settings()
    limit_gb = float(settings.get("buffer_limit_gb", 2))
    session_id = str(uuid.uuid4())
    session_dir = LIVE_DIR / session_id
    segment_dir = session_dir / "segments"
    segment_dir.mkdir(parents=True, exist_ok=True)
    safe_host = parsed.hostname
    safe_url = f"{parsed.scheme.lower()}://{safe_host}/[private ingest path]"
    now = utc_now()
    with db.LOCK, db.connect() as con:
        con.execute(
            "INSERT INTO live_sessions(id,name,input_url,state,started_at,error,buffer_limit_bytes,events_json) VALUES(?,?,?,?,?,?,?,?)",
            (session_id, (body.name or "Live session")[:100], safe_url, "connecting", now, "", int(limit_gb * 1024**3), "[]"),
        )
    out_template = str(segment_dir / "part-%06d.ts")
    args = [
        media.command_path("ffmpeg"), "-hide_banner", "-nostdin", "-loglevel", "error", "-i", secret_url,
        "-map", "0:v:0", "-map", "0:a?", "-c", "copy", "-f", "segment", "-segment_time", "30",
        "-reset_timestamps", "1", "-segment_format", "mpegts", out_template,
    ]
    try:
        proc = subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except Exception as exc:
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE live_sessions SET state='failed',error=? WHERE id=?", (str(exc)[-300:], session_id))
        raise HTTPException(503, f"Live capture could not start: {str(exc)[-300:]}") from exc
    with LIVE_LOCK:
        LIVE_PROCESS = proc
        LIVE_STATE = {"id": session_id, "folder": session_dir, "started_epoch": time.time(),
                      "detect_moments": body.detect_moments, "detector_state": "ready" if fetch_model.ready() else ("downloading" if body.detect_moments else "off"),
                      "detector_progress": 0, "detector_error": ""}
    time.sleep(0.25)
    if proc.poll() is not None:
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE live_sessions SET state='failed',error=? WHERE id=?",
                        ("FFmpeg could not connect to this RTMP source. Confirm the URL, stream permissions, and that the stream is live.", session_id))
        raise HTTPException(422, "FFmpeg could not connect to this RTMP source. Confirm the URL and try again.")
    with db.LOCK, db.connect() as con:
        con.execute("UPDATE live_sessions SET state='running' WHERE id=?", (session_id,))
    watcher = threading.Thread(target=_live_watch, args=(session_id,), name="cosmic-live-buffer", daemon=True)
    watcher.start()
    if body.detect_moments and not fetch_model.ready():
        threading.Thread(target=_load_live_model, args=(session_id,), name="cosmic-live-model", daemon=True).start()
    return {"session": _live_snapshot(session_id)}


@app.post("/api/live/{session_id}/stop")
def live_stop(session_id: str):
    global LIVE_PROCESS
    row = _live_session_row(session_id)
    if not row:
        raise HTTPException(404, "Live session not found")
    with LIVE_LOCK:
        proc = LIVE_PROCESS if LIVE_STATE and LIVE_STATE.get("id") == session_id else None
        source_type = LIVE_STATE.get("source_type", "rtmp") if LIVE_STATE and LIVE_STATE.get("id") == session_id else row["source_type"]
        if source_type in {"youtube", "youtube_live_edge"} and proc and proc.poll() is None:
            LIVE_STATE["stop_requested"] = True
    if source_type in {"youtube", "youtube_live_edge"} and proc and proc.poll() is None:
        with db.LOCK, db.connect() as con:
            con.execute("UPDATE live_sessions SET state='stopping',status_message=? WHERE id=?",
                        ("Stopping at your request and finalizing the partial YouTube capture.", session_id))
        _request_process_stop(proc)
        return {"session": _live_snapshot(session_id)}
    if proc and proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=8)
        except subprocess.TimeoutExpired:
            proc.kill()
    with db.LOCK, db.connect() as con:
        con.execute("UPDATE live_sessions SET state='stopped' WHERE id=? AND state IN ('running','connecting')", (session_id,))
    with LIVE_LOCK:
        if LIVE_STATE and LIVE_STATE.get("id") == session_id:
            LIVE_PROCESS = None
            LIVE_STATE["detector_state"] = "off"
    return {"session": _live_snapshot(session_id)}


@app.get("/api/live/{session_id}/events/{event_id}/thumbnail")
def live_event_thumbnail(session_id: str, event_id: str):
    row = _live_session_row(session_id)
    if not row:
        raise HTTPException(404, "Live event not found")
    event = next((item for item in _live_events(row) if item.get("id") == event_id), None)
    if not event:
        raise HTTPException(404, "Live event not found")
    path = (LIVE_DIR / session_id / Path(event.get("thumbnail_name", "")).name).resolve()
    if not path.is_relative_to((LIVE_DIR / session_id).resolve()) or not path.is_file():
        raise HTTPException(404, "Live preview image not found")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@app.post("/api/live/{session_id}/events/{event_id}/save")
def save_live_event(session_id: str, event_id: str):
    row = _live_session_row(session_id)
    if not row:
        raise HTTPException(404, "Live event not found")
    events = _live_events(row)
    event = next((item for item in events if item.get("id") == event_id), None)
    if not event:
        raise HTTPException(404, "Live event not found")
    if event.get("saved_project_id"):
        return {"project": _project_summary(event["saved_project_id"])}
    segments_dir = LIVE_DIR / session_id / "segments"
    paths = [segments_dir / Path(name).name for name in event.get("segment_names", [])]
    if not paths or not all(path.is_file() for path in paths):
        raise HTTPException(409, "The temporary source segments have expired. Save moments while they remain in the rolling buffer.")
    project_id = str(uuid.uuid4())
    folder = _project_dir(project_id)
    source_dir = folder / "source"
    previews = folder / "previews"
    source_dir.mkdir(parents=True, exist_ok=True)
    previews.mkdir(parents=True, exist_ok=True)
    source = source_dir / "live-moment.ts"
    playlist = folder / "segments.txt"
    try:
        _concat_segments(paths, playlist, source)
        info = media.inspect(source)
        _make_project(f"{row['name']} · {event['title']}", source.name, source, "live", info, project_id=project_id)
        start = max(0.0, min(float(event.get("local_start", 0)), info["duration"] - 1))
        end = min(info["duration"], max(start + 1, float(event.get("local_end", info["duration"]))))
        if end <= start:
            start, end = 0, min(info["duration"], max(1, info["duration"]))
        clip_thumb = f"clip-{uuid.uuid4().hex[:10]}.jpg"
        media.make_thumbnail(source, previews / clip_thumb, (start + end) / 2)
        clip_id = _add_clip(project_id, {"title": event["title"], "start": start, "end": end,
                                        "text": event["text"], "category": event["category"],
                                        "reason": event["reason"], "score": event["score"],
                                        "thumbnail_name": clip_thumb})
        event["saved_project_id"] = project_id
        event["segment_names"] = []  # project now owns a separate source copy, so the rolling buffer can expire these files
        _save_live_events(session_id, events)
        playlist.unlink(missing_ok=True)
        return {"project": _project_summary(project_id), "clip_id": clip_id}
    except Exception as exc:
        shutil.rmtree(folder, ignore_errors=True)
        raise HTTPException(500, f"Live moment could not be saved: {str(exc)[-600:]}") from exc


@app.delete("/api/live/{session_id}/events/{event_id}")
def dismiss_live_event(session_id: str, event_id: str, confirm: bool = False):
    if not confirm:
        raise HTTPException(400, "Confirm that this live suggestion should be dismissed.")
    row = _live_session_row(session_id)
    if not row:
        raise HTTPException(404, "Live event not found")
    events = _live_events(row)
    match = next((item for item in events if item.get("id") == event_id), None)
    if not match:
        raise HTTPException(404, "Live event not found")
    events = [item for item in events if item.get("id") != event_id]
    _save_live_events(session_id, events)
    if match.get("thumbnail_name"):
        (LIVE_DIR / session_id / Path(match["thumbnail_name"]).name).unlink(missing_ok=True)
    return {"ok": True}


