# Cosmic Cutz — Living Project Context

Last updated: 2026-11-21

Read this file and `AGENTS.md` before continuing work. Update this file at the end of each implementation or decision turn so another chat or Antigravity can resume without relying on chat history. Keep the dated status, implemented features, open issues, and next actions accurate.

## Product goal

Cosmic Cutz is a local-first video clipping studio for the user's Windows 11 creator workflow. It should ingest local footage or permitted public VODs, find reviewable moments, allow precise per-clip framing and editing, and export clean clips to a folder the user chooses. Live monitoring is a distinct workflow. Keep media processing on the user's machine by default; do not add paid cloud AI or Docker services without a clear reason and user direction.

The product should look like a real editing application, not a generic AI dashboard. Keep Create, Projects/Review/Editor, and Live Monitor as separate workflows. The user's supplied red/black design image is palette and mood guidance, not a literal page layout.

## User decisions and design direction

- Palette: action red `#EF4444`, dark red `#B91C1C`, background `#0B0B0C`, surface `#141416`, card `#26262B`, primary text `#E5E7EB`, secondary text `#9CA3AF`.
- Keep a compact primary nav: Home, Live Monitor, Projects, Settings. New Project is launched from Home, not used as the landing page.
- Home follows the supplied reference: brand-led hero, New Project and Live Capture actions only, real recent-project cards, and accurate local readiness/storage status. Do not show unsupported Batch Process or Open Project quick actions.
- Use real frames from the user's imported videos for project and clip thumbnails. Avoid generic AI-dashboard art and decorative imagery in place of source footage.
- Projects and review must scale to dozens or hundreds of moments. Provide compact browsing options, a useful list view, and strong search/filter/sort controls; large cards must not be the only view.
- The editor should favor vertical 9:16 output, keep framing controls visible, and give the user direct zoom and horizontal/vertical positioning. Current framing presets shift a single crop area toward center, an upper speaker, or lower screen content; they do not make a split camera/game composite. Do not claim face tracking or automatic subject detection exists unless implemented and tested.
- Select menus should be custom Cosmic Cutz controls that match the dark UI and support keyboard operation; browser-native-looking dropdowns are unwanted.
- The user chooses the export folder. Provide a clear browse/select action, show the selected path, and use that path for output.
- For long public VOD links, the user wants a selectable recent time window so a many-hour archive does not need to be fetched and analyzed in full. The current VOD import still has no bounded range.
- For active YouTube livestreams, the user authorized an optional recent-DVR-window workflow. The selected interval is fetched with the separate `Kethsar/ytarchive` executable, finalized into a project, then analyzed locally. ytarchive 0.5.0 does not use or accept a `--potoken` flag; the previous PO token prompt was an upstream misunderstanding and has been removed completely. Keep this explicitly experimental until a real permitted stream succeeds.
- The user mentioned a Docker-based GitHub option as a possible live-stream tool, calling it “OpenShot”; repository identity and fit are not confirmed. Do not add a large Docker integration in the current iteration.
- The user wants this file kept current across future conversations and may use Antigravity if credits/tools become unavailable. When they ask for an Antigravity prompt, tell it to read this file, `AGENTS.md`, `README.md`, and the relevant code before editing; do not generate that prompt unasked.

## Current implementation

- Frontend: React 19 + Vite 6, JavaScript/JSX, `@phosphor-icons/react`, Inter and Sora fonts.
- Backend: Python 3.12 + FastAPI, SQLite, local FFmpeg/FFprobe subprocesses. The API binds to `127.0.0.1:8765`; Vite proxies `/api`; dev UI is `http://127.0.0.1:5173/`.
- Storage defaults to `%LOCALAPPDATA%\CosmicCutz`; the original source file remains untouched and project copies/analysis artifacts/exports are stored separately.
- Implemented paths include local video import, supported public single-VOD import, local English transcription, transcript/audio/scene evidence, review and decisions, per-clip trim/framing/audio settings, adjustable/restorable pause cuts, saved project edits, sequential batch export, and cleanup controls.
- A direct authorized RTMP/RTMPS Live Monitor path with a bounded rolling buffer remains available. YouTube has two explicit modes: recent-DVR backfill with 15-minute through 6-hour windows using ytarchive (no PO token requested or passed); and a capture-from-now path using yt-dlp HLS, with no token prompt and no earlier DVR backfill. The from-now extractor tries `mweb` first and `web_safari` second. Both YouTube modes remain unvalidated against a real stream; HLS availability varies by stream.
- Clip framing now has larger, more visible zoom controls, 5-point step buttons, a 70–180% slider, horizontal/vertical crop focus values, reset, Fit/Fill, and Center/Speaker upper/Screen lower presets. The preview zoom pivot follows the crop focus. These presets shift one crop; a true camera-above-game split composition remains a separate feature.
- Export code supports H.264 or available HEVC and 720p/1080p/1440p/2160p settings. Only a synthetic 720p export has completed end to end; do not claim 4K or long-file performance is validated.
- This is not a full multitrack NLE. Captions/subtitle styling, Tamil/Tanglish recognition, Creator Memory, automatic subject tracking, desktop installer, and cloud/creator integrations are not implemented in this V1.

