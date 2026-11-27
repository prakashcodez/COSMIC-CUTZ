# Cosmic Cutz

> **Project Status:** Active Development — **~65% Complete** (Core local V1 clipping engine, speech/audio pipeline, batch export, and Cosmic Cutz 2.0 desktop workbench are implemented; V2 timeline/caption/round-trip capabilities and multi-hour benchmarks are in active development.)

**Cosmic Cutz** is a local-first, AI-assisted video clipping and creator workstation for Windows 11. It ingests local footage or supported public VOD/live sources, runs offline speech recognition and spectral audio/scene analysis on your own hardware, proposes continuous candidate clips with explicit source timecodes, supports non-destructive per-clip framing and trimming, and exports clean renders in batches without touching original media.

No cloud AI keys, subscriptions, or Docker services are required.

---

## Development Progress (~65% Overall)

Cosmic Cutz is actively being built toward a full V2 creator studio. The breakdown below reflects actual implemented code in this repository versus remaining work:

| Module | Progress | Implemented Scope | Remaining / In Progress |
|---|---:|---|---|
| **App Shell, Theme & Routing** | **90%** | React 19 + Vite 6 workbench, dark/light theme parity, Phosphor duotone sidebar, URL query/hash state sync, `ErrorBoundary`, `ConfirmModal`, custom accessible selects | Notification center drawer, remaining `<select>` replacements in Create & MomentBrowser |
| **Home Dashboard & Telemetry** | **85%** | Live polling telemetry (`CPU`, `GPU / RTX 4050`, `VRAM`, `RAM`, `SSD`), local AI readiness badge, workflow Quick Start cards, recent projects | Custom telemetry thresholds and richer historical usage filtering |
| **Source Intake & VOD Import** | **75%** | Drag/drop & file picker (`MP4`, `MOV`, `MKV`, `AVI`, `WebM`, `M4V`, `TS` up to 4K), safe project copy isolation, `yt-dlp` VOD URL import, FFprobe validation | Direct-Edit bypass (open editor without AI analysis), bounded time-range VOD fetch, SRT/script attach |
| **Local AI Speech & Evidence Engine** | **70%** | Loopback FastAPI (`127.0.0.1:8765`), SQLite WAL store, sequential worker pool, offline `sherpa-onnx` Parakeet TDT `0.6B int8` ASR, 16 kHz spectral flux / RMS / boundary-trough & scene signals | Multilingual / Tamil-Tanglish ASR evaluation, GPU ASR tuning, long-source RAM/VRAM benchmarks |
| **3-Pane Editing Studio & Review** | **65%** | Search/filter/sort `MomentBrowser`, accept/reject/restore decisions, bounded `[start, end]` playback, pause-cut skip preview, `9:16` / `16:9` / `1:1` / `Source` / `Custom` aspect ratios, zoom (`70–180%`), pan/tilt focal presets, 40-step undo/redo, autosave | Clip-relative `TimelineTrack` ruler normalization, animated Smart Captions track, Dual-Region Split-Cam compositor, AE/Premiere round-trip manifest |
| **Batch Export & Settings 2.0** | **75%** | Sequential FFmpeg export queue (pause/resume/cancel/retry), H.264 & HEVC, NVENC toggle + CPU fallback, `720p` / `1080p` / `1440p` / `2160p (4K)` presets, Windows foreground folder picker & quick presets, 6-tab Settings UI, protected cache purge | Empirical 4K / multi-hour export validation, dense table view for 100+ projects/clips, dedicated user overlay/SFX library in Assets |
| **Live Monitor & Stream Capture** | **55%** | Authorized RTMP/RTMPS rolling buffer with live event queue, plus token-free Streamlink YouTube live-edge & `--hls-live-restart` capture with automatic local analysis handoff | Reconcile legacy `ytarchive` UI labels with Streamlink backend, empirical bounded DVR rewind accuracy checks |

---

## UI Screenshots

### Home Dashboard (Dark & Light Themes)
![Cosmic Cutz Home Dashboard - Dark Mode](docs/screenshots/home-dark.png)

![Cosmic Cutz Home Dashboard - Light Mode](docs/screenshots/home-light.png)

### Source Intake Workspace (`Create`)
![Cosmic Cutz Create Workspace](docs/screenshots/create-workspace.png)

### 3-Pane Editing Studio (Preview, Framing Inspector & Timeline)
![Cosmic Cutz Editing Studio](docs/screenshots/studio-editor.png)

### Settings 2.0 (Export Presets, Storage Safety & System Diagnostics)
![Cosmic Cutz Settings - Export Defaults](docs/screenshots/settings-export.png)

![Cosmic Cutz Settings - Storage and AI Engine](docs/screenshots/settings-storage.png)

![Cosmic Cutz Settings - System Diagnostics](docs/screenshots/settings-diagnostics.png)

---

## Architecture & Tech Stack

### Frontend (`src/`)
- **Framework:** React `19.2.0` + Vite `6.4.2` (JSX)
- **Icons & Typography:** `@phosphor-icons/react` (duotone icons), locally bundled `@fontsource/inter` and `@fontsource/sora`
- **State & Safety:** URL query/hash navigation (`?screen=...#...`), global `ErrorBoundary`, non-destructive 40-step clip draft undo/redo history, custom keyboard-accessible dropdowns (`CustomSelect`)

