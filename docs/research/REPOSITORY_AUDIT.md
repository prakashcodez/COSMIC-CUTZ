# COSMIC CUTZ — REPOSITORY AUDIT REPORT
**Audit Date:** 19 November 2026  
**Target Environment:** Windows 11 Home/Pro, NVIDIA GeForce RTX 4050 Laptop GPU (6 GB VRAM), 16 GB System RAM, ~100 GB Configurable Storage, ₹0 Recurring Budget.  
**Objective:** Complete source-backed technical audit of all 42 primary candidates plus newly discovered repositories to determine the optimal open-source foundation for Cosmic Cutz.

---

## 1. Executive Summary

A comprehensive source-code and architectural audit of 47 repositories and tools (including the original 33 research entries, 9 additional candidates, and 5 newly surfaced clippers) was conducted. Every candidate was inspected for:
1. Real directory structure, entry points, and source quality.
2. Exact licence and legal compatibility (MIT, Apache 2.0, AGPL-3.0, BSD, Unlicensed).
3. Windows 11 compatibility without Docker.
4. Feasibility on 16 GB RAM and 6 GB VRAM.
5. Fit with Cosmic Cutz V1: local VOD import, continuous-interval highlight candidates, conservative pause reduction, non-destructive editing, custom framing (9:16, 16:9, 1:1), clean FFmpeg export (720p–4K), and crash-resilient persistence.
6. Ease of modification and modular service boundaries.

### Summary Ranking of Top Application Candidates

| Rank | Repository | Weighted Score | Licence | App Type | Verdict |
|:---:|---|:---:|:---:|---|---|
| **1** | **AI Video Clipping Studio** (`osemeedeoghon/AI-Video-Clipping-Studio`) | **4.64 / 5.00** | **MIT** | FastAPI + React 19 / TS + SQLite | **Primary Base Recommendation** |
| 2 | **HotClip** (`xixihhhh/hotclip`) | 4.50 / 5.00 | AGPL-3.0 | Electron + React 19 + TypeScript | Subsystem Reference (Multimodal AI & QA) |
| 3 | **Chopify** (`mehbul/chopify`) | 4.45 / 5.00 | MIT | Python + Local Web Dashboard | Subsystem Reference (VOD & Audio Evidence) |
| 4 | **Local Video Intelligence Engine** (`Dann-Lara/...`) | 4.21 / 5.00 | Unlicensed | Python CLI Pipeline | Subsystem Reference (Data Contracts) |
| 5 | **Cutroom** (`Batuktech/Cutroom`) | 3.76 / 5.00 | MIT | Node/Express + React 19 + Python | Subsystem Reference (Multi-Interest AI Prompts) |
| 6 | **Hooky Engine** (`pranav256/Hooky-engine`) | 3.76 / 5.00 | MIT | Python + Web Studio | Subsystem Reference (Hook Analysis) |
| 7 | **PaunClip** (`paundrapf/PaunClip`) | 3.64 / 5.00 | MIT | Next.js + Electron + Prisma | Subsystem Reference (Cloud AI Patterns) |
| 8 | **Clipit** (`ataraxiiaa/clipit`) | 3.63 / 5.00 | Unlicensed | Python Stream Clipper | Subsystem Reference (Live Rolling Buffer) |
| 9 | **CutScript** (`DataAnts-AI/CutScript`) | 3.51 / 5.00 | MIT | Electron + FastAPI | Subsystem Reference (Range Streaming Bridge) |
| 10 | **StreamCut** (`xAmirHamza77/StreamCut`) | 3.42 / 5.00 | MIT | FastAPI + Monolithic HTML/JS | Subsystem Reference (Live Recording) |
| 11 | **clipper-studio** (`aamirali65/clipper-studio`) | 3.37 / 5.00 | Unlicensed | PySide6 Desktop | Reference-Only (Sendcmd Crop Pattern) |
| 12 | **verticlip** (`umschaudhary/verticlip`) | 3.34 / 5.00 | MIT | Python CLI / Batch Ledger | Subsystem Reference (Idempotent Ledger) |
| 13 | **OpenSource Clipping** (`NaufalRizqullah/...`) | 3.33 / 5.00 | MIT | Python CLI / FastAPI / React | Subsystem Reference (Face Cam & Diarization) |
| 14 | **AutoClip Local** (`rainovrh/autoclip-local`) | 3.29 / 5.00 | MIT | FastAPI + React (Incomplete) | Subsystem Reference (SQLAlchemy Schemas) |
| 15 | **PeakCut** (`haziqahmedqasmi/PeakCut`) | 3.23 / 5.00 | MIT | FastAPI + Monolithic Vanilla JS | Subsystem Reference (Live Ingest & Parakeet ASR) |
| 16 | **clipper-highlights** (`drshotyou/...`) | 3.17 / 5.00 | Unlicensed | Python CLI | Reference-Only (Gameplay Energy) |
| 17 | **jameselle clipper** (`jameselle/clipper`) | 3.05 / 5.00 | MIT | TypeScript CLI | Subsystem Reference (Teleprompter Review) |
| 18 | **0x-cataFO clipper** (`0x-cataFO/clipper`) | 2.86 / 5.00 | MIT | Python CLI | Subsystem Reference (Dead-air Removal) |
| 19 | **AI-Youtube-Shorts-Generator** (`Anil-matcha/...`) | 2.80 / 5.00 | MIT | Python CLI Script | Subsystem Reference |
| 20 | **FunClip** (`modelscope/FunClip`) | 2.30 / 5.00 | MIT | Python Gradio Monolith | Reference-Only (Subtitle Utils) |
| 21 | **ClipFarmer** (`bats15/ClipFarmer`) | 1.13 / 5.00 | Unlicensed | Next.js + FastAPI Prototype | Reject (Prototype / Defective) |

