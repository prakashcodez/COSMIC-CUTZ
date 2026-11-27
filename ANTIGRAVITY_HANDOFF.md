# Cosmic Cutz — Antigravity Project Handoff (DEPRECATED & REDIRECTED)

> [!IMPORTANT]
> **This file is deprecated.** Per the dual-agent collaboration rule in `AGENTS.md`, both **OpenAI Codex** and **Google Antigravity** must read and update **`COSMIC_CUTZ_CONTEXT.md`** as the sole, canonical living project context and change register. Do not consult or maintain separate handoff notes here.

---

### Canonical Document Location:
👉 **[COSMIC_CUTZ_CONTEXT.md](file:///c:/CODING%20FILES/cliptesrt/COSMIC_CUTZ_CONTEXT.md)**

---

*Historical archive contents retained below for provenance only:*

This is the current handoff for the existing Cosmic Cutz workspace. Before editing, also read AGENTS.md, README.md, and the relevant source files. Preserve the user's existing work: the working tree is already modified and contains uncommitted implementation files. Do not run destructive cleanup, reset, or rename the workspace. The folder name is intentionally still cliptesrt.

Keep COSMIC_CUTZ_CONTEXT.md updated after each future implementation or decision turn. Keep the Sites files intact: .openai/hosting.json, worker/index.js, scripts/prepare-sites-build.mjs, and tests/sites-worker.test.mjs. The user may move work to Antigravity due to limited Codex credits; do not send this project or its contents to an external service unless the user explicitly asks.

## Fast answer: capturing an earlier portion of a YouTube livestream

The user means a previous time slice of an active stream. In the current app:

1. Open Live Monitor.
2. Select YouTube recent window.
3. Enter the active YouTube livestream URL and a session name.
4. Choose how far back and how much footage to capture: 15 minutes, 30 minutes, 1 hour, 2 hours, 4 hours, or 6 hours. The current app captures the most recent selected-duration window, then stops and finalizes it.
5. Confirm that the user owns the stream or has permission to capture it.
6. Provide a PO token in the capture-only field. The configured ytarchive helper requires this for its recent-window operation. It is not a universal YouTube requirement. Cosmic Cutz does not persist it in settings or the database, but passes it to ytarchive as a process argument while the capture runs.
7. Start capture. If the selected interval is still exposed by YouTube DVR and the helper succeeds, the app finalizes the media, creates a project, and starts local analysis.

The configured helper was previously detected at C:\CODING FILES\YTARCHIVE\ytarchive.exe, version 0.5.0. FFmpeg is also required. The UI has a YouTube from now mode that does not ask for a PO token, but it only records forward from the current live edge; it cannot recover prior hours. After the 2026-11-20 troubleshooting fix, that mode tries yt-dlp mweb HLS first and web_safari second, and surfaces a short URL-redacted yt-dlp error if extraction fails. This client fallback has not been verified with the user's stream.

Do not promise 100% success. YouTube controls DVR retention and available formats; stream duration, account access, token validity, network conditions, storage cap, and upstream changes can all prevent or shorten backfill. YouTube says DVR rewind can be limited or unavailable for streams longer than 12 hours and viewers cannot seek before the stream began. No repository or app can retrieve footage that the provider no longer exposes.

For the stream owner, the official YouTube alternatives are:
- While live, use YouTube Studio's Create highlight flow and select the wanted timeline interval. This creates/publishes a YouTube highlight; it is not a Cosmic Cutz local-file capture workflow.
- After the stream, use the channel's archive if YouTube created one. YouTube says streams under 12 hours can be automatically archived, while streams over 12 hours may not be captured. Studio's own download for uploaded videos may provide only 360p or 720p, depending on the video.
- For future streams where a complete local recording is essential, record locally in OBS/the encoder at the same time as streaming. A local recording is the dependable backup; it cannot recover an interval that already passed without a recording or retained DVR.

Official and upstream references:
- YouTube DVR and its long-stream limits: https://support.google.com/youtube/answer/9296823
- YouTube live archives and the recommendation to keep a local archive: https://support.google.com/youtube/answer/6247592
- Create a highlight from a live stream: https://support.google.com/youtube/answer/4522163
- Download a video uploaded to your own channel: https://support.google.com/youtube/answer/56100
- ytarchive documents --live-from, --capture-duration, and that --potoken is required: https://github.com/Kethsar/ytarchive
- ytarchive v0.5.0 release notes: https://github.com/Kethsar/ytarchive/releases
- Current yt-dlp PO token guidance: https://github.com/yt-dlp/yt-dlp/wiki/PO-Token-Guide

The distinction that previously confused the user: yt-dlp and ytarchive have different token behavior. yt-dlp's current guide says HLS live streams do not require a PO token in some cases, but this does not make ytarchive's recent-window mode tokenless, and it does not guarantee yt-dlp can see a usable HLS format for every stream. ytarchive's recent DVR path currently requires its own token input. Manual token extraction is not recommended by current yt-dlp guidance because tokens are video-bound. Do not tell the user all YouTube downloads require a token or that no tokens are ever needed.

Other repositories reviewed:
- Kethsar/ytarchive is the closest direct fit for recent-window backfill; it is the helper currently integrated, as a user-installed executable only.
- rytsikau/ee.Yrewind describes start-time rewind and duration flags, but its README warns about YouTube throttling and recommends an old legacy browser. It is not a dependable recommendation.
- Streamlink is useful as a live source resolver for supported services but is not a reliable YouTube rewind/backfill solution.
- No reviewed repository establishes guaranteed access to arbitrary past YouTube live footage.

## Product objective and decisions

Cosmic Cutz is a local-first Windows video clipping studio. The user wants to bring in local videos, permitted public VODs, or authorized live sources; find reviewable moments; adjust each clip; and export clean files to a user-chosen folder. Media and speech analysis stay on the user's computer. Docker and paid AI APIs are not required.

The user supplied a red/black desktop design reference and the following palette: action red #EF4444, deep red #B91C1C, background #0B0B0C, surface #141416, card #26262B, text #E5E7EB, secondary text #9CA3AF. Use Inter for interface text and Sora for headings. Keep the app graphite and restrained, with footage thumbnails supplying visual color. Do not replace the user's media with generic AI-dashboard art or stock creator images.

Keep the workflows distinct:
- Home: brand-led summary, implemented New Project and Live Capture actions, real recent-project thumbnails, local readiness and storage information.
- Create/source intake: local file, supported VOD link, or navigate to Live Monitor.
- Analysis: truthful backend progress and cancellation.
- Projects/Review: real projects and clip moments with search, filters, sorting, compact list view, and decisions.
- Clip editor: a dedicated editing workspace with explicit source timecodes and per-clip edits.
- Live Monitor: independent RTMP or YouTube live controls.
- Export: sequential queue with explicit output destination and status.
- Settings: local paths, limits, preferences, diagnostics.

Primary navigation is Home, Live Monitor, Projects, Settings. Do not add unsupported Batch Process or Open Project quick actions to Home. Do not imply face tracking or automatic subject tracking exists. The existing Speaker upper and Screen lower presets reposition one crop; they do not create a split camera-above-game composition. Prefer portrait 9:16 as the social default, with visible zoom, horizontal/vertical crop position, Fit/Fill, and reversible pause cuts.

## Current implementation

### Frontend
- React 19, Vite 6.4, JavaScript/JSX, Phosphor icons, Inter and Sora.
- Local dev UI: http://127.0.0.1:5173/
- src/App.jsx owns the main navigation, view state, project/review/editor/export/live/settings views, and user actions.
- src/styles.css contains the dark red visual system and responsive layout.
- src/api.js is the fetch client for the local API.
- src/main.jsx mounts React.
- src/assets contains the original Picsart.png logo, the generated recolored cosmic-cutz-mascot-red.png, and creator-studio.png.
- The app starts on Home; New Project is an action into the source intake screen. Home only promotes implemented New Project and Live Capture actions.
- Projects and review provide search/filter/sort and list/card controls; project previews use source frames.
- The Settings blank page had a React state assignment bug and was fixed. Backend settings/diagnostics endpoints respond. Prior notes say a full interactive navigation check remains unverified because the Windows computer-use bridge was unavailable.
- Browser-native select elements remain in parts of Settings/export. Replacing them with dark, keyboard-accessible app controls remains a known UX task.
- Output location is a user-editable path, but a native Browse folder picker is not implemented.

### Backend and persistence
- Python 3.12, FastAPI, Uvicorn, SQLite, FFmpeg/FFprobe subprocesses.
- Local API: http://127.0.0.1:8765/; Vite proxies /api to it.
- Storage default: %LOCALAPPDATA%\CosmicCutz. Current health response reported C:\Users\COSMIC\AppData\Local\CosmicCutz.
- SQLite is configured for WAL and stores project, clip, job, export, settings, and live-session rows. Video files and work artifacts remain in the filesystem; originals are not modified.
- Backend source files:
  - backend/main.py — API routes, diagnostics, settings, project/file/VOD intake, analysis jobs, clip decisions and edits, FFmpeg render/export queue, live capture, and live event persistence.
  - backend/database.py — SQLite schema and serialization helpers.
  - backend/media.py — FFmpeg/FFprobe media inspection, thumbnail generation, audio decoding/activity, scene sampling, transcription integration, candidate generation, and pause-cut suggestions.
  - backend/evidence.py — audio-timeline evidence extraction, cache, peaks/troughs, and evidence scoring inputs.
  - backend/requirements.txt — pinned Python runtime packages.
  - backend/upstream/peakcut/studio — three retained PeakCut support modules for local speech model configuration, download, and transcription.

API groups in backend/main.py include:
- Health and diagnostics: GET /api/health, GET /api/diagnostics.
- Preferences: GET/PUT /api/settings.
- Projects: GET /api/projects, GET /api/projects/{id}, POST /api/projects/import, POST /api/projects/from-url, GET source/thumbnail endpoints, project delete and cleanup.
- Analysis/jobs: POST project analyse, GET job state, POST cancel.
- Clips: create, update edit data, accept/reject decisions, delete, get thumbnails.
- Exports: start/list, pause, resume, cancel, retry, open output folder, remove export record.
- Live: GET /api/live, POST /api/live/start, POST stop, list/save/dismiss event thumbnails.

### Supported product behavior (implementation exists; see verification caveats below)
- Local video import for MP4, MOV, MKV, AVI, WebM, M4V, and TS, subject to installed FFmpeg support and configured source size limit.
- Supported single public YouTube, Twitch, and Kick VOD URLs. Private, login-protected, playlist, DRM, and active live URLs are not supported by the VOD importer.
- Local English transcription on CPU with word timing. Candidate generation uses transcript, audio activity/peaks, and scene changes. Scores and reasons are local heuristics for review, not promises of virality.
- Candidates are continuous intervals on the source timeline. Users can search/filter/sort, select, accept/reject, create manual intervals, and recover rejected moments.
- Per-clip trim, 9:16/landscape/square/original/custom output sizing, zoom, horizontal and vertical crop position, Fit/Fill, crop focus presets, audio on/off, and reversible pause-trim suggestions.
- Sequential multi-clip export queue. H.264 and HEVC where FFmpeg supports it; output sizes include 720p, 1080p, 1440p, and 2160p. A higher export size cannot add detail absent from the source.
- User-selected output path, export progress, cancellation/pause/resume/retry paths, and temporary media cleanup controls.
- Direct authorized RTMP/RTMPS live ingest with rolling buffer, local English analysis, and saved live moments. Do not describe a live provider as validated.
- YouTube recent-window capture: ytarchive requests the last selected interval with --live-from=-N and --capture-duration=N, then app finalizes, creates a project, and starts local analysis. UI choices are 15m, 30m, 1h, 2h, 4h, 6h. This mode asks for a PO token.
- YouTube from-now capture: yt-dlp HLS using mweb first and web_safari second records forward from the current live edge; no token prompt and no past backfill. The old web_safari-only command caused the reported exit-code-1 failure on sessions where YouTube withheld Safari HLS. The backend now captures temporary stderr and returns a short URL-redacted error detail. Format availability still varies, and the revised route has not been validated on the user's stream.

### Local AI and machine requirements
- Only AI model in the current product is sherpa-onnx Nemo Parakeet TDT 0.6B int8, English speech recognition. Inference runs on CPU; no LLM or paid cloud API is used.
- First analysis downloads about 480 MB. The current local model files were previously measured at 661,531,226 bytes, about 662 MB, under %LOCALAPPDATA%\CosmicCutz\speech-engine\models.
- Local package dependency: sherpa-onnx 2.0.1. Other pinned backend requirements are FastAPI 0.162.5, Uvicorn 0.54.0, python-multipart 0.0.32, NumPy 2.2.6, soundfile 0.14.0, and yt-dlp 2026.10.21.
- Development requires Node.js, Python 3.12, and FFmpeg plus FFprobe on PATH. Docker is not required.
- Target computer noted in prior audit: Windows 11, Intel Core i5, 16 GB RAM, NVIDIA RTX 4050 Laptop GPU with about 6 GB VRAM. FFmpeg 9.0.1 and NVENC were detected. NVENC accelerates video encoding where usable; speech inference remains CPU.
- No Tamil/Tanglish recognition, captions/subtitle styling, Creator Memory, face tracking, cloud model/API integration, or standalone desktop installer is implemented.

## Running and Sites packaging

The one-command Windows development sequence is:
1. Install Node.js, Python 3.12, and FFmpeg/FFprobe.
2. Run npm install.
3. Run npm run setup:backend once.
4. Run npm run dev.
5. Open http://127.0.0.1:5173/ and use Ctrl+C in that terminal to stop the combined UI/backend runner.

The dev scripts are scripts/run-dev.mjs, scripts/run-backend.mjs, and scripts/setup-backend.mjs. Vite is pinned to port 5173 with strictPort so an accidental second start does not silently create a 5174 app. Backend binds to loopback port 8765. The server was responding when this handoff was prepared: UI returned HTTP 200 and GET /api/health reported ok=true. No real live capture was attempted.

Sites-related files must remain intact: .openai/hosting.json, worker/index.js, scripts/prepare-sites-build.mjs, tests/sites-worker.test.mjs. npm run build runs Vite then the Sites prepare script, and should create dist/client/index.html, dist/server/index.js, and dist/.openai/hosting.json. npm run test:sites checks the Sites worker/packaging behavior only; it is not a product media test.

Do not run tests just to claim the project is healthy. Run relevant checks when the user requests validation or when a code change calls for it. Never claim tests passed unless run in the current work session or cite the recorded historical report accurately.

## Repository provenance and research

Only three unchanged PeakCut source files are vendored: backend/upstream/peakcut/studio/config.py, fetch_model.py, transcribe.py, plus its MIT LICENSE, pinned to commit 1bef2b48385568c26a798f2ef20152d2b0f531dd. They support Parakeet configuration, download, and transcription. Cosmic Cutz's UI, API, database, media handling, ranking, edit model, live handling, and FFmpeg export are separate app code.

ytarchive is an optional external helper; neither source nor binary is vendored. yt-dlp is a pinned Python dependency. The user has configured ytarchive at C:\CODING FILES\YTARCHIVE\ytarchive.exe, but real livestream behavior remains unverified. No OpenShot Docker integration was added; the user mentioned OpenShot as a possibility, but exact repository fit was not established.

Other repositories in docs/repo-source-map.md and docs/research were evaluated for fit/licensing; they were research only and their code was not integrated. Important references include Chopify for audio evidence ideas, PeakCut for local ASR support code, ytarchive for bounded live rewind, and Streamlink/MediaMTX as possible future source plumbing. Respect docs/THIRD_PARTY_NOTICES.md (at root this is THIRD_PARTY_NOTICES.md), docs/research/SOURCE_ATTRIBUTION.md, docs/licence-register.md, and each upstream license before reuse or redistribution.

## Existing verification evidence and limits

Recorded historical checks in docs/test-results.md and reports:
- npm run build passed on the existing implementation and preserved the Sites artifacts.
- npm run test:sites passed four packaging/worker tests.
- Python compile passed.
- Synthetic media workflows succeeded for import, local English transcription and candidate creation, thumbnail/waveform, editable per-clip settings, and H.264 export. One test rendered a 720p output with a manually applied two-second pause cut and checked FFmpeg decode integrity.
- A 27.87-second synthetic spoken sample produced a 69-word transcript, one grounded continuous candidate, and a valid 9:16 export.
- Home had a static screenshot review. Interactive UI coverage is incomplete.
- Settings backend endpoints were checked; blank-screen state bug was fixed but interaction click-through is not recorded as verified.

These are historical synthetic checks, not tests of user footage, YouTube, RTMP, 4K, long videos, GPU/RAM limits, or real-world highlight quality. In this handoff turn the UI HTTP check and backend health request succeeded. No test suite or build was run. YouTube recent-window, YouTube from-now HLS, and real RTMP capture have not been validated with an authorized real stream. Stop/finalize handling, DVR-range correctness, and HLS availability must be tested before claiming live reliability.

## Known gaps and ordered next steps

1. Resolve the user's immediate capture route clearly: recent-window mode requires the ytarchive token; without it, use owner-side Studio highlight/archive or capture locally going forward. Never call this 100% guaranteed.
2. Ask the user to retry from-now capture with the same authorized stream. If it fails, use the newly surfaced underlying yt-dlp error. Validate a short permitted stream end to end: confirm HLS extraction, stop/finalize, project creation, local analysis, storage-cap behavior, and failure messaging. Do not use arbitrary third-party streams.
3. Validate the recent-window flow separately on a short stream the user owns or is permitted to capture. Confirm chosen start/end and resultant duration, token behavior, stop/finalize, project creation, local analysis, storage-cap behavior, and failure messaging.
4. Finish the Settings blank-screen interactive regression check and save/reload behavior.
5. Replace native select controls with accessible app-styled menus and implement an explicit output-folder picker.
6. Improve dense Projects/Review navigation with useful table/list layouts and filters for hundreds of clips.
7. Add bounded recent-range selection to completed VOD import if still desired; it is currently not implemented.
8. Design and implement a true portrait split composition (speaker above gameplay/screen) only with a clear crop/composition UI; current presets only reposition a crop.
9. Reassess computer/browser interaction access and repeat visual interaction QA if available. Keep deployment/installer, multilingual ASR, caption editor, and creator integrations out of scope until requested.

## Key internal references

- AGENTS.md — persistent coding, design, safety, and Sites instructions.
- COSMIC_CUTZ_CONTEXT.md — shorter living summary; update it every turn.
- README.md — setup, supported workflows, and product limits.
- docs/current-state-audit.md — pre-backend baseline audit; historical after later implementation.
- docs/implementation-roadmap.md and docs/architecture-decision.md — architecture and staged plan.
- docs/STAGE_1_VERIFICATION_REPORT.md and docs/STAGE_2_VERIFICATION_REPORT.md — detailed synthetic test evidence.
- docs/test-results.md — current validation matrix and validation gaps.
- docs/repo-source-map.md and docs/research/ — repository evaluation, licensing, attribution, and prior research.
- THIRD_PARTY_NOTICES.md — source reuse, dependency, model, and external executable notices.

## Handoff boundary

This file documents the workspace as inspected on 2026-11-20. It is a handoff, not a claim that every feature is complete. Read the source before changing implementation details, check the current diagnostics because installed tools and provider behavior can change, preserve the user's files and data, and update this handoff plus COSMIC_CUTZ_CONTEXT.md after work.

## Supplemental research packet (2026-11-21)

The user asked for a deeper, no-implementation review of GitHub options for dependable creator-owned live recording, YouTube limitations, animated Instagram-style captions, and a safe After Effects/colour-correction return workflow. The complete recommendation and upstream links are deliberately kept in:

- `agent-reference/README.md`
- `agent-reference/2026-11-21-live-capture-caption-roundtrip-research.md`

The central recommendation is narrow, replaceable integration rather than importing a full clipping product: evaluate MediaMTX separately for authorized local ingest; keep YouTube provider extraction experimental; introduce a canonical caption timeline and backend-owned renderer; and add per-clip derived-asset revisions for external colour work. This research did not add code, a dependency, a binary, credentials, or a provider integration. The user explicitly authorized only documentation changes in this handoff update.

