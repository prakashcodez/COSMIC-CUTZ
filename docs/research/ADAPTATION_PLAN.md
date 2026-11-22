# COSMIC CUTZ — STAGED ADAPTATION & IMPLEMENTATION PLAN
**Plan Baseline:** Post-Audit Implementation Roadmap  
**Guiding Principle:** Safe, vertical slices with end-to-end verification at every stage. Never break existing working code.

---

## 1. Overview of Implementation Stages

```
┌─────────────────────────────────────────────────────────────┐
│ STAGE 0: Checkpoint, Foundation Skeleton & Clean Contracts   │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ STAGE 1: Real Local VOD Ingest, Probing & Clean Export       │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ STAGE 2: faster-whisper ASR & Continuous Highlight Discovery │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ STAGE 3: Clip Editing, Pause Reduction & Batch NVENC Export  │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ STAGE 4: Authorised Live Stream Ingest & Rolling Buffer      │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ STAGE 5 & 6: Creator Memory & Subtitle Studio (Future)       │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Stage-by-Stage Implementation Tasks

### Stage 0: Checkpoint, Foundation Skeleton & Clean Contracts
- **Objective:** Establish the clean FastAPI backend skeleton and API client contracts without modifying the React prototype.
- **Tasks:**
  1. Initialize Python virtual environment (`backend/.venv`) on Python 3.12 with minimal dependencies (`fastapi`, `uvicorn`, `pydantic`, `sqlalchemy`, `aiosqlite`).
  2. Implement `backend/main.py` bound strictly to `127.0.0.1:8765` with health check (`GET /api/health`) and diagnostics endpoints.
  3. Set up SQLite database schema (`backend/database.py`) using SQLAlchemy 2.0 async models for `projects`, `media_assets`, `clips`, `jobs`, and `export_records`.
  4. Configure Vite proxy in `vite.config.mjs` to forward `/api` requests to `127.0.0.1:8765`.
  5. Run `npm run build` and `pytest` to verify zero regressions.

---

### Stage 1: Real Local VOD Vertical Slice (Single File Ingest to Render)
- **Objective:** Import one local video file, probe it with FFprobe, persist project state, set a manual continuous clip interval, and render a clean MP4 via FFmpeg.
- **Tasks:**
  1. Implement `POST /api/projects/import` supporting file streaming and local file path resolution.
  2. Implement `backend/services/media/probe.py` using `ffprobe -show_format -show_streams -print_format json` to extract duration, resolution, codecs, fps, and audio tracks.
  3. Generate thumbnail image (`thumb.jpg`) and browser-compatible preview proxy if source is unsupported by HTML5 video.
  4. Implement `POST /api/projects/{id}/export` to render a manual continuous interval via FFmpeg (`-ss`, `-to`, `-c:v h264_nvenc` with CPU fallback).
  5. Decode and probe the exported MP4 to verify audio/video synchronization, frame rate, and exact time boundaries.
  6. Verify that original source media files are never altered or deleted.

---

### Stage 2: AI Candidate Discovery & Speech Transcription
- **Objective:** Extract audio, transcribe speech with word-level timestamps, and generate ranked, continuous-interval highlight candidates with human-readable evidence.
- **Tasks:**
  1. Integrate `faster-whisper` (`backend/services/transcription/`) using `base` or `small` model with CTranslate2 int8 quantization.
  2. Port Chopify's `evidence.py` (`backend/services/highlights/audio_evidence.py`) to compute RMS, peak energy, spectral flux, and rolling baseline.
  3. Port Cutroom's grounded rubric evaluation (`backend/services/highlights/ranker.py`) to discover clips based on hooks, questions, punchlines, and speech energy.
  4. Enforce **Critical Continuity Invariant:** every candidate must represent a single, unbroken chronological segment from the source timeline.
  5. Display candidate cards in the React UI with start/end timecodes, duration, title, category, priority score, and reason explanation.
  6. Enable user accept/reject actions (rejected candidates remain recoverable in UI).

---

### Stage 3: Interactive Clip Editing, Pause Reduction & Batch Export
- **Objective:** Provide individual clip trimming, conservative pause tightening, flexible framing presets, and sequential batch export.
- **Tasks:**
  1. Connect React clip editor to backend clip update API (`PUT /api/projects/{id}/clips/{clip_id}`).
  2. Port Chopify's `tighten.py` (`backend/services/editing/tighten.py`) for conservative pause reduction:
     - Off, Gentle (default), Balanced, Aggressive.
     - Preserves 0.15s boundaries before and after words; removes filler words (`um`, `uh`).
     - Remaps word timestamps for captions without desync.
  3. Implement framing controls: 9:16 vertical, 16:9 landscape, 1:1 square, and custom crop with fit/fill blurred background padding.
  4. Implement sequential batch export queue in FastAPI:
     - Exports selected or all approved clips one by one to safeguard 6 GB VRAM and 16 GB RAM.
     - Exposes export progress percentage via SSE / WebSocket.
     - Offers 720p, 1080p, 1440p, and 4K output profiles with NVENC acceleration.
  5. Implement safe temporary file cleanup:
     - User-initiated cleanup removes disposable proxies and intermediate chunks.
     - Protects original source files, project records, and final exports.

---

### Stage 4: Authorised Live Stream Ingest & Rolling Buffer
- **Objective:** Ingest direct local OBS/RTMP feeds without blocking video recording when AI inference is active.
- **Tasks:**
  1. Package or invoke `MediaMTX` standalone binary to receive local OBS RTMP feeds on `rtmp://127.0.0.1:1935/live`.
  2. Implement an asynchronous persistent stream recorder splitting the stream into 4-second bounded segments (Clipit/PeakCut design).
  3. Implement a disk-capped rolling buffer (e.g. max 5 GB / 60 minutes) that auto-expires unselected segments.
  4. Pin/protect segments associated with candidate clips under review or rendering.
  5. Decouple recorder process completely from AI worker; if analysis falls behind, stream recording continues uninterrupted.

---

### Stages 5 & 6: Creator Memory & Subtitle Studio (Future Modules)
- **Creator Memory:** Reference video ingestion, pacing metrics, hook databases, and feedback loops.
- **Subtitle Studio:** English/Tamil transcripts, Tanglish transliteration (`IndicXlit`), English translation (`IndicTrans2`), and ASS styling.
- *Strict Rule:* Keep Stages 5 and 6 completely isolated from the V1 critical path.