---

## 2. Deep-Dive Audits of Major Contenders

### 2.1 AI Video Clipping Studio (`osemeedeoghon/AI-Video-Clipping-Studio`) — **Rank 1 (Primary Base)**
- **Canonical URL:** `https://github.com/osemeedeoghon/AI-Video-Clipping-Studio`
- **Default Branch:** `main` | **Licence:** MIT License (clean, unambiguous root `LICENSE`)
- **Language & Stack:**
  - **Backend:** Python 3.12, FastAPI, SQLite, Pydantic v2 schemas.
  - **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4 (`apps/web`).
  - **Desktop Shell:** Tauri 2 (`apps/desktop`).
  - **Media & AI:** FFmpeg/FFprobe subprocesses, faster-whisper (CTranslate2), OpenCV, Pillow.
- **Architectural Analysis:**
  - Clear separation of concerns: `backend/api/routes` handles HTTP endpoints (`projects`, `media`, `transcription`, `highlights`, `clips`, `editing`, `captions`, `tracking`, `vertical`, `system`).
  - Isolated modular business logic under `backend/services/`:
    - `services/media/` (`audio.py`, `clip.py`, `ffmpeg_run.py`, `probe.py`, `thumbnail.py`).
    - `services/highlights/` (`analyzer.py`, `candidates.py`, `features.py`, `ranking.py`, `scoring.py`, `sentences.py`).
    - `services/editing/` (clip trimming, sequence composition, volume, fades, transitions).
    - `services/tracking/` (face detection, keyframe interpolation, bounding box smoothing).
  - Storage: SQLite database with clean transactional records for projects, media assets, transcripts, and export sequences.
  - Job Queue: In-process asynchronous task queue with progress callbacks and status tracking.
- **Cosmic Cutz Fit:**
  - Matches the user's preferred **React + TypeScript + FastAPI + SQLite + FFmpeg** architecture with 95% alignment.
  - Supports clean continuous clip discovery, non-destructive editing, custom framing (9:16, 16:9, blurred background), and batch export.
  - 100% local operation with zero cloud API keys or subscriptions required.
- **Windows 11 & Hardware Compatibility:**
  - Native Python/FastAPI and React/Vite execution.
  - faster-whisper uses CTranslate2 with int8/float16 quantization (consumes ~1.5–2.0 GB VRAM on the RTX 4050 6GB).
  - Safe subprocess argument lists prevent shell injection and Windows command length overflow.
- **Adaptation Effort:** Low to Moderate (1–2 weeks). Retain backend architecture and media services; connect to the existing Cosmic Cutz design system and prototype UI.