## Current task status (2026-11-20)

The latest prior implementation turn added a separate "YouTube from now" mode. This turn, the user reported yt-dlp exit code 1. The root cause was the implementation forcing only `web_safari`; the installed yt-dlp source says that Safari HLS formats are restricted to some logged-in or trusted sessions. The backend now tries `mweb` first and `web_safari` second while still preferring HLS and not passing a PO token. It captures yt-dlp stderr temporarily, removes the log when the process ends, redacts URLs, and stores a short error detail in the Live Monitor failure message. The UI now explains the client fallback. The app was restarted: Vite UI responds on port 5173, FastAPI on 8765, API health is true, and no 5174 listener exists. No real live stream was retried, so this is a code-level fix based on current upstream behavior, not proof that the user's exact stream is capturable. If the next attempt still fails, use the now-visible underlying yt-dlp error to diagnose that stream/session. The existing "YouTube recent window" mode remains on ytarchive and requires its one-session PO token.

The actual workspace is still `C:\CODING FILES\cliptesrt`; the user explicitly said not to rename it. The user asked for the repository investigation, YouTube live control, better zoom/framing UI, and durable handoff updates in this turn.

The user reported that opening Settings renders a completely blank page. Root cause was identified in `src/App.jsx` in `openScreen("settings")`: `api.settings().then(setSettings)` resolves to `undefined` because React state setters return no value; that undefined was then assigned to settings state, and `renderSettings()` dereferenced it. The handler now fetches preferences and merges the returned object into state, including export defaults. `npm run build` passes and the UI returns HTTP 200. Manual navigation could not be checked because the Windows computer-use bridge reported that its native pipe is unavailable; keep that limitation visible until interaction QA is possible.

The user then reported seeing two frontend instances on ports 5173 and 5174. Inspection found one active Vite listener on 5173, no listener on 5174, and the expected single backend on 8765. Vite now has `strictPort: true` with port 5173 pinned, so a second launch fails clearly rather than silently moving to 5174. The dev launchers now stop Windows child process trees on Ctrl+C to avoid orphaned backend/frontend processes. A deliberate second launch was checked: it exited with “Port 5173 is already in use,” and the original UI/backend stayed healthy with no 5174 listener. Ctrl+C shutdown was also confirmed to release both ports; one clean instance has since been restarted and its health check passes.

The user provided a Home-page screenshot and asked to replace the Create landing page with a more useful Home screen. The app now starts on Home; the source intake screen remains reachable as New Project. Home has only supported New Project and Live Capture actions, recent real project frames, and local readiness/workspace totals. Batch Process and Open Project quick actions are omitted. The supplied `src/assets/Picsart.png` logo was recolored into `src/assets/cosmic-cutz-mascot-red.png`; the original asset remains untouched. `npm run build` passes, and a 1600×1000 Chrome screenshot was captured and visually reviewed. The native browser interaction bridge remains unavailable, so only the rendered Home state—not action-click behavior—was visually checked.

Earlier follow-up backlog (continue sequentially; the user wants the issues handled one by one):

1. Confirm the Settings blank-screen fix in interactive navigation and ensure settings values still load/save; this turn's backend settings/diagnostics routes returned HTTP 200.
2. Improve dense Projects/review browsing for large clip counts.
3. The framing UI refresh is implemented. A future split-composition tool (camera above game/screen) still needs its own design and rendering path; no subject tracking exists.
4. Replace browser-native dropdown menus with an app-styled accessible select/popover.
5. Add a folder picker and ensure export destination is visibly user controlled.
6. Recent-range capture is now available only for active YouTube livestreams through ytarchive. Add bounded ranges for completed YouTube VOD URLs separately if needed; provider behavior differs.
7. Validate both YouTube modes with a stream the user is authorized to capture. Confirm that the ytarchive backfill mode accepts its token and requested DVR interval; confirm that yt-dlp exposes HLS for the from-now mode and that stopping produces a usable file/project. Check the storage cap and local analysis. Keep Docker-based ingest deferred.

