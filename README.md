# Cosmic Cutz

Cosmic Cutz is a local-first video clipping studio. It imports a local video or a supported public VOD, transcribes English speech on this device, proposes continuous moments, and lets you review, trim, frame, batch-export, and reopen those clips. Local sources and project state stay on this computer.

## Run on Windows

Install Node.js, Python 3.12, and FFmpeg with both `ffmpeg` and `ffprobe` available on `PATH`. Docker and paid AI APIs are not required.

```powershell
npm install
npm run setup:backend
npm run dev
```

Open `http://127.0.0.1:5173/`. The `dev` command starts the UI and loopback-only Python engine together. Stop both with `Ctrl+C` in that terminal. The UI is pinned to port 5173 and will report a port conflict instead of silently creating another instance at 5174; stop the previous run before starting it again.

The first analysis downloads the local English speech model once (about 480 MB). Project copies, analysis files, and exports use `%LOCALAPPDATA%\CosmicCutz` by default; the original source file is left untouched. You can change the working folder, export folder, upload limit, live buffer size, frame-rate default, and cleanup preference in Settings.

To run the processes separately, use `npm run dev:backend` and `npm run dev:ui` in two terminals.

## V1 workflows

- Import MP4, MOV, MKV, AVI, WebM, M4V, and TS files, or add a supported single public YouTube, Twitch, or Kick VOD when access is permitted. Private, login-protected, playlist, DRM, and live URLs are not supported as VOD imports.
- Analyse in disk-backed audio chunks with local English transcription, audio activity, and sampled scene changes. Candidate scores are review aids, not predictions of virality.
- Review, search, filter, sort, select, accept, reject, and reopen candidates. Rejected moments stay recoverable until the project is removed.
- Edit each clip independently: trim, vertical/landscape/square/original/custom framing, zoom, position, Fit/Fill, audio on/off, and reversible pause cuts. Edits save automatically and can also be saved explicitly.
- Queue multiple clips sequentially and export H.264 or supported HEVC at 720p, 1080p, 1440p, or 2160p. Source and output resolution are shown separately; exporting at a higher size does not add source detail.
- Connect an authorised RTMP/RTMPS input to Live Monitor for a bounded rolling buffer and local English moment detection. This direct-input path has not yet been validated against a live provider in this workspace.
- Clean temporary analysis files manually or after a successful export. Source copies and completed exports are preserved.

## Build and checks

```powershell
npm run build
npm run test:sites
backend\.venv\Scripts\python.exe -m compileall -q backend
```

The current synthetic media smoke imported a generated 27.87-second video, produced a transcript-backed candidate and waveform, exported a 720p H.264/AAC file with a two-second pause cut, and confirmed automatic cleanup removed only the temporary analysis audio. It did not use user footage. Live capture, user-owned footage, 4K output, and long-video performance still need testing; see [test results](docs/test-results.md).

## Implementation notes

- The React/Vite app proxies `/api` to a Python/FastAPI service bound to `127.0.0.1` during development.
- SQLite stores local project metadata, candidate intervals, edit settings, export records, and preferences. Video files remain outside SQLite.
- Selected PeakCut Parakeet transcription modules are vendored under their MIT license; the local API, media operations, and UI are Cosmic Cutz code. See [third-party notices](THIRD_PARTY_NOTICES.md) and the [architecture decision](docs/architecture-decision.md).