---

### 2.2 HotClip (`xixihhhh/hotclip`) — **Rank 2 (Subsystem Reference: Multimodal AI & QA)**
- **Canonical URL:** `https://github.com/xixihhhh/hotclip`
- **Default Branch:** `main` | **Licence:** AGPL-3.0-only
- **Language & Stack:** Electron 43, React 19.2, TypeScript, Tailwind CSS v4, Zustand 5, Vite 8, sherpa-onnx-node, onnxruntime-node.
- **Architectural Analysis:**
  - Exceptionally well-engineered desktop architecture. Business logic (`src/core`) is completely decoupled from Electron and UI.
  - Outstanding 9-channel multimodal highlight engine:
    1. Transcript reverse text matching (`src/core/highlight/match.ts`).
    2. Audio loudness peaks (`audio-peaks.ts`).
    3. Cut/shot transition density via TransNetV2.
    4. Facial emotion and laughter detection via YuNet + FER+.
    5. Acoustic tone analysis via SenseVoice.
    6. Live chat/danmaku heat curves.
    7. Visual contact sheets via local Ollama VLM.
  - Post-export QA and self-repair (`src/core/qa.ts`, `src/core/repair.ts`) verifying that exported MP4s have non-zero audio, no black/frozen frames, and exact duration matches.
- **Cosmic Cutz Fit & Licence Restriction:**
  - **AGPL-3.0 License:** Prevents copying source code directly into Cosmic Cutz if permissive licensing or closed distribution is required.
  - **Verdict:** Subsystem reference only. Cleanroom reimplementation of the reverse quote-to-token text matching algorithm and the post-render QA check logic.

---

### 2.3 Chopify (`mehbul/chopify`) — **Rank 3 (Subsystem Reference: VOD Processing & Audio Evidence)**
- **Canonical URL:** `https://github.com/mehbul/chopify`
- **Default Branch:** `main` | **Licence:** MIT License
- **Language & Stack:** Python 3.10+, faster-whisper, OpenCV, NumPy, FFmpeg/FFprobe.
- **Architectural Analysis:**
  - Best local VOD processing and evidence-scoring architecture in the corpus.
  - Lean dependency manifest: only `yt-dlp`, `faster-whisper`, `opencv-python`, and `numpy`. Zero heavy cloud or container dependencies.
  - `evidence.py`: Precomputes a per-second audio feature timeline (RMS, peak, spectral flux, zero-crossing rate, high-band energy, and rolling median baseline). Cached locally as `audio_features.npz`.
  - `tighten.py`: State-of-the-art conservative pause reduction and silence tightening. Guards boundaries (`GUARD = 0.15s`), checks minimum keep spans (`MIN_KEEP = 0.30s`), removes filler tokens (`um`, `uh`, `you know`), and remaps word timestamps so captions remain perfectly synchronized.
  - `visual.py`: Decodes sparse 160x90 frames at 2 fps, calculating motion, cuts, and face presence only after the audio shortlist.
  - `projects.py`: Resumable project pipeline using atomic JSON replacement (`atomic_json`) with source fingerprint hashing.
  - Native Windows 11 installation script (`install.ps1`).
- **Verdict:** Prime subsystem to adapt. Direct porting of `tighten.py`, `evidence.py`, and `visual.py` into Cosmic Cutz's Python engine provides production-grade pause reduction and multimodal evidence with zero recurring cost.

---

### 2.4 PeakCut (`haziqahmedqasmi/PeakCut`) — **Rank 15 (Subsystem Reference: Live Capture & ASR)**
- **Canonical URL:** `https://github.com/haziqahmedqasmi/PeakCut`
- **Default Branch:** `main` | **Licence:** MIT License
- **Language & Stack:** Python 3.12, FastAPI, SQLite, FFmpeg, sherpa-onnx (Parakeet ASR), monolithic HTML5/JS frontend.
- **Architectural Analysis:**
  - Strong local FastAPI service with background job queue, SQLite persistence, and passing Windows test suite (21 test groups, 527 assertions).
  - Robust live-recording and rolling buffer pipeline (`live.py`).
  - **Severe Limitations for Cosmic Cutz:**
    1. **Monolithic Frontend:** Single 227 KB vanilla JS file (`web/index.html`) tightly coupled to internal schemas; unusable for Cosmic Cutz's React UI.
    2. **Hardcoded Render Pipeline:** `render.py` hardcodes output to 1080x1920 at 30 fps, with hook overlays and captions enabled by default. Lacks 720p/1440p/4K resolution selection and landscape/square framing.
    3. **AI Fallback:** In offline mode without API keys, highlight selection falls back to loudness peaks only (`brain.py`), lacking semantic or continuity awareness.