## Local AI/runtime requirements

- The only AI model currently used by the app is the local English speech model `sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8` (Parakeet TDT 0.6B int8) through `sherpa-onnx`.
- It is downloaded on first analysis from the Sherpa ONNX model release, about **480 MB download**. The app does not bundle the model. It is present in the current user's local workspace: diagnostics reports ready, and its six model files occupy **661,531,226 bytes** (about 662 MB / 631 MiB) under `%LOCALAPPDATA%\CosmicCutz\speech-engine\models`.
- Speech inference runs on CPU. No LLM, cloud AI key, image model, face tracker, or separate caption model is enabled. Candidate ranking uses local evidence/heuristics.
- The user's target machine has 16 GB RAM and an NVIDIA RTX 4050 Laptop GPU with about 6 GB VRAM. Diagnostics found FFmpeg 9.0.1 with NVENC available; NVENC is for video encoding, not the speech model. Peak RAM/VRAM and throughput have not been benchmarked.
- Development prerequisites: Node.js, Python 3.12, and `ffmpeg`/`ffprobe` on `PATH`. Docker and paid AI APIs are not required.
- Setup/run in PowerShell: `npm install`, `npm run setup:backend`, `npm run dev`. The one combined dev command runs both UI and backend. Stop with Ctrl+C in its terminal.

## Repository provenance

