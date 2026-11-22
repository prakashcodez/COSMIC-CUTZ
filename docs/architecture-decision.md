# Cosmic Cutz architecture recommendation

Decision status: **approved by user on 2026-11-19; core local workflow implemented**
Updated: 2026-11-19; repository heads pinned 2026-11-18
Source comparison: [repo-source-map.md](repo-source-map.md)
Current baseline: [current-state-audit.md](current-state-audit.md)

## Recommendation

Keep the existing React/Vite app as the user interface and use a local Python/FastAPI service for media work. Vendor only the selected PeakCut Parakeet model-loading and transcription modules. Cosmic Cutz has its own API, project database, FFmpeg operations, candidate logic, live workflow, and interface; it does not use PeakCut's web app or backend as a whole.

The user approved this selective approach on 2026-11-19. Cosmic Cutz's current generated-media smoke passed import, transcription, candidate creation, a saved edit, a two-second pause cut, 720p render, FFprobe inspection, and automatic temporary-audio cleanup. That validates plumbing only; natural-speech quality, long sources, live ingest, and 4K remain unverified.

## Proposed V1 boundary

```
Cosmic Cutz React + Vite UI
  | /api through the local Vite proxy
  v
Python + FastAPI engine bound to 127.0.0.1
  |-- SQLite projects, edits, jobs, exports, preferences
  |-- FFprobe and FFmpeg media operations
  |-- Sequential local worker and English speech recognition
  `-- Local source copies, preview frames, and export files
```

The first release should be local-only on the user's Windows 11 machine. Keep the frontend and engine on loopback, use an API boundary with validated request/response shapes, and never bind the engine to the LAN by default. During local Vite development, proxy `/api` through Vite. A production desktop/package installer that starts and supervises the engine is not implemented yet. If the UI later runs from a hosted website, add explicit local-agent pairing, strict origin allowlists, short-lived tokens, and CSRF protection before allowing that origin to reach the engine. A hosted page cannot silently use this laptop's files or GPU.

The project record stores source references, continuous source time intervals, candidate evidence, per-clip edit state, export settings, and output paths. It does not store imported full source bytes inside SQLite. Heavy media work uses FFmpeg subprocesses and bounded files rather than loading long sources into RAM. Job progress is reported by the worker; unknown percentages remain unknown. FastAPI request models validate the service boundary. The existing JSX remains the UI; a TypeScript migration is optional future maintenance, not a V1 dependency.

## Why the selected PeakCut modules were used

- Its pinned MIT repository contains a local Parakeet/Sherpa-ONNX transcription path that runs without a paid API key.
- The documented `python tests/run.py` suite passed on Windows 11/Python 3.12 after setting `PYTHONUTF8=1`: 21 test groups and 527 checks. The initial plain-console run stopped on CP1252 output encoding, not an application assertion.
- The selected code is replaceable; PeakCut's API and security claims do not apply to Cosmic Cutz.

The selected model loader and transcriber are replaceable. Cosmic Cutz owns its API, project and job persistence, media pipeline, and product rules.

## Implementation and validation status

| Area | Implemented | Not yet validated |
|---|---|---|
| Local source flow | Upload, FFprobe inspection, project copy, local transcription, candidate evidence, real frame previews, saved edits, clean H.264/HEVC render path. | Only a 27.87-second generated sample and one 720p output have been checked end to end. |
| Edit and export | Per-clip trims/crop/audio settings, editable word-timing pause cuts, autosave, sequential export queue, output-folder and cleanup actions. | Long clips, 4K, queue retries/cancellation, and multiple simultaneous projects need more validation. |
| VOD source | Public single VOD URL import via yt-dlp for YouTube, Twitch, and Kick with a permission confirmation and file limits. | Provider access varies; no representative online VOD has been downloaded in the product smoke. |
| Live source | Direct authorised RTMP/RTMPS capture, size-capped segment buffer, local moment detection, event thumbnails and save-to-project path. | No real stream has been captured. Do not report live integration as verified. |
| Local safety | Loopback backend, Vite API proxy, path/size checks, original source preservation, explicit cleanup confirmation and export preservation. | The service is a local developer run, not a signed packaged app; hosted-origin pairing and a production installer are future work. |
## Alternatives considered

| Option | Why not the primary recommendation |
|---|---|
| Chopify | Useful VOD/resumability comparison: local Windows setup, cached stages, visual/audio discovery, and a broad test tree. It has no live rolling buffer, so selecting it would still require a separate live engine. |
| StreamCut | Very similar local FastAPI/VOD/live shape and MIT, but no decisive functional advantage over PeakCut was established. Do not combine two near-complete apps. |
| Clipit | The rolling-segment/pinning/serial-GPU design is useful, but its root has no licence and its README targets 8 GB VRAM. Keep as architecture-only reference. |
| Hooky Engine | Strong Windows setup, candidate inspector, project persistence and tests; Gemini and subtitle-heavy 9:16 flow, with no live ingest. Not a full foundation for this local clean-clip V1. |
| OpenSource Clipping | Rich pipeline and many isolated modules, but Gemini/Pyannote/CUDA, optional production overlays and wider dependency scope make it a heavier starting point. |
| Full rewrite | Not selected; Cosmic Cutz keeps its React UI and uses a focused local engine with replaceable processing modules. |

## Remaining validation plan

The architecture is approved and implementation has started. Remaining checkpoints are:

1. Test autosaved project edits after restarting both processes and exercise retry/cancel on a controlled failure.
2. Check pause suggestions on natural speech and confirm users can adjust or restore them before export.
3. Validate authorised RTMP capture, segment pinning, buffer limits, stop, and recovery with a real test feed.
4. Benchmark on the RTX 4050 laptop with several source durations/resolutions, including 4K; record wall time, peak RAM/VRAM, temporary storage and output checks.

The pinned MIT notice and vendored-file mapping are recorded in `THIRD_PARTY_NOTICES.md`.
