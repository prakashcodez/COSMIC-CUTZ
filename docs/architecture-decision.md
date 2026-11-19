# Cosmic Cutz architecture recommendation

Decision status: **recommended, awaiting user approval before integration**
Updated: 2026-11-19; repository heads pinned 2026-11-18
Source comparison: [repo-source-map.md](repo-source-map.md)
Current baseline: [current-state-audit.md](current-state-audit.md)

## Recommendation

Keep the existing React/Vite app as the user interface and use a local Python/FastAPI service for media work. Use PeakCut as the first backend foundation to adapt. The recommendation is about its local API/job/live-processing subsystems; it does not select PeakCut's HTML interface or its whole product as Cosmic Cutz.

This is the first source-backed recommendation. PeakCut is **not integrated** and remains unapproved until the user reviews this report. Its existing suite passed, and a synthetic local-file smoke completed through transcription, candidate creation, rendering, and full decode. Those checks validate plumbing only; natural-speech quality, long sources, live ingest, and 4K remain unverified.

## Proposed V1 boundary

```text
Cosmic Cutz React + Vite
  │  one API client; health, projects, jobs, candidates, edits, exports
  │  Vite proxy in development; same-origin local serving in a packaged build
  ▼
Python + FastAPI local engine, bound to 127.0.0.1
  ├─ SQLite project/job records and non-destructive edit decisions
  ├─ FFprobe metadata and FFmpeg media operations
  ├─ bounded worker queue; one GPU-heavy task at a time until measured
  ├─ ASR and candidate-evidence modules behind replaceable interfaces
  └─ local exports and size-capped temporary working data
```

The first release should be local-only on the user's Windows 11 machine. Keep the frontend and engine on loopback, use an API boundary with validated request/response shapes, and never bind the engine to the LAN by default. During local Vite development, proxy `/api` through Vite. If the UI later runs from a hosted website, add explicit one-time local-agent pairing, strict origin allowlists, short-lived tokens, and CSRF protection before allowing that origin to reach the engine. A hosted page cannot silently use this laptop's files or GPU.

The project record should store source references, continuous source time intervals, candidate evidence, per-clip edit state, export settings, and output paths. It should not store imported full source bytes inside SQLite. Heavy media work should use FFmpeg subprocesses and bounded files rather than loading long sources into RAM. Job progress is reported by the worker; unknown percentages remain unknown. Add typed API contracts at the service boundary and migrate the existing JSX incrementally rather than rewriting the UI wholesale.

## Why PeakCut is the recommended starting point

- Its pinned MIT repository has a local FastAPI service, an upload API, job persistence and restart recovery, a queue, SQLite for a personal installation, storage management, FFmpeg helpers, local transcription, and a live-recording path.
- The documented `python tests/run.py` suite passed on Windows 11/Python 3.12 after setting `PYTHONUTF8=1`: 21 test groups and 527 checks. The initial plain-console run stopped on CP1252 output encoding, not an application assertion.
- The local app defaults to loopback and contains request-origin/security gates. These still need a Cosmic Cutz integration review, especially when the React/Vite UI has a separate development port.
- It installs on this laptop's Python 3.12 environment. Python 3.14 is also installed, but the isolated validation used 3.12, as required by the available Windows binary wheels.

PeakCut should be used selectively. Its API and project/job architecture are a stronger starting point than building another Python worker from zero, while Cosmic Cutz keeps its current React UI and its clean-clip product rules.

## Required adaptations before accepting code