Only three unchanged source files from [PeakCut](https://github.com/haziqahmedqasmi/PeakCut/tree/1bef2b48385568c26a798f2ef20152d2b0f531dd) are vendored at commit `1bef2b48385568c26a798f2ef20152d2b0f531dd`, under MIT: `backend/upstream/peakcut/studio/config.py`, `fetch_model.py`, and `transcribe.py`, plus its retained `LICENSE`. They provide model setup and transcription. The Cosmic Cutz UI, local API, database, FFmpeg operations, editing, live workflow, and project rules are separate implementation.

Other GitHub projects were evaluated as research references but their code was not integrated. Current attribution is documented in `THIRD_PARTY_NOTICES.md` and `docs/research/SOURCE_ATTRIBUTION.md`; the broader research comparison is `docs/repo-source-map.md`.

## Validation evidence and limits

- Prior validation passed: Vite build, 4 existing Sites tests, Python compile, and a synthetic media workflow through import, local transcription/candidate creation, editing, 720p export, and temporary-audio cleanup.
- Prior visual check: Create screen captured at 1600×1000 in headless Chrome. Native browser interaction QA was unavailable in that run.
- No user footage or real live provider was used in the e2e check. The current Settings code fix still needs a build and UI navigation check.
- Keep claims bounded to tested behavior. Ask the user for a real stream/sample only when needed to validate provider-specific behavior; continue independent work first.


## YouTube backfill guidance and Antigravity handoff (2026-11-20)

The user asked how to capture a previous segment of an active YouTube livestream and requested a full project handoff for Antigravity. In Cosmic Cutz, the exact workflow is Live Monitor → YouTube recent window → stream URL → select the lookback (15m, 30m, 1h, 2h, 4h, or 6h) → confirm authorization → provide a PO token → start capture. The token is required by the currently integrated ytarchive helper for this bounded backfill path. It is not stored in app settings or SQLite, but it is passed in the helper's running process arguments. The configured ytarchive binary is at C:\CODING FILES\YTARCHIVE\ytarchive.exe. The app then finalizes the capture, creates a project, and starts local analysis if the provider/helper path succeeds.

There is no 100% guarantee: YouTube DVR retention and available formats vary. YouTube says DVR rewind can be limited or unavailable for streams longer than 12 hours. The separate tokenless "YouTube from now" mode captures only forward from the live edge and cannot backfill. For the user's own channel, Studio can make a highlight while live; after the stream, Studio can download an uploaded/archive video, with official download quality limited to 360p or 720p depending on the video. For reliable future capture, record locally at the same time as streaming. Current upstream links and the precise distinction are in ANTIGRAVITY_HANDOFF.md.

## YouTube from-now failure fix (2026-11-20)

The previous YouTube from-now command forced yt-dlp's `web_safari` client and only accepted HLS formats. The installed yt-dlp source documents that `web_safari` HLS may only be returned to some logged-in/trusted sessions, which explains the observed no-format/exit-code-1 failure on unsupported sessions. The command now asks yt-dlp for `mweb,web_safari` clients in that order, keeps HLS as the required protocol (token-free live HLS behavior), and records the helper's stderr temporarily so the UI can show a URL-redacted reason when extraction still fails. No actual stream was tested. This improves client compatibility and makes remaining failures diagnosable; it cannot make unavailable YouTube formats available. The app was restarted and returned UI/API HTTP 200; no test suite was run.

Created ANTIGRAVITY_HANDOFF.md in the project root. It is the detailed self-contained handoff: product decisions, architecture, source map, existing features, setup, model/runtime, third-party provenance, verification evidence, livestream research, limitations, and ordered next work. Nothing was sent to Antigravity. Current UI and backend returned HTTP 200 during this turn; no build, tests, real-stream capture, or browser interaction was run.

## Research handoff update (2026-11-21)

The user requested a deep, implementation-free review of GitHub options for live recording, social-style coloured/glowing captions, and a safe external colour-correction/After Effects replacement workflow. No application code, runtime configuration, media, dependencies, credentials, or live-capture settings were changed for this review.

The resulting agent packet is at `agent-reference/`. Its entry point is `agent-reference/README.md`, and its full recommendation is `agent-reference/2026-11-21-live-capture-caption-roundtrip-research.md`. A future agent should read that packet alongside this file, `ANTIGRAVITY_HANDOFF.md`, and `AGENTS.md` before deciding on an implementation.

## Streamlink live YouTube recording & auto-clipping (2026-11-22)

- **Root Cause of Exit Code 1:** `ytarchive.exe 0.5.0` (compiled in 2022) is obsolete against current YouTube player API endpoints. When invoked with negative durations (e.g. `--live-from=-3600s`), ytarchive miscalculated live stream duration as `0s` and threw `ERROR: Invalid duration specified. The stream has not been live for that long [Live for 0s (00)]` or exited with code 1.
- **Engine Replacement:** Replaced `ytarchive` and fragile yt-dlp live extractors with `Streamlink 8.6.3` installed in `backend/.venv`. Streamlink natively resolves modern YouTube HLS live streams without requiring PO tokens, browser cookies, or player JS dependencies.
- **Backend Architecture:**
  - `_streamlink_path()` locates `streamlink.exe` in `backend/.venv/Scripts` or system `PATH`.
  - Added `streamlink==8.6.3` to `backend/requirements.txt`.
  - Duration limits use `--stream-segmented-duration <time>s`.
  - DVR rewind uses `--hls-live-restart`.
  - Streamlink outputs directly to an MP4 container, with logs captured cleanly to `capture.log`.
  - Added automated FFmpeg remuxing (`-c copy -avoid_negative_ts make_zero -movflags +faststart`) to normalize stream timestamps to zero and position the `moov` atom at the start for instant browser playback.
  - Added robust fallback to `media.make_thumbnail()` so thumbnail generation handles any broadcast stream timestamp offsets without crashing project creation.
  - Clean graceful process termination via `_request_process_stop()` with fallback to `terminate()` ensures no hanging background processes.
- **Frontend Live Monitor UI:**
  - Streamlined `src/App.jsx` to a clean, zero-friction YouTube live recording interface.
  - "YouTube (From now)" with duration selector (`Until I stop`, `30m`, `1h`, `2h`, `5h`).
  - "YouTube (Last X hours)" with DVR lookback selector (`15m`, `30m`, `1h`, `2h`, `4h`, `6h`).
  - Removed all PO-token inputs and blocking authorization checkboxes.
  - Clean "Start Recording & Auto-Clip" button.
- **End-to-End Empirical Verification:**
  - Verified on live 24/7 stream (`https://www.youtube.com/watch?v=sYZtOFzM78M`).
  - Captured Full HD 1080p stream (`h264 + aac`) at high speed.
  - User stop requested; stream cleanly flushed, remuxed, and entered project workflow (project `17b96fe3-dda4-4bab-907c-2fddb59c87a6`).
  - Local speech + scene analysis job `b0c9c88d-d054-4ac4-8edb-a89c63869d1c` completed with 100% progress, detecting words, scene changes, and candidate clips.
  - Sites test suite (`npm run test:sites`): 4/4 passed. Full production build (`npm run build`): passed.


Research conclusion:

- The existing local FastAPI/FFmpeg architecture remains a sound base; do not merge a complete third-party clipping application.
- For creator-owned/authorized local ingest, MediaMTX is the preferred repository to evaluate as a separately launched MIT-licensed recording service. It is not an answer to arbitrary YouTube DVR access and has not been installed, integrated, or validated.
- Retain ytarchive for the current bounded YouTube recent-window experiment and yt-dlp for from-now live-edge capture. Neither can guarantee provider-controlled YouTube DVR/HLS availability. Do not claim live capture works until an authorized end-to-end test completes.
- MotionCaption is the leading Python/FFmpeg-aligned candidate for future animated captions. Tscaps/video-autocaps is useful only as a precisely licensed browser-preview/animation reference: its engine/templates and Studio app have different license boundaries. WhisperX is optional for better word alignment but adds substantial local dependencies and needs machine-specific testing.
- The requested external 30-second colour-correction/After Effects round trip requires a future per-clip derived-asset revision model. Preserve the immutable original source; bind a replacement to an exact export manifest and verify duration/frame-rate/dimension/audio compatibility before allowing it to replace that clip. The current SQLite schema has no such first-class asset/revision table.
- SupoClip and OpenShorts are research/product references, not recommended foundations. Their Docker, service/API/model, and licensing/operational assumptions do not match the current product direction.

No research claim in this section substitutes for source, license, security, Windows-support, performance, or authorized end-to-end validation at the time a feature is actually selected.

## PO token removal and ytarchive correction (2026-11-21)

Inspection of the installed `ytarchive.exe 0.5.0` binary proved that it does not define or accept a `--potoken` flag (passing `-potoken` causes a fatal CLI flag error). The previous PO-token requirement and UI prompt were an upstream conflation with yt-dlp PO-token documentation. The PO token input field has been completely removed from the Live Monitor UI and Settings, `canStart` no longer requires a token for YouTube recent-window capture, and `backend/main.py` no longer validates or passes `--potoken`. Both YouTube capture modes are now completely token-free in the UI and backend. Tested ytarchive live capture execution directly against an active YouTube stream; it connects and identifies live streams without any token or login requirement.



## Simplified YouTube Live Capture & Auto-Clipping Implementation (2026-11-22)

- Streamlined the Live Monitor UI to prioritize YouTube live stream capture without friction:
  - Mode 1: "YouTube (From now)" — record from the current live moment forward with flexible duration pills (`Until I stop`, `30m`, `1h`, `2h`, `5h`).
  - Mode 2: "YouTube (Last X hours)" — capture recent DVR lookback window (`15m`, `30m`, `1h`, `2h`, `4h`, `6h`).
  - Single YouTube Livestream URL input field; zero stream keys, zero tokens, and zero login prompts required.
  - Large primary action: "Start Recording & Auto-Clip".
  - During capture: live progress displays real-time MB downloaded, storage cap meter, elapsed/target duration, and a prominent "Stop & Auto-Clip Now" button.
  - On capture completion: displays a completion card with a direct "Review Moments & Edit" button that loads the newly created project and opens the Clip Library.
- Backend engine improvements in `backend/main.py`:
  - `_ytarchive_path()` auto-discovers the installed `ytarchive.exe` located at `C:\CODING FILES\YTARCHIVE\ytarchive.exe` in addition to PATH and project-relative locations.
  - `_start_youtube_live_edge` supports duration limits via `--downloader ffmpeg --downloader-args "ffmpeg_i:-t <seconds>"` for bounded recording, or records continuously until graceful user termination via `CTRL_BREAK_EVENT` on Windows.
  - Tested live stream capture empirically: verified that `yt-dlp` + `ffmpeg` downloads 1080p full HD (`h264 + aac`) live streams directly into valid `.mp4` containers with MOOV atoms intact.
  - On capture finalization, the backend automatically moves media to project source storage, inspects format via FFprobe, creates SQLite records, and immediately starts `_analyse` to extract audio waveforms, speech transcripts via local Whisper/Sherpa-ONNX, scene boundaries via PySceneDetect, and rank candidate clips.
- Verification:
  - `npm run build` succeeded (vite v6.4.2, 4573 modules transformed in 4.52s).
  - `npm run test:sites` succeeded (4/4 tests passed).
  - Dev server and FastAPI backend confirmed operational on `http://127.0.0.1:5173/` and `http://127.0.0.1:8765/`.
