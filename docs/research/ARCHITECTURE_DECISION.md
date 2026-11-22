# COSMIC CUTZ — ARCHITECTURE DECISION RECORD (ADR)
**Decision Status:** Final Recommendation  
**Date:** 19 November 2026  
**Decision Title:** Selection of Application Architecture, Runtime Boundaries, and Process Model.

---

## 1. Context and Problem Statement

Cosmic Cutz requires:
1. A cinematic, designer-led web UI with high responsiveness and custom controls (timeline, waveform, framing simulator, candidate cards, batch queue).
2. Deep native integration with local hardware: NVIDIA RTX 4050 6GB VRAM, NVENC hardware encoder, FFmpeg/FFprobe binaries, local SQLite database, and local filesystem access.
3. Compatibility with Windows 11 without requiring Docker.
4. Total local privacy and a ₹0 recurring budget.
5. Freedom to optionally package as a standalone desktop installer or run as a local web companion.

Five architectural options were evaluated.

---

## 2. Evaluation of Architectural Options

### Option A — React + TypeScript Web UI + Python/FastAPI Local Processing Engine
- **Structure:** 
  - Frontend: React 19 + TypeScript + Vite running in the user's browser (or served locally).
  - Backend: Python 3.12 + FastAPI daemon bound to loopback `127.0.0.1:8765`.
  - Database: Local SQLite file managed via SQLAlchemy/asyncio.
  - Processing: Native FFmpeg/FFprobe subprocesses, faster-whisper (CTranslate2), OpenCV.
  - Communication: REST API for actions, Server-Sent Events (SSE) or WebSockets for real-time job progress.
- **Advantages:**
  - **Best Alignment:** Matches the user's explicit preference and the existing prototype stack.
  - **Decoupled Development:** Frontend UI components and backend AI/media workers can be developed, tested, and upgraded completely independently.
  - **Future Extensibility:** The exact same React UI can eventually be hosted on the web, communicating with the local engine via a secure pairing token.
  - **Python AI Ecosystem:** Direct access to faster-whisper, PySceneDetect, NumPy, and OpenCV without language bridges or C++ compilation barriers.
- **Risks & Mitigation:**
  - *Risk:* Browser file access security boundaries (browsers cannot pass full native file paths like `C:\Videos\podcast.mp4` due to security sandboxing).
  - *Mitigation:* Implement a native OS file-picker endpoint in the local FastAPI engine (using Python `tkinter.filedialog` or standard file streaming).

### Option B — Tauri 2 + React + Python Sidecar
- **Structure:** Tauri 2 desktop shell wrapping the React UI, spawning the Python FastAPI engine as an embedded sidecar.
- **Assessment:** Excellent secondary packaging path. In fact, `AI Video Clipping Studio` includes a scaffolded Tauri 2 desktop shell in `apps/desktop`. However, Rust toolchain installation is an unnecessary friction point for V1 development. Can be adopted later for zero-setup installer packaging.

### Option C — Electron + React + Python / Node Media Services
- **Structure:** Desktop application bundled with Electron (e.g., HotClip, PaunClip, CutScript).
- **Assessment:** High RAM overhead (~300–500 MB base for Chromium runtime). Tightly couples frontend to Electron IPC. Rejected for V1 in favor of the lightweight web + local agent model.

### Option D — Desktop-Only Python UI (PySide6 / PyQt6)
- **Structure:** Pure desktop app using Qt widgets (e.g., clipper-studio).
- **Assessment:** Strongly rejected. The user explicitly rejected desktop-only PySide6 in favor of a modern, publishable React/TypeScript web experience. Monolithic Qt files (`main_window.py` >3,000 lines) impede modularity.

### Option E — Browser-Only or Hosted Cloud Architecture
- **Structure:** SaaS web application processing video on remote cloud GPU servers.
- **Assessment:** Strongly rejected. Completely violates the ₹0 recurring budget constraint (cloud GPU costs $0.50–$2.00/hour). Violates local privacy requirements.

---

## 3. Final Decision: Option A (React + TypeScript Web UI + Python/FastAPI Local Engine)

Cosmic Cutz adopts **Option A** as the primary architecture for Version 1:

```
┌─────────────────────────────────────────────────────────────┐
│                   COSMIC CUTZ WEB CLIENT                    │
│            React 19 + TypeScript + Vite (Port 5173)         │
│  - Timeline & Waveform View       - Framing Preset Selector │
│  - Candidate Review Gallery       - Batch Export Queue      │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP REST & SSE / WebSocket
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                 LOCAL PYTHON MEDIA ENGINE                   │
│          FastAPI Daemon on Loopback 127.0.0.1:8765          │
├──────────────────────────────┬──────────────────────────────┤
│ API Layer                    │ Core Services                │
│  - /projects                 │  - Media Service (FFprobe)   │
│  - /clips                    │  - ASR (faster-whisper)      │
│  - /highlights               │  - Evidence (Chopify audio)  │
│  - /export                   │  - Pause Reducer (tighten)   │
├──────────────────────────────┼──────────────────────────────┤
│ Background Worker Queue      │ Persistence Layer            │
│  - Serial GPU Worker (1x)    │  - SQLite 3 (ACID)           │
│  - Deduplication & Recovery  │  - Non-destructive EDL       │
└──────────────────────────────┴──────────────────────────────┘
                               │ Subprocess Argument Lists
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                   LOCAL HARDWARE & MEDIA                    │
│  - FFmpeg / FFprobe (NVENC Hardware Accelerated H.264)      │
│  - NVIDIA RTX 4050 (6GB VRAM) & Windows 11 Filesystem       │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. Local Service Security Specification

Because the local FastAPI daemon processes local files, strict security gates are established:
1. **Loopback Binding Only:** The server binds strictly to `127.0.0.1`. It never listens on `0.0.0.0` or local network interfaces by default.
2. **CORS & Origin Allowlist:** The server allows requests solely from `http://localhost:5173`, `http://127.0.0.1:5173`, or the designated local application origin.
3. **No Shell Invocations:** All subprocess calls use array-based parameter lists (`subprocess.Popen([cmd, arg1, ...])`). `shell=True` is strictly prohibited.
4. **Path Traversal Prevention:** All file paths received via API are resolved with `pathlib.Path.resolve()` and validated against permitted workspace/import directories.
5. **Secure Local Pairing:** If the frontend is ever hosted remotely in a future stage, communication will require a cryptographically generated pairing token stored in local user app data.