### Local Media & AI Engine (`backend/`)
- **API & Persistence:** Python `3.12`, FastAPI + Uvicorn pinned to `127.0.0.1:8765`, SQLite in `WAL` mode (`cosmic-cutz.sqlite3`)
- **Media Processing:** Local `ffmpeg` / `ffprobe` subprocesses, H.264/HEVC sequential batch rendering with optional NVIDIA NVENC acceleration and automatic CPU fallback
- **Speech & Highlight Evidence:**
  - Offline ASR via `sherpa-onnx` (`sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8`, ~480 MB one-time download stored in `%LOCALAPPDATA%\CosmicCutz`)
  - 50 ms / 16 kHz Hanning-windowed FFT spectral flux, RMS energy baseline, high-band ratio, and quiet boundary-trough alignment in `backend/evidence.py`
  - Scene change timestamps and frame thumbnail extraction in `backend/media.py`
- **Live & VOD Intake:** `yt-dlp` for supported single public VODs; `streamlink` (`8.6.3`) and FFmpeg RTMP rolling buffer for live streams

---

## Running Locally on Windows

### Prerequisites
- **Node.js** (18+ recommended)
- **Python 3.12**
- **FFmpeg & FFprobe** available on `PATH`

### Setup & Start

```powershell
npm install
npm run setup:backend
npm run dev
```

Open `http://127.0.0.1:5173/`. `npm run dev` launches both the Vite frontend (`127.0.0.1:5173`, strict port) and the loopback FastAPI engine (`127.0.0.1:8765`) together; stop both cleanly with `Ctrl+C`.

- **Separate processes:** `npm run dev:backend` and `npm run dev:ui`
- **Workspace storage:** `%LOCALAPPDATA%\CosmicCutz` by default (originals are never modified; temporary analysis caches can be purged from **Settings → Storage** without affecting sources, projects, or exports)
- **Speech model note:** First-time clip analysis downloads the Parakeet English model once (~480 MB); subsequent transcription runs 100% offline.

---

## Build, Verification & Known Limits

```powershell
npm run build
npm run test:sites
backend\.venv\Scripts\python.exe -m compileall -q backend
```

### Verified So Far
- `npm run build`: Passes cleanly (Vite `dist/client`, Sites edge worker `dist/server/index.js`, `dist/.openai/hosting.json`).
- `npm run test:sites`: 4/4 packaging & routing tests pass (`tests/sites-worker.test.mjs`).
- Python bytecode compilation (`compileall -q backend`): Passes without syntax errors.
- End-to-end synthetic media smoke check: Verified local 27.87s H.264/AAC ingest, local English Parakeet transcription, waveform extraction, per-clip pause cut (`2s`), 720p 9:16 H.264/AAC export, and automatic temporary WAV cleanup (`docs/test-results.md`).

### Current Limitations (Under Active Development)
- **4K, multi-hour VODs, and real-world throughput/VRAM benchmarks** have not yet been formally profiled across long creator recordings.
- **Speech recognition** is currently English-only (`Parakeet TDT 0.6B int8`); Tamil/Tanglish and multilingual support remain in planned evaluation.
- **V2 Studio upgrades** currently in planning/development: animated Smart Captions track, Dual-Region Split-Cam (camera + gameplay) layout, Direct-Edit mode (bypassing auto-clipping), and Premiere/After Effects round-trip revision manifests.
- **Live Capture accuracy:** Bounded YouTube DVR rewind offset guarantees vary by upstream stream retention and still require wider multi-stream validation.

---

## Repository Structure

```text
├── backend/
│   ├── main.py              # FastAPI REST endpoints, workers, live capture & batch export
│   ├── database.py          # SQLite WAL schema & queries
│   ├── media.py             # FFmpeg/FFprobe inspection, thumbnails & scene signals
│   ├── evidence.py          # Spectral flux, RMS baseline & candidate scoring
│   └── upstream/peakcut/    # Vendored MIT Parakeet inference & model loader
├── src/
│   ├── App.jsx              # Root router, project/job polling & workflow screens
│   ├── api.js               # Local API client
│   ├── components/          # Sidebar, TitleBar, CustomSelect, ConfirmModal, ErrorBoundary
│   ├── features/
│   │   ├── home/            # Home dashboard, Quick Start, hardware telemetry
│   │   ├── studio/          # 3-pane Editing Studio (MomentBrowser, VideoCanvas, TimelineTrack, ClipInspector)
│   │   └── settings/        # 6-tab Settings 2.0 workspace
│   └── themes/              # Dark & light graphite-red theme tokens
├── docs/
│   ├── screenshots/         # App UI screenshots
│   ├── architecture-decision.md
│   ├── implementation-roadmap.md
│   └── test-results.md
├── scripts/                 # Unified dev launcher, backend setup & Sites build scripts
├── worker/ & tests/         # OpenAI Sites edge worker & packaging tests
└── THIRD_PARTY_NOTICES.md   # Upstream licences & dependency attributions
```

---

## Third-Party Attributions & Licences

Selected Parakeet speech inference modules are vendored from [PeakCut](https://github.com/haziqahmedqasmi/PeakCut) under its MIT License (`backend/upstream/peakcut/LICENSE`). Frontend icons (`@phosphor-icons/react`), fonts (`Inter`, `Sora` under SIL OFL 1.1), `FFmpeg`/`FFprobe`, `yt-dlp`, and `streamlink` remain governed by their respective upstream licences. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [docs/licence-register.md](docs/licence-register.md).