| Mismatch | Source evidence | Required Cosmic Cutz adaptation |
|---|---|---|
| Output resolution | PeakCut `studio/config.py` caps source height at 1080; output constants are 1080×1920 at 30 fps. `jobs.clean_options` caps quality at 1080. | Create a separate clean render path for 720p–4K, preserve source FPS by default, and verify source/target dimensions, audio sync, and output decode. Do not claim genuine 4K detail from a lower-resolution source. |
| Default overlays | `jobs.DEFAULTS` enables captions; `render.py` draws hook/title and caption elements into its 9:16 render. | Clean export must omit captions, hook/title, logo/watermark, B-roll, music, and effects. Keep the existing PeakCut renderer only for a future optional styled mode if the user wants it. |
| AI fallback quality | With no AI key, `brain.find_clips` falls back to loudness peaks. | Label this fallback plainly; add transcript/audio/scene evidence and local-model ranking only after validation. Never present loudness-only selection as semantic AI. |
| Source policy | The application has YouTube/Twitch/Kick URL fetch paths via yt-dlp. | V1 should accept local files and authorised direct OBS/RTMP input. Add URL adapters individually only after checking source support, permission and technical availability. |
| Upload limits | `PEAKCUT_MAX_UPLOAD_MB=0` means no configured limit in the single-user setup. | Set an explicit limit, stream file bytes, check free space, reject path manipulation, and validate supported media server-side. |
| Frontend/API fit | PeakCut serves its own single-file web app and its API responses include product-specific fields/statuses. | Define Cosmic Cutz API contracts and adapt the server without moving the UI into PeakCut's `web/index.html`. Keep one central React API client. |
| Live needs | PeakCut supports a rolling capture path, but capture adapters/platform support are broader than the authorised direct-input V1 requirement. | Start with local OBS/RTMP. Make capture independent of analysis, bound buffer bytes/age, pin source ranges used by candidates, and exercise stop/recovery before claiming live support. |
| Security | Loopback and origin checks exist but were designed for PeakCut's own app. | Review every path/file operation and request gate. Use same-origin proxy locally; validate browser Origin/Host and a session/pairing token for any cross-origin setup. Keep AI keys outside tracked files/logs. |

## Alternatives considered

| Option | Why not the primary recommendation |
|---|---|
| Chopify | Best secondary VOD workflow: local Windows setup, resumable projects, cached stages, visual/audio discovery, and a broad test tree. It has no live rolling buffer, so selecting it would still require a separate live engine. Preserve it as the VOD/resumability comparison and reconsider if PeakCut fails the real-media smoke. |
| StreamCut | Very similar local FastAPI/VOD/live shape and MIT, but no decisive functional advantage over PeakCut was established. Do not combine two near-complete apps. |
| Clipit | The rolling-segment/pinning/serial-GPU design is useful, but its root has no licence and its README targets 8 GB VRAM. Keep as architecture-only reference. |
| Hooky Engine | Strong Windows setup, candidate inspector, project persistence and tests; Gemini and subtitle-heavy 9:16 flow, with no live ingest. Not a full foundation for this local clean-clip V1. |
| OpenSource Clipping | Rich pipeline and many isolated modules, but Gemini/Pyannote/CUDA, optional production overlays and wider dependency scope make it a heavier starting point. |
| Full rewrite | Rejected for now because PeakCut already has a Windows-running service and queue architecture with passing checks; replace it only if the media smoke or code audit shows a reproducible blocker. |

## Approval gate and test plan

Before adapting PeakCut source, review this recommendation and the completed smoke-test result. If approved, proceed in these checkpoints:

1. Build a backend skeleton with real health/diagnostics and an API client; no mock success paths.
2. Process one generated/local test video through import, FFprobe, transcription, actual candidate state, a clean render, and FFprobe/decode verification.
3. Persist and reopen that project's metadata, candidate timecodes, independent per-clip edits, and export records after restarting both processes.
4. Test sequential batch export, retry/cancel, disk-full behavior, and cleanup in an isolated test-data folder. Confirm originals and completed exports stay untouched.
5. Add authorised local OBS/RTMP capture only after VOD works. Verify that capture keeps running if analysis is delayed and that pinned candidate segments survive buffer cleanup.
6. Benchmark on the real RTX 4050 laptop with source duration/resolution, ASR model/provider, wall time, peak RAM/VRAM, temporary storage and output checks. Mark unsupported or unmeasured items in the UI/docs.

No repository source should be integrated until the user approves this architecture and the smoke result is known. Any actual adaptation must add the pinned MIT notice and file mapping to `THIRD_PARTY_NOTICES.md`.