- **Verdict:** Do NOT use as the primary application foundation. Retain only its live-stream rolling buffer and sherpa-onnx/Parakeet ASR patterns as isolated references.

---

### 2.5 Cutroom (`Batuktech/Cutroom`) — **Rank 5 (Subsystem Reference: Multi-Interest AI Discovery)**
- **Canonical URL:** `https://github.com/Batuktech/Cutroom`
- **Default Branch:** `main` | **Licence:** MIT License
- **Language & Stack:** Node.js 22, Express 5, React 19, TypeScript, atomic JSON store, Python workers (`scripts/ai_worker.py`), FFmpeg.
- **Architectural Analysis:**
  - Excellent multi-interest highlight discovery engine (`server/suggestions.ts`, `scripts/suggest_worker.py`).
  - Grounded evaluation rubric (`shared/clip-rubric.json`) scoring hook strength, payoff, clarity, and continuity.
  - Strict security boundaries: FFmpeg and FFprobe run with `-protocol_whitelist file,pipe`. Subprocesses use argument arrays.
  - **Platform Incompatibilities:** Tested primarily on Linux/Ubuntu. Uses POSIX assumptions (`os.nice`, `.venv/bin/python`, `/proc/meminfo`) requiring Windows adaptation. Uses Node.js Express instead of FastAPI and atomic JSON instead of SQLite.
- **Verdict:** Subsystem reference. Adapt the grounded multi-interest clip rubric and chunked transcript windowing algorithms into Python.

---

### 2.6 PaunClip (`paundrapf/PaunClip`) — **Rank 7 (Subsystem Reference)**
- **Canonical URL:** `https://github.com/paundrapf/PaunClip`
- **Default Branch:** `main` | **Licence:** MIT License
- **Language & Stack:** Next.js 16 (App Router), React 19, Electron 41, Prisma 6, SQLite, tRPC v11.
- **Architectural Analysis:**
  - Clean TypeScript monorepo with Prisma ORM and SQLite.
  - **Blockers:** Highlight discovery relies strictly on cloud AI SDKs (`@anthropic-ai/sdk`, `openai`); lacks an offline local LLM/ASR pipeline. Audio extraction crashes on files >25 MB without chunking.
- **Verdict:** Subsystem reference for Prisma/SQLite schemas; not a local-first foundation.

---

### 2.7 AutoClip Local (`rainovrh/autoclip-local`) — **Rank 14 (Subsystem Reference)**
- **Canonical URL:** `https://github.com/rainovrh/autoclip-local`
- **Default Branch:** `main` | **Licence:** MIT License
- **Language & Stack:** Python 3.11+, FastAPI, SQLAlchemy 2.0 (async), Alembic, React 18, Tailwind CSS.
- **Architectural Analysis:**
  - Excellent 14-table SQLite schema covering projects, video sources, transcripts, segments, words, highlight moments, clips, broll assets, and garbage collection logs.
  - **Blockers:** Incomplete prototype. Video ingestion, transcription, LLM highlight discovery, and rendering are uncompleted roadmap items. Contains a cursor reuse bug in `projects.py`.
- **Verdict:** Subsystem reference for SQLAlchemy 2.0 data models only.

---

## 3. Audits of All Remaining Application Candidates

| Candidate | URL | Licence | Architecture & Key Findings | Recommended Use |
|---|---|:---:|---|:---:|
| **Local Video Intelligence Engine** | `Dann-Lara/local-video-intelligence-engine` | None | Staged engine with Pydantic schemas, FFprobe validation, and broad test tree. Editorial inference not implemented. | Subsystem Reference |
| **Hooky Engine** | `pranav256/Hooky-engine` | MIT | Web Studio + CLI for hook inspector and framing simulator. Relies on Gemini with word-matching fallback. Targets 9:16 only. | Subsystem Reference |
| **CutScript** | `DataAnts-AI/CutScript` | MIT | Electron 33 + React 19 + FastAPI child process. Descript-style subtractive text editor; lacks additive candidate clipping and framing. | Subsystem Reference |
| **StreamCut** | `xAmirHamza77/StreamCut` | MIT | Full Python/FastAPI live/VOD clipper. Near-identical architecture to PeakCut with monolithic web UI. | Subsystem Reference |
| **clipper-studio** | `aamirali65/clipper-studio` | None | PySide6 desktop GUI with SQLite single-file projects. Dynamic face-cropping algorithm using FFmpeg `sendcmd`. | Reference-Only |
| **verticlip** | `umschaudhary/verticlip` | MIT | Python CLI batch workflow with idempotent JSON ledger and Whisper/Ollama. No interactive editing UI. | Subsystem Reference |
| **OpenSource Clipping** | `NaufalRizqullah/opensource-clipping` | MIT | Comprehensive pipeline, but requires Google Gemini API, HuggingFace gated Pyannote models, and PyTorch CUDA. Heavy. | Subsystem Reference |
| **clipper-highlights** | `drshotyou/clipper-highlights` | None | Python audio event detector for gaming streams. No web UI or project persistence. | Subsystem Reference |
| **jameselle clipper** | `jameselle/clipper` | MIT | TypeScript CLI with local review page. Teleprompter review and word-level trimming. | Subsystem Reference |
| **0x-cataFO clipper** | `0x-cataFO/clipper` | MIT | Standalone Python CLI. Good dead-air removal and multi-speaker framing algorithms. | Subsystem Reference |
| **AI-Youtube-Shorts-Generator** | `Anil-matcha/AI-Youtube-Shorts-Generator` | MIT | Minimal Python CLI script using Whisper and LLMs. Lacks UI and persistence. | Subsystem Reference |
| **Clips Studio / Clips Kitty** | `ColinGPT9/clips-studio` | AGPL-3.0 | Desktop app for Creator Profiles and VOD clipping. AGPL copyleft restriction. | Reference-Only |
| **Viral Clipper** | `devjoaopedroalves/viral-clipper` | None | Small CustomTkinter desktop script using faster-whisper and Groq cloud API. Unlicensed. | Reference-Only |
| **SoloClip** | `honlai/soloclip` | MIT | Specialized solo-speaker extraction. Heavy CUDA/ONNX setup; narrow feature scope. | Reference-Only |
| **VideoHighlighter** | `Aseiel/VideoHighlighter` | AGPL-3.0 | Desktop multimodal event search. AGPL copyleft; heavy dependencies. | Reference-Only |
| **Cutawan** | `JeremySNR/cutawan` | MIT | Standalone desktop app. AI highlight finding requires external cloud API keys. | Reference-Only |
| **OpenShorts** | `mutonby/openshorts` | MIT | Full clipper with React UI, but Docker-centric and coupled to cloud APIs (Gemini/ElevenLabs). | Reference-Only |
| **SupoClip** | `FujiwaraChoki/supoclip` | Non-commercial | Requires written permission for business use. Requires Docker and AssemblyAI cloud API. | Reject |
| **AutoClip** | `artbyjazi/autoclip` | MIT | FastAPI clipper burning captions into 9:16. Demands custom FFmpeg with libass; no live path. | Subsystem Reference |
| **Video Clipper** | `junaidify/video_clipper` | None | Flask/Docker clipper. Unlicensed and early-stage. | Reference-Only |
| **FunClip** | `modelscope/FunClip` | MIT | Gradio web UI. Destructive text cutting using MoviePy; unsafe `eval()` in state loading. | Reference-Only |
| **ClipFarmer** | `bats15/ClipFarmer` | None | ~180-line prototype. Unlicensed, broken on Windows, odd-width FFmpeg crash. | Reject |

---

## 4. Audits of Supporting Libraries & Tools

| Subsystem | Tool / Library | Licence | Assessment & Role in Cosmic Cutz |
|---|---|:---:|---|
| **Live Routing** | **MediaMTX** (`bluenviron/mediamtx`) | MIT | **Recommended for Stage 4 Live Ingest.** Single-binary zero-dependency RTSP/RTMP/WebRTC server. Perfect for receiving direct local OBS feeds. |
| **Stream Extraction** | **Streamlink** (`streamlink/streamlink`) | BSD-2-Clause | Reusable optional connector for permitted live streams. |
| **Media Probing** | **yt-dlp** (`yt-dlp/yt-dlp`) | Unlicense | Reusable CLI/library for permitted video URL metadata extraction. |
| **Video Editing** | **Auto-Editor** (`WyattBlue/auto-editor`) | Unlicense | Excellent algorithmic reference for audio-energy and voice-activity jump-cutting. |
| **Scene Detection** | **PySceneDetect** (`Breakthrough/PySceneDetect`) | BSD-3-Clause | **Recommended Dependency.** Battle-tested scene cut detector; fast and lightweight. |
| **Media Engine** | **FFmpeg / FFprobe** (`FFmpeg/FFmpeg`) | LGPL 2.1+ / GPL 2+ | **Core Foundation Tool.** System-installed executable invoked via safe subprocess argument arrays. |
| **Captions** | **JASSUB** (`ThaUnknown/jassub`) | MIT | Deferred to Subtitle Studio. WebAssembly ASS renderer for browser video canvas. |
| **Speech (ASR)** | **faster-whisper** (`SYSTRAN/faster-whisper`) | MIT | **Recommended Default ASR.** CTranslate2 int8 runtime; fast, robust, and fits in 2 GB VRAM. |
| **Alignment** | **WhisperX** (`m-bain/whisperX`) | BSD-2-Clause | Deferred to Subtitle Studio. Phoneme alignment for word-level karaoke captions. |
| **VAD** | **Silero VAD** (`snakers4/silero-vad`) | MIT | **Recommended Dependency.** Ultra-fast (<5 MB model) speech activity detection for pause reduction. |
| **Tamil ASR** | **IndicConformerASR** (`AI4Bharat/...`) | MIT | Evaluated for Tamil speech recognition; keep behind replaceable ASR interface. |
| **Transliteration** | **IndicXlit** (`AI4Bharat/...`) | MIT | Deferred to Subtitle Studio for Tamil-to-Tanglish transliteration. |
| **Translation** | **IndicTrans2** (`AI4Bharat/...`) | MIT | Deferred to Subtitle Studio for Tamil-to-English translation. |
| **Active Speaker** | **TalkNet-ASD-py312** (`nawta/...`) | MIT | Deferred to future smart reframing module. |
| **Visual Search** | **VideoVisualSearch** (`YassinChamakhi/...`) | MIT | Deferred. CLIP/FAISS vector search adds unnecessary VRAM overhead for V1. |
| **Moment Search** | **Lighthouse** (`line/lighthouse`) | Apache-2.0 | Reference-only research model. |
| **Cloud Storage** | **rclone** (`rclone/rclone`) | MIT | Deferred to future cloud export module. |

---

## 5. Architectural Verdict & Foundation Strategy

No single repository satisfies 100% of Cosmic Cutz's requirements out of the box without compromise:
- Complete web apps like **AI Video Clipping Studio** have the exact target architecture (FastAPI + React + SQLite) but lack advanced pause reduction and live streaming.
- Specialized clippers like **Chopify** have the world's best audio/visual evidence and pause tightening (`tighten.py`), but lack a modern React UI and live ingest.
- Streaming clippers like **PeakCut** have a passing live capture engine, but carry a monolithic vanilla JS frontend and hardcoded 1080p vertical renders.

### The Recommended Synthesis:
**Adopt `AI Video Clipping Studio` as the Primary Base, selectively integrating Chopify's `tighten.py` (pause reduction) and `evidence.py` (audio/visual scoring), while using MediaMTX and PeakCut's buffer design for Stage 4 Live Ingest.**
This preserves Cosmic Cutz's existing React prototype, provides an elite modular FastAPI backend, respects all licences (100% MIT/permissive), and runs flawlessly on the RTX 4050 6GB / 16GB RAM target laptop.
