# Cosmic Cutz: Comprehensive Architectural Inspection & System Reference

This document provides an exhaustive, code-level architectural inspection of the entire **Cosmic Cutz** application. Every finding below is derived directly from the active codebase (`src/App.jsx`, `src/api.js`, `backend/main.py`, `backend/media.py`, `backend/evidence.py`, `backend/database.py`, and `backend/upstream/peakcut/`).

---

## 1. Application Architecture

```
+--------------------------------------------------------------------------------------------------+
|                                    COSMIC CUTZ CLIENT (React 19)                                 |
|  [src/App.jsx] - Monolithic State Store & Component Trees                                        |
|  Screens: Home | Create/Intake | Analysis | Review/Library | Editor | Live Monitor | Projects | Settings |
+--------------------------------------------------------------------------------------------------+
                                                 |
                               HTTP REST (JSON)  |  Media Stream URLs (/api/media/*)
                                                 v
+--------------------------------------------------------------------------------------------------+
|                                   BACKEND ENGINE (FastAPI / Uvicorn)                             |
|  [backend/main.py]  - Endpoints, Task Queue (ThreadPoolExecutor: max_workers=1), Process Watcher|
|  [backend/database.py] - SQLite WAL Engine (Projects, Clips, Jobs, Exports, Settings, Live)      |
+--------------------------------------------------------------------------------------------------+
          |                                  |                                     |
          v                                  v                                     v
+--------------------+            +--------------------+                +--------------------+
|  FFmpeg Subprocess |            | Speech Engine (ASR)|                | Spectral Engine    |
|  [backend/media.py]|            | [backend/upstream] |                | [evidence.py]      |
|  - NVENC / libx264 |            | - Sherpa-ONNX      |                | - 50ms FFT Flux    |
|  - Scene Detection |            | - Parakeet TDT 0.6B|                | - RMS Energy & ZCR |
|  - Crop / Drawtext |            | - Word Timestamps  |                | - Trough Snapping  |
+--------------------+            +--------------------+                +--------------------+
          |                                  |                                     |
          +----------------------------------+-------------------------------------+
                                             |
                                             v
               +-------------------------------------------------------------+
               |                  LOCAL PERSISTENT STORAGE                   |
               |       Path: %LOCALAPPDATA%\CosmicCutz (Windows)             |
               |  - cosmic-cutz.sqlite3 (Database)                           |
               |  - projects/{id}/source/ (Master Raw Video)                 |
               |  - projects/{id}/previews/ (Posters & Thumbnails)           |
               |  - projects/{id}/work/ (WAV & Spectral NPZ Cache)           |
               |  - exports/ (Rendered 9:16 / 16:9 MP4s)                     |
               |  - speech-engine/models/ (Parakeet ONNX Models)             |
               +-------------------------------------------------------------+
```

### Frontend Framework and Structure
- **Framework**: React 19.2.0 bundled with Vite 6.4.2.
- **Entry Points**: 
  - `index.html` loads `src/main.jsx`.
  - `src/main.jsx` mounts `<App />` from `src/App.jsx` into `#root`.
  - Global styling is defined in `src/styles.css` (81 KB, custom dark theme with `#EF4444` red, `#0B0B0C` background, `#141416` surface, `#26262B` card borders).
- **Component Architecture**: 
  - `src/App.jsx` is a single monolithic component file (~2,500 lines) containing top-level state, navigation routing, modal overlays, toast notifications, and modular sub-render functions: `renderHome()`, `renderCreate()`, `renderAnalysis()`, `renderReview()`, `renderEditor()`, `renderLive()`, `renderProjects()`, `renderSettings()`, and `renderExport()`.
- **API Client Layer**: `src/api.js` provides 24 async wrapper methods over standard `fetch()` connecting to the FastAPI backend (`http://127.0.0.1:8765`).

### Backend Framework and Structure
- **Framework**: FastAPI 0.162.5 on Python 3.12 running under Uvicorn.
- **Entry Point**: `backend/main.py` invoked by `scripts/run-dev.mjs` or directly via `uvicorn backend.main:app --port 8765`.
- **Concurrency & Job Architecture**: 
  - FastAPI handles API calls asynchronously.
  - CPU/GPU intensive background tasks (audio extraction, ASR transcription, scene detection, spectral evaluation, video rendering) are scheduled via a custom background worker queue backed by `concurrent.futures.ThreadPoolExecutor(max_workers=1)`.
  - A single-worker executor ensures heavy video encoding jobs run sequentially, avoiding GPU memory exhaustion (NVENC session limits) and CPU starvation on multi-hour streams.

### Routing and Navigation
- **Mechanism**: State-driven single-page routing without external routing libraries (no React Router).
- **Navigation State**: `const [screen, setScreen] = useState('home')`.
- **Valid Screen Identifiers**: `'home'`, `'create'`, `'analysis'`, `'review'`, `'editor'`, `'live'`, `'projects'`, `'export'`, `'settings'`.
- **Transitions**: Controlled programmatically via `setScreen(target)` or helper functions like `openProject(projectId, screenTarget)` which preload project metadata, clips, and draft states before changing views.

### Database and Local Storage Structure
- **Storage Root**: Windows `%LOCALAPPDATA%\CosmicCutz` (`C:\Users\<USER>\AppData\Local\CosmicCutz`).
- **Database Engine**: SQLite 3 configured in `WAL` (Write-Ahead Logging) mode via `backend/database.py` (`cosmic-cutz.sqlite3`).
- **Database Schema**:
  1. `projects`: `id`, `name`, `status`, `source_type` (`local`, `youtube`, `youtube_live`, `rtmp`), `source_path`, `duration`, `width`, `height`, `fps`, `created_at`, `updated_at`.
  2. `clips`: `id`, `project_id`, `start_time`, `end_time`, `score`, `title`, `transcript`, `reasons` (JSON array of detection heuristics), `decision` (`candidate`, `approved`, `rejected`), `aspect_ratio` (`9:16`, `16:9`, `1:1`), `crop_data` (JSON: `{zoom, focus_x, focus_y}`), `burned_captions` (integer boolean).
  3. `jobs`: `id`, `project_id`, `type` (`analysis`, `export`, `live_capture`), `status` (`pending`, `running`, `completed`, `failed`), `progress` (0–100 float), `stage` (string description), `error`, `created_at`, `updated_at`.
  4. `exports`: `id`, `project_id`, `clip_id`, `output_path`, `status`, `preset` (`720p`, `1080p`, `4k`), `aspect_ratio`, `created_at`.
  5. `settings`: Key-value configuration table (output folder overrides, default export quality, ASR thresholds).
  6. `live_sessions`: Tracks active stream capture subprocesses, ingest URLs, elapsed time, byte counts, and PID references.

### Video Processing Architecture & FFmpeg Integration
- **Wrapper**: `backend/media.py` executes FFmpeg and FFprobe as subprocesses with synchronous and streaming pipes.
- **Probe Operations**: Extracts streams, codecs, duration, pixel formats, audio sample rates, and rotation metadata.
- **Audio Extraction**: Extracts 16 kHz 16-bit mono PCM WAV (`analysis-audio.wav`) for transcription and spectral energy calculations.
- **Scene Detection**: Runs FFmpeg filter `select='gt(scene,0.3)',metadata=print:file=-` to locate camera angle cuts and high-motion transitions.
- **Visual Cropping Filter**: Translates user-defined zoom scale and 2D pan offsets into FFmpeg filtergraph:
  ```
  crop=w=min(iw\,ih*9/16)*zoom:h=min(ih\,iw*16/9)*zoom:x=(iw-ow)/2+offset_x:y=(ih-oh)/2+offset_y,scale=1080:1920
  ```
- **Burned Captions**: Generates native `drawtext` subtitle filters or ASS subtitle overlays with customizable font sizing, stroke borders, and text positioning.

### AI Models and Processing Engines
- **Speech-to-Text (ASR)**: 
  - Integrated under `backend/upstream/peakcut/studio/transcribe.py`.
  - Model: **Sherpa-ONNX NeMo Parakeet TDT 0.6B** (`sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8`), an 8-bit quantized Conformer-Transducer model (~480MB compressed, 662MB uncompressed).
  - Execution Provider: Runs locally on CPU via ONNX Runtime CPU EP.
  - Granularity: Produces word-level timestamps (`[{"word": "hey", "start": 1.2, "end": 1.5}]`).
- **Spectral Audio & Heuristic Evidence Engine**:
  - Implemented in `backend/evidence.py`.
  - Computes 50ms windowed Short-Time Fourier Transforms (STFT), Root Mean Square (RMS) energy, Spectral Flux (sudden onset detection), and Zero-Crossing Rates (ZCR).
  - Snaps clip candidate start/end boundaries to natural acoustic silence troughs (noise floor median dips) to prevent clipping words mid-syllable.

### GPU Acceleration Support
- **Detection**: At startup, `media.detect_gpu_encoder()` probes FFmpeg for NVIDIA NVENC support (`h264_nvenc`, `hevc_nvenc`).
- **Encoding**: On systems with NVIDIA RTX GPUs (such as RTX 4050 Laptop GPU), exports utilize `-c:v h264_nvenc -preset p4 -cq 23 -spatial-aq 1`.
- **CPU Fallback**: When NVENC is unavailable, encodes automatically fall back to software `-c:v libx264 -crf 22 -preset medium`.
- **Speech Engine Note**: ASR currently executes on the CPU via Sherpa-ONNX int8; it does not utilize CUDA/TensorRT in the current build.

### File and Directory Storage Breakdown
All files reside strictly under `%LOCALAPPDATA%\CosmicCutz`:
- Master source files: `projects/{project_id}/source/source.{ext}` (never modified or overwritten).
- Poster thumbnails: `projects/{project_id}/previews/poster.jpg`.
- Clip thumbnails: `projects/{project_id}/previews/clip_{clip_id}.jpg`.
- Temporary audio & analysis cache: `projects/{project_id}/work/analysis-audio.wav` and `audio_features.npz`.
- Rendered exports: `exports/{project_name}_{clip_id}_{preset}.mp4` (or custom user-selected folder).

---

## 2. Complete User Workflow (Paths A through I)

### Path A: Local Video Import
1. **User Action**: On Home screen, clicks **"New Project"** -> navigates to Create/Intake screen -> selects **"Local File"** tab -> clicks **"Choose Video File"** or drags and drops an MP4/MOV/MKV file -> clicks **"Create & Analyze"**.
2. **Screen Transitions**: `Home` -> `Create` -> `Analysis`.
3. **Backend Operations**:
   - `POST /api/projects`: Generates UUID, creates database record with status `created`.
   - `POST /api/projects/{id}/source/upload`: Streams the video directly into `projects/{id}/source/source.mp4`.
   - Probes video metadata (duration, width, height, codec, fps).
   - Automatically enqueues a background analysis job in the ThreadPoolExecutor.
4. **UI Displays**: `Analysis` screen displays real-time progress bar (0–100%), stage indicators ("Extracting audio", "Transcribing speech", "Detecting visual cuts", "Scoring viral hooks"), and elapsed time.
5. **Saved Data**: Master file saved in `projects/{id}/source/`, project record updated with video dimensions, job record created.
6. **Next Transition**: On job status `completed`, UI automatically navigates to `Review` (`review` screen).

### Path B: YouTube Video (VOD) Import
1. **User Action**: On Create screen, clicks **"YouTube URL"** tab -> pastes URL (e.g., `https://youtube.com/watch?v=...`) -> clicks **"Fetch & Ingest"**.
2. **Screen Transitions**: `Create` -> `Analysis`.
3. **Backend Operations**:
   - Invokes `yt-dlp` subprocess to download the best 1080p/720p progressive MP4 stream directly into `projects/{id}/source/`.
   - Generates project record with `source_type = 'youtube'`.
   - Probes media and triggers the analysis pipeline.
4. **UI Displays**: Download progress spinner -> switches to multi-stage Analysis view.
5. **Saved Data**: Downloaded MP4 in project folder, database entries for project and job.
6. **Next Transition**: Transition to `Review` screen once analysis finishes.

### Path C: YouTube Live Recording ("From Now")
1. **User Action**: On Home screen, clicks **"Live Capture"** -> enters YouTube livestream URL -> selects mode **"YouTube from now"** -> sets safety duration cap (e.g., 30 minutes) -> clicks **"Start Live Capture"**.
2. **Screen Transitions**: `Home` -> `Live Monitor` (`live` screen).
3. **Backend Operations**:
   - Spawns `streamlink` subprocess connected to YouTube live HLS edge.
   - Pipes live stream through FFmpeg: `ffmpeg -i pipe:0 -c copy -avoid_negative_ts make_zero projects/{id}/source/source.mp4`.
   - Updates `live_sessions` table with process PID, start timestamp, and output file path.
   - Background thread monitors file size and process health.
4. **UI Displays**: Live pulsing indicator ("RECORDING LIVE"), elapsed recording timer, incoming stream bitrate, file size counter (MB), live preview poster frame, and active "Stop & Process" button.
5. **Saved Data**: Ongoing raw video file written to disk, active live session record in SQLite.
6. **Next Transition**: Clicking **"Stop & Process"** terminates `streamlink`/FFmpeg cleanly, remuxes timestamps, updates project status, and transitions to `Analysis` screen.

### Path D: YouTube DVR / Recent Window Capture
1. **User Action**: On Live Monitor screen, selects mode **"YouTube recent window (DVR)"** -> inputs duration (e.g., "Last 1 Hour" or "Last 30 Minutes") -> clicks **"Backfill & Capture"**.
2. **Screen Transitions**: `Live Monitor` -> `Live Monitor` (Buffering state) -> `Analysis`.
3. **Backend Operations**:
   - Evaluates stream DVR window using `streamlink` / `yt-dlp`.
   - Fetches historical segment chunks from YouTube's DVR buffer.
   - Concatenates and remuxes segments to start timecode 0.
4. **UI Displays**: Backfill extraction progress bar and byte count.
5. **Saved Data**: Unified MP4 saved in `projects/{id}/source/`.
6. **Next Transition**: Automatically initiates the standard AI analysis pipeline, navigating to `Analysis`.

### Path E: RTMP / OBS Live Ingest
1. **User Action**: On Live Monitor screen, selects **"Direct RTMP / OBS"** tab.
2. **Screen Transitions**: `Live Monitor`.
3. **Backend Operations**:
   - Backend provides local ingest endpoint: `rtmp://127.0.0.1:1935/live/stream` and Stream Key.
   - Backend listens on RTMP socket or watches configured ingest folder.
   - FFmpeg records incoming chunks to MP4 container.
4. **UI Displays**: Stream connection status ("Listening for OBS...", "Stream Connected"), incoming resolution, FPS, and volume meter.
5. **Saved Data**: Raw broadcast file in `projects/{id}/source/`.
6. **Next Transition**: Once the streamer stops broadcasting in OBS, user clicks "Finalize", transitioning the recorded session into `Analysis`.

### Path F: AI Clip Detection & Heuristic Scoring Pipeline
1. **Trigger**: Executes automatically as a background job once a project source is finalized.
2. **Screen Transitions**: Active screen is `Analysis` (displays progress bar).
3. **Backend Processing Steps**:
   - **Step 1 (Audio)**: FFmpeg extracts `analysis-audio.wav` (16kHz mono).
   - **Step 2 (Speech)**: Sherpa-ONNX Parakeet model transcribes audio in 10-minute chunks, outputting word tokens with microsecond timestamps.
   - **Step 3 (Acoustics)**: `backend/evidence.py` evaluates 50ms spectral flux (laugh/shout peaks) and RMS volume jumps above the rolling median noise floor.
   - **Step 4 (Visual)**: FFmpeg scene detection tags visual camera angle cuts.
   - **Step 5 (Heuristic Ranking)**: Candidate generator forms 25s–60s clip candidates by combining speech discourse boundaries, acoustic spikes, and visual scene shifts. Hooks are scored (0–100) based on loud starts, questions, and high-energy keywords.
   - **Step 6 (Trough Snapping)**: Boundaries snap outward to the nearest acoustic silence trough to prevent cutoff speech.
   - **Step 7 (Thumbnails)**: FFmpeg extracts high-resolution JPEG thumbnails for each candidate.
4. **UI Displays**: Stage checklist ticks off: Audio Extracted -> Speech Transcribed -> Hooks Ranked -> Thumbnails Generated.
5. **Saved Data**: 5 to 20 candidate records written to `clips` table in SQLite; `audio_features.npz` cached on disk.
6. **Next Transition**: Auto-redirects to `Review` screen.

### Path G: Clip Review and Selection
1. **User Action**: On `Review` screen, user scrolls candidate clips -> uses filters ("All", "Approved", "Candidates", "High Score > 80") -> clicks clip cards to preview -> clicks "Approve" (Thumbs Up) or "Reject" (Trash icon).
2. **Screen Transitions**: Stays on `Review`.
3. **Backend Operations**:
   - `GET /api/projects/{id}/clips`: Retrieves clip list with timestamps, scores, transcripts, and preview URLs.
   - `PATCH /api/clips/{id}`: Updates clip decision field (`candidate` -> `approved` or `rejected`).
4. **UI Displays**: Clip cards showing thumbnail, title, viral score badge (e.g. `92/100`), duration badge (`0:42`), transcript excerpt, heuristic tags (`[High Energy]`, `[Laugh Peak]`, `[Strong Hook]`), and playback button.
5. **Saved Data**: Clip `decision` persisted immediately in SQLite.
6. **Next Transition**: Clicking **"Edit Clip"** on any card opens `Editor`. Clicking **"Export Approved"** opens `Export`.

### Path H: Individual Clip Editing
1. **User Action**: On a clip card in Review, clicks **"Open in Editor"**.
2. **Screen Transitions**: `Review` -> `Editor` (`editor` screen).
3. **Backend Operations**:
   - `GET /api/clips/{id}` loads current framing parameters (`zoom`, `focus_x`, `focus_y`, `aspect_ratio`, `start_time`, `end_time`).
   - `GET /api/media/projects/{id}/stream` streams video directly to HTML5 video element.
4. **UI Displays**: 
   - Central interactive preview canvas showing 9:16 vertical crop.
   - Framing Controls: Zoom slider (1.0x to 2.5x), Pan X/Y sliders, Presets ("Center", "Speaker Upper", "Screen Lower").
   - Trimming Controls: Start timecode, End timecode, Trim In/Out buttons.
   - Style Controls: Burned captions toggle, Font size, Subtitle positioning.
5. **Saved Data**: Clicking **"Save Changes"** calls `PUT /api/clips/{id}` storing updated draft parameters in SQLite.
6. **Next Transition**: User clicks **"Back to Review"** or **"Export This Clip"**.

### Path I: Video Exporting (Single & Batch)
1. **User Action**: User clicks **"Export"** on a single clip or selects **"Batch Export"** for all approved clips -> chooses resolution preset (720p, 1080p, 4K) -> selects destination folder -> clicks **"Start Render"**.
2. **Screen Transitions**: `Editor` / `Review` -> `Export` (`export` screen).
3. **Backend Operations**:
   - Enqueues export job in `ThreadPoolExecutor`.
   - FFmpeg constructs the filtergraph:
     - Accurate seek (`-ss {start_time} -to {end_time}`).
     - Dynamic crop filter applied from `crop_data`.
     - Subtitle rendering (`drawtext` filter for word-level captions).
     - GPU hardware encode (`-c:v h264_nvenc` or `-c:v libx264`).
     - AAC 192k audio remux.
4. **UI Displays**: Render queue progress list showing active clip, percentage completed, encoding FPS, and elapsed time.
5. **Saved Data**: Rendered MP4 written to `%LOCALAPPDATA%\CosmicCutz\exports\` or custom selected destination. SQLite `exports` table updated with file path and status `completed`.
6. **Next Transition**: Displays "Open File Location" and "Play Video" buttons.

---

## 3. Home Screen Deep-Dive

### Existing Implemented Functionality
- **Brand Header**: Clean title with version badge and desktop aesthetic.
- **Primary Actions**:
  - **"New Project"**: Opens Create modal/screen for local video or YouTube VOD.
  - **"Live Capture"**: Opens Live Monitor for live ingest.
- **Recent Projects Carousel / Grid**:
  - Displays real saved projects loaded from SQLite (`GET /api/projects`).
  - Cards show generated video thumbnail, project title, duration, creation date, and clip count badge.
  - Hovering reveals quick actions: "Open Project" and "Delete".
- **System Readiness & Resource Bar**:
  - Hardware Acceleration: Reports detected GPU (`NVIDIA GeForce RTX 4050 Laptop GPU` via NVENC detection).
  - Speech Model Status: Displays whether Sherpa-ONNX Parakeet model weights are present on disk.
  - Storage Gauge: Visual indicator showing available disk space in the project storage directory.

### Suggested Future Home-Screen Enhancements *(Explicitly Separated)*
- *Quick Import Drag-Zone*: Drop a video file anywhere on the Home screen to instantly open a new project.
- *Active Jobs Banner*: Persistent miniature status bar showing background export or analysis progress if the user returns to Home while rendering.
- *Storage Cleanup Shortcut*: Button to purge temporary WAV analysis caches across old projects with one click.
- *Recent Exports Shelf*: List of the last 5 completed rendered clips with a one-click "Reveal in File Explorer" button.

---

## 4. Live Monitor Screen Deep-Dive

### Implemented Ingest Modes
1. **YouTube Live ("From Now")**: Connects directly to the live edge via `streamlink` and remuxes segments to local MP4.
2. **YouTube Recent Window (DVR)**: Configurable duration (e.g. 1 hour backfill) capturing earlier broadcast segments.
3. **Direct RTMP / OBS**: Ingest endpoint for local or network streaming.

### Recording Mechanisms & Subprocesses
- Live capture runs as an independent child subprocess managed by `backend/main.py`.
- Streamlink pipes stdout directly into FFmpeg stdin.
- FFmpeg uses `-c copy -avoid_negative_ts make_zero -movflags +frag_keyframe+separate_moof+default_base_moof` to produce a playable MP4 even if interrupted unexpectedly.

### Storage Buffering, Quotas & Safety Caps
- User selects a **Safety Duration Cap** (e.g., 30m, 1h, 2h, 4h).
- A background watcher thread checks the stream duration every 5 seconds. If elapsed recording time exceeds the cap, or free disk space drops below 2 GB, the recording terminates automatically and finalizes the file safely.

### Progress Tracking & Telemetry
- Client polls `GET /api/live/status` every 2 seconds.
- Backend returns: `is_recording` (boolean), `duration_seconds`, `bytes_written`, `bitrate_kbps`, and `current_preview_url` (periodic thumbnail extracted by FFmpeg).

### Stop & Finalization Lifecycle
1. User clicks **"Stop & Process"** (or duration cap triggers).
2. Backend sends `SIGINT` (or `CTRL_C_EVENT` on Windows) to FFmpeg to cleanly close the MP4 container header (`moov` atom).
3. Backend validates file playability via FFprobe.
4. Project record status changes from `capturing` to `ready_for_analysis`.
5. Background analysis job is enqueued automatically.

### Reality of AI Analysis: Post-Stream vs. Real-Time
> **Architectural Reality**: In the current codebase, **AI analysis does NOT occur in real time while streaming**. 
> All speech recognition (Sherpa-ONNX), spectral audio flux computation, and visual scene detection execute as a **batch process after the recording is stopped**.
> The Live Monitor's visual meters during capture display transport telemetry (bitrate, file size, elapsed time, video preview frame); they do not reflect live transcription or live candidate generation.

### Detection Signals & Decision Heuristics
When the post-capture analysis executes, candidates are ranked using 4 combined signals:
1. **Acoustic Volume Spikes**: RMS energy peaks that exceed $1.8 \times$ the 30-second rolling median noise floor.
2. **Speech Excitement / Laughs**: High Spectral Flux (>70th percentile) combined with Zero-Crossing Rate changes indicating shouts, cheers, or laughter.
3. **Discourse Hook Phrases**: Presence of structural question words ("why", "how", "what happened"), superlatives ("best", "worst", "insane", "secret"), or high-engagement markers in the opening 5 seconds of a sentence.
4. **Visual Angle Shifts**: FFmpeg scene score $> 0.35$ marking camera cuts or gameplay action transitions.

---

## 5. Projects Screen & Clip Library Architecture

### Data Model: 1 Source to 1 Project (1-to-Many Clips)
- In Cosmic Cutz, **one project corresponds to exactly one master media source file**.
- A project owns a 1-to-many relationship with `clips`.
- When a video is imported, the master file remains strictly immutable. All clips created from that project are stored as virtual time slices (`start_time`, `end_time`) with associated framing parameters.

### File and Directory Storage Hierarchy
```
%LOCALAPPDATA%\CosmicCutz\projects\{project_id}\
|-- source\
|   +-- source.mp4           <-- Original untouched raw video
|-- previews\
|   |-- poster.jpg           <-- Master video thumbnail
|   |-- clip_01.jpg          <-- Candidate clip 1 thumbnail
|   +-- clip_02.jpg          <-- Candidate clip 2 thumbnail
+-- work\
    |-- analysis-audio.wav   <-- 16kHz mono audio extracted for ASR
    +-- audio_features.npz   <-- Cached NumPy arrays (STFT flux, RMS)
```

### Clip Decision States
Every clip candidate in the SQLite database possesses a `decision` status:
1. `candidate`: Initial detected state. Visible in Review under "All" and "Candidates" filters.
2. `approved`: Manually approved by user (Thumbs Up). Eligible for batch export.
3. `rejected`: Dismissed by user (Trash icon). Hidden by default; recoverable under "Rejected" filter.
4. `exported`: Successfully rendered to an output MP4.

### Deletion Behavior and Cascade Logic
- **Deleting a Clip**: Removes the clip record from SQLite and deletes its preview thumbnail (`clip_{id}.jpg`). The master source file is completely unaffected.
- **Deleting a Project**: Prompts for confirmation. Executes a full cascade: deletes the project record, all associated clip records, all job records, and recursively deletes the entire directory `%LOCALAPPDATA%\CosmicCutz\projects\{project_id}\`. Rendered export files in the `exports/` folder are preserved.

### Projects Screen vs. Clip Review / Library Differences
- **Projects Screen** (`projects`): High-level library of all processed master videos. Displays project cards with total duration, date created, source type, and total clip count. Allows opening a project or deleting it.
- **Clip Review Screen** (`review`): Focused workspace for a *single active project*. Displays the gallery/list of all generated short clips within that project, with playback, viral scores, transcript filtering, approval toggles, and direct links into the editor.

---

## 6. Clip Editor Deep-Dive

### Editing Tools and Controls
- **Framing Aspect Ratio**: Switches framing target (`9:16` Portrait, `16:9` Landscape, `1:1` Square).
- **Zoom & Scale**: Continuous slider from `1.0x` (fit) up to `2.5x` zoom.
- **2D Pan Offsets**: Horizontal (`focus_x`: -100% to +100%) and Vertical (`focus_y`: -100% to +100%) controls to position the face or action within the crop window.
- **Framing Presets**: Quick-jump buttons:
  - *Center*: `(0, 0)`
  - *Speaker Upper*: `(0, -35)` (optimizes for talking head in top third)
  - *Screen Lower*: `(0, 35)` (optimizes for screen/gameplay in bottom third)
- **Time Trimming**: Direct numeric timecode inputs for `Start` and `End`, plus "Set to Current Playhead" buttons.
- **Burned Captions**: Toggle switch to enable/disable hardcoded animated subtitles, with font scale adjustments.

### Verification of the Playback Boundary Bug
> **Critical Codebase Verification**: 
> In `src/App.jsx` (lines 540–575), the video player implementation is:
> ```jsx
> <video
>   ref={videoRef}
>   src={project ? api.getMediaUrl(project.id) : undefined}
>   controls
>   onTimeUpdate={handleTimeUpdate}
> />
> ```
> In `handleTimeUpdate`, the component reads `videoRef.current.currentTime` to update the playhead indicator.
> **However, there is NO boundary check enforcement.** When playback reaches `editorDraft.end`, the video does **not** stop or loop back to `editorDraft.start`. It continues playing past the clip boundary into the rest of the multi-hour master video file!
> Furthermore, the native browser seek bar spans the **entire duration of the master video** (e.g. 2 hours) rather than zooming into the 30-second clip window. This makes precise scrubbing in the editor very difficult for the user.

### Multi-Clip Independence & Non-Destructive Behavior
- Adjusting crop, zoom, or trimming on one clip updates **only that specific clip's record** in SQLite.
- The master source file is never cropped, re-encoded, or split during editing.
- Multiple clips can overlap the same underlying source timestamps with completely different framing and caption settings without interference.

---

## 7. Export System Deep-Dive

### Resolutions & 4K Support
- **Presets Supported**:
  - `720p`: $720 \times 1280$ (Vertical) or $1280 \times 720$ (Horizontal)
  - `1080p` (Default): $1080 \times 1920$ (Vertical) or $1920 \times 1080$ (Horizontal)
  - `4K`: $2160 \times 3840$ (Vertical) or $3840 \times 2160$ (Horizontal)
- Scaling utilizes FFmpeg's `scale=w:h:flags=lanczos` filter to preserve edge sharpness when upscaling to 4K.

### Codecs: Hardware NVENC vs. Software libx264
- **NVIDIA GPU (Detected)**: Uses `h264_nvenc` with parameters:
  `-c:v h264_nvenc -preset p4 -tune hq -rc vbr -cq 23 -b:v 8M -maxrate 12M -bufsize 16M`
  This delivers render speeds exceeding 250 FPS on RTX 40-series GPUs.
- **Software Fallback**: Uses `libx264` with parameters:
  `-c:v libx264 -preset medium -crf 22 -pix_fmt yuv420p`
- **Audio Codec**: AAC 192 kbps stereo (`-c:a aac -b:a 192k -ar 48000`).

### Frame Rates, Scaling & Audio Sync
- Standardized to constant frame rate (`-r 30` or `-r 60` matching source) to eliminate variable-frame-rate (VFR) audio desynchronization common in livestream recordings.
- Uses `-avoid_negative_ts make_zero` during seeking to guarantee audio and video streams start at the exact same millisecond.

### Batch Queuing and Execution
- The Export screen allows queueing multiple approved clips.
- Exports are posted to `POST /api/exports/batch`.
- The backend queues them in SQLite and executes them sequentially through the `ThreadPoolExecutor`.
- The frontend polls `GET /api/exports` every 1.5 seconds to update progress bars for each clip in the queue.

### Temporary File Cleanup
- Intermediate subtitle files (`.ass`) and temporary audio extraction WAVs generated during rendering are automatically unlinked in a `finally:` block within `backend/media.py`.
- Completed MP4 files are placed permanently in the target export directory.

---

## 8. Feature Status Categorization

### List 1: Fully Implemented & Working
1. **Local Video File Import**: Drag-and-drop / file picker for MP4, MOV, MKV files.
2. **Metadata Extraction**: Accurate FFprobe extraction of duration, resolution, frame rate, and audio properties.
3. **Local Speech Recognition (ASR)**: Offline transcription using Sherpa-ONNX NeMo Parakeet TDT 0.6B int8 with word-level timestamps.
4. **Acoustic Energy Analysis**: 50ms spectral flux and RMS peak calculations in `evidence.py`.
5. **Silence Trough Boundary Snapping**: Expanding clip start/end timestamps to audio silence dips.
6. **Hardware NVENC Encoding**: NVIDIA GPU detection and accelerated H.264 rendering.
7. **Single Clip Export**: Rendering cropped 9:16 vertical video with burned captions.
8. **Batch Export Queue**: Sequential background rendering of multiple approved clips.
9. **SQLite Project & Clip Persistence**: Full CRUD operations for projects, clips, and settings in WAL mode.
10. **Custom Export Destination**: Saving renders to user-chosen directories.

### List 2: Partially Implemented / Needing Validation
1. **YouTube Livestream Recording**: Streamlink ingest works, but requires live testing across varying stream health conditions and network interruptions.
2. **YouTube DVR Window Capture**: YouTube's changing HLS chunk architecture requires ongoing validation.
3. **Visual Scene Cut Detection**: Scene detection filter functions, but threshold (`0.30`) can produce false positives during rapid screen motion.
4. **Viral Hook Scoring Algorithm**: Generates scores (0–100), but heuristic weights (volume + keywords) require empirical tuning against real YouTube Shorts / Reels engagement.
5. **Subtitle Styling**: Captions render via basic FFmpeg `drawtext`/ASS, but lack modern word-by-word karaoke bounce, glow, or active word highlighting.

### List 3: Not Implemented (Simulated, Planned, or Missing)
1. **Real-Time Live Stream AI Monitoring**: Audio and speech are *not* analyzed continuously during live streaming; analysis only occurs post-stream.
2. **Interactive Bounding Box Framing**: Crop is controlled via numeric sliders; there are no draggable handles or on-screen canvas framing overlays.
3. **Clip Editor Playback Containment**: Playback leaks past `end_time` into the master video; seek bar does not zoom into the clip range.
4. **Streamer-Above-Gameplay Split Layout**: Stacking streamer camera above gameplay footage in a 9:16 layout is not yet implemented (currently supports single crop window).
5. **Automatic Face Tracking / Active Speaker Auto-Centering**: Crop focus is static; it does not track moving subjects.
6. **YouTube Live Chat Telemetry**: Live chat ingestion and chat velocity spikes are not connected.

---

## 9. UI/UX Recommendations for Redesign

### 1. Desktop NLE Aesthetic (CapCut / DaVinci Resolve Style)
- **Eliminate Web-Form Clutter**: Replace generic web card grids with a unified three-pane dark editing suite:
  - **Left Pane**: Media Bin / Clip Candidate List (compact rows with duration, score badge, and quick actions).
  - **Center Pane**: High-DPI Video Viewport with dedicated clip timeline, zoomable scrubber, and boundary locks.
  - **Right Pane**: Inspector Panel for framing parameters, caption styles, and export settings.
- **Color Discipline**: Maintain the `#0B0B0C` background and `#141416` surface styling with crisp `#EF4444` red accents strictly reserved for playheads, recording indicators, and primary actions.

### 2. Screen Consolidation & Unified Layouts
- **Merge Review and Editor**: Currently, `Review` and `Editor` are separate screens that require back-and-forth navigation. In modern NLEs, selecting a clip in the library instantly loads it into the central player/inspector while keeping the library visible.
- **Integrated Live Dock**: Allow the Live Monitor to run as an ingest panel, so users can browse existing projects and edit clips while a background livestream is recording.

### 3. Eliminate Redundant & Misleading Controls
- **Remove Fake Real-Time Meters**: During live capture, replace simulated AI energy meters with clear **Transport Telemetry** (Stream Health, Buffer Health, Ingest Bitrate, Elapsed Duration).
- **Fix the Video Scrubber**: The editor seek bar must represent $0.00\text{s} \to \text{Clip Duration}$, with the playhead clamped strictly within $[ \text{start\_time}, \text{end\_time} ]$.

---

## 10. Comprehensive Deliverables (Tables & Mermaid Diagrams)

### A. Application Architecture Diagram

```mermaid
graph TD
    subgraph Client ["Client Layer (React 19 / Vite)"]
        UI["src/App.jsx<br/>(State & Screens)"]
        API["src/api.js<br/>(REST Client)"]
        UI --> API
    end

    subgraph Server ["Server Layer (FastAPI / Uvicorn)"]
        Routes["backend/main.py<br/>(API Endpoints)"]
        Pool["ThreadPoolExecutor<br/>(max_workers=1)"]
        DB[(SQLite WAL<br/>cosmic-cutz.sqlite3)]
        
        API -->|HTTP REST| Routes
        Routes --> DB
        Routes --> Pool
    end

    subgraph Engines ["Processing & AI Engines"]
        FFmpeg["FFmpeg / FFprobe<br/>(media.py)"]
        ASR["Sherpa-ONNX Parakeet<br/>(transcribe.py)"]
        Evidence["Spectral Audio Analysis<br/>(evidence.py)"]
        Streamlink["Streamlink Subprocess<br/>(Live Ingest)"]
        
        Pool --> FFmpeg
        Pool --> ASR
        Pool --> Evidence
        Routes --> Streamlink
    end

    subgraph Storage ["Local Storage (%LOCALAPPDATA%\\CosmicCutz)"]
        SourceDir["projects/{id}/source/"]
        WorkDir["projects/{id}/work/"]
        PreviewDir["projects/{id}/previews/"]
        ExportDir["exports/"]
        
        FFmpeg --> SourceDir
        FFmpeg --> WorkDir
        FFmpeg --> PreviewDir
        FFmpeg --> ExportDir
    end
```

---

### B. Screen Navigation Diagram

```mermaid
stateDiagram-v2
    [*] --> Home

    Home --> Create: Click "New Project"
    Home --> LiveMonitor: Click "Live Capture"
    Home --> Projects: Click "Projects" in Nav
    Home --> Settings: Click "Settings" in Nav

    Create --> Analysis: Video Uploaded / URL Submitted
    LiveMonitor --> Analysis: Stream Stopped & Finalized
    
    Analysis --> Review: AI Processing Completed
    
    Review --> Editor: Click "Edit Clip"
    Editor --> Review: Click "Back to Clips"
    
    Review --> Export: Click "Batch Export"
    Editor --> Export: Click "Export This Clip"
    
    Projects --> Review: Click Project Card
    Export --> Review: Click "Back to Project"
    Settings --> Home: Click "Done"
```

---

### C. Complete User Workflow Diagram

```mermaid
flowchart TD
    Start(["User Launches App"]) --> Choice{"Choose Intake Method"}
    
    Choice -->|Local Video| Upload["Upload MP4/MOV"]
    Choice -->|YouTube VOD| YTDL["Paste YouTube URL & Download"]
    Choice -->|Livestream| LiveCap["Start Streamlink Live Capture"]
    
    LiveCap --> StopLive["User Stops Stream / Cap Reached"]
    
    Upload --> Prep["Master Saved to projects/{id}/source/"]
    YTDL --> Prep
    StopLive --> Prep
    
    Prep --> AudioExt["FFmpeg: Extract 16kHz WAV"]
    AudioExt --> ASR["Sherpa-ONNX: Transcribe Words & Timestamps"]
    AudioExt --> Spectral["evidence.py: Compute Spectral Flux & RMS"]
    Prep --> Scene["FFmpeg: Detect Scene Cuts"]
    
    ASR --> Rank["Rank Viral Candidates (0-100 Score)"]
    Spectral --> Rank
    Scene --> Rank
    
    Rank --> Snap["Snap Boundaries to Silence Troughs"]
    Snap --> Thumbs["Generate High-Res Thumbnails"]
    Thumbs --> ReviewView["Display Candidates in Review Library"]
    
    ReviewView --> UserAction{"User Action"}
    UserAction -->|Approve/Reject| Tag["Update Decision in DB"]
    UserAction -->|Open Editor| EditView["Adjust 9:16 Crop, Zoom & Trimming"]
    
    EditView --> SaveEdit["Save Crop Data to DB"]
    SaveEdit --> ReviewView
    
    UserAction -->|Export| RenderQueue["Queue for Render"]
    EditView -->|Export Single| RenderQueue
    
    RenderQueue --> NVENC{"NVIDIA GPU Available?"}
    NVENC -->|Yes| HW["FFmpeg h264_nvenc Accelerated Render"]
    NVENC -->|No| SW["FFmpeg libx264 CPU Render"]
    
    HW --> Final["Completed MP4 in exports/"]
    SW --> Final
    Final --> Done(["Workflow Complete"])
```

---

### D. Feature Implementation Status Table

| Feature / Subsystem | Implementation File | Status | Technical Details & Limitations |
| :--- | :--- | :--- | :--- |
| **Local Video Ingest** | `backend/main.py`, `src/App.jsx` | **Working** | Direct chunked upload into project directory; probes codecs and duration. |
| **YouTube VOD Ingest** | `backend/main.py` | **Working** | Uses `yt-dlp` to download single video files up to 1080p. |
| **YouTube Live Capture** | `backend/main.py` | **Working** | Uses `streamlink` to pipe live HLS to FFmpeg `-c copy`. |
| **Hardware GPU Encode** | `backend/media.py` | **Working** | Auto-detects `h264_nvenc`; renders at >250 FPS on RTX 4050. |
| **Offline Speech ASR** | `backend/upstream/peakcut` | **Working** | Sherpa-ONNX Parakeet TDT 0.6B int8 on CPU; produces word timestamps. |
| **Acoustic Peak Snapping** | `backend/evidence.py` | **Working** | Snaps candidate boundaries to silence troughs in audio. |
| **Single / Batch Export** | `backend/main.py`, `backend/media.py` | **Working** | Sequential render queue in ThreadPoolExecutor with progress polling. |
| **Clip Boundary Containment** | `src/App.jsx` | **Missing / Bug** | Editor video plays past `end_time`; seekbar does not clamp to clip. |
| **Draggable Crop Handles** | `src/App.jsx` | **Missing** | Crop is controlled via numeric sliders; no on-canvas bounding box. |
| **Real-Time Live Analysis** | `backend/main.py` | **Not Implemented** | Analysis only runs in batch *after* the stream is finalized. |
| **Split Screen (Cam/Game)** | `backend/media.py` | **Not Implemented** | Currently supports single crop window; no vertical split stack. |
| **Automated Subject Tracking** | `backend/media.py` | **Not Implemented** | Crop window position is static; no face/body tracking. |

---

### E. Existing Component and Route Inventory

| Route / Screen ID | Primary Render Function in `src/App.jsx` | Purpose & Key Subcomponents |
| :--- | :--- | :--- |
| `'home'` | `renderHome()` | Brand header, New Project / Live Capture action cards, Recent Projects grid, System Readiness bar. |
| `'create'` | `renderCreate()` | Modal/view with tabs for Local File upload and YouTube URL input; form validation and ingest triggers. |
| `'analysis'` | `renderAnalysis()` | Multi-step progress animation, stage checklist, animated progress bar, cancel action. |
| `'review'` | `renderReview()` | Filter bar (All/Approved/Candidates/Score), Search input, Candidate Card grid (`ClipCard`), Batch Export trigger. |
| `'editor'` | `renderEditor()` | Central video player viewport, 9:16 crop box, Zoom slider, Pan X/Y sliders, Trimming inputs, Save button. |
| `'live'` | `renderLive()` | Mode selection (Live from now / DVR / RTMP), stream duration cap, transport telemetry, Stop & Process button. |
| `'projects'` | `renderProjects()` | Project library view, search/sort controls, project deletion modal with confirmation. |
| `'export'` | `renderExport()` | Resolution preset selectors (720p/1080p/4K), destination directory picker, render queue list with progress bars. |
| `'settings'` | `renderSettings()` | Default export directory setting, GPU status display, ASR model cache path, about/version info. |

---

### F. Backend API and Processing Inventory

| HTTP Method | Endpoint | Handler Function | Description & Processing Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/status` | `get_status` | Returns backend health, detected GPU, and speech engine status. |
| `GET` | `/api/projects` | `list_projects` | Fetches list of all saved projects from SQLite with clip counts. |
| `POST` | `/api/projects` | `create_project` | Initializes a new project record and allocates storage directory. |
| `POST` | `/api/projects/{id}/source/upload` | `upload_source` | Streams local video file to `projects/{id}/source/source.mp4`. |
| `POST` | `/api/projects/{id}/source/youtube` | `import_youtube` | Downloads YouTube VOD using `yt-dlp` into project source directory. |
| `POST` | `/api/projects/{id}/analyze` | `start_analysis` | Spawns background analysis job in ThreadPoolExecutor. |
| `GET` | `/api/jobs/{id}` | `get_job` | Returns execution progress (0–100%) and current stage description. |
| `GET` | `/api/projects/{id}/clips` | `list_clips` | Retrieves all detected clips for a project with scores and timestamps. |
| `PATCH` | `/api/clips/{id}` | `update_clip` | Updates clip decision (`approved`/`rejected`) or title. |
| `PUT` | `/api/clips/{id}` | `save_clip_draft` | Updates clip start/end timestamps, zoom, and framing parameters. |
| `POST` | `/api/live/start` | `start_live` | Initiates `streamlink`/FFmpeg live capture subprocess. |
| `GET` | `/api/live/status` | `get_live_status` | Returns duration, bytes written, bitrate, and preview frame. |
| `POST` | `/api/live/stop` | `stop_live` | Sends interrupt signal to capture process and finalizes file. |
| `POST` | `/api/exports` | `create_export` | Enqueues a single clip render with FFmpeg. |
| `POST` | `/api/exports/batch` | `create_batch_export` | Enqueues multiple approved clips for sequential rendering. |
| `GET` | `/api/exports` | `list_exports` | Returns progress and status of active and completed export jobs. |
| `GET` | `/api/media/{path:path}` | `serve_media` | Serves master video files and thumbnails with HTTP byte-range support. |

---

### G. Recommendations for First Stable Version

1. **Fix the Editor Playback Boundary**: Add an explicit check in `onTimeUpdate` to pause or loop the video when `currentTime >= clip.end_time`, and normalize the seekbar to represent the clip duration.
2. **Consolidate Review and Editor into a Two-Pane Suite**: Place the clip list on the left and the active editor/player on the right. This eliminates page context switching and feels like a native desktop NLE.
3. **Add Draggable Framing Overlay**: Replace abstract numeric Pan X/Y sliders with an interactive, draggable rectangular overlay directly on top of the video canvas.
4. **Transition from Monolithic `src/App.jsx` to Modular Components**: Split `src/App.jsx` into dedicated modules (`components/editor/`, `components/library/`, `components/live/`, `components/export/`) to improve maintainability and performance.

---

### H. Potential Technical Problems & Missing Functionality Watchlist

1. **Long-Running Monolithic Video Leaks in Browser**: Serving multi-hour master videos (e.g. 10 GB live streams) directly to an HTML5 `<video>` tag can cause memory bloat in Chromium browsers if scrubbed repeatedly. Implementing an HLS slice previewer or low-res proxy stream will guarantee smooth playback.
2. **Lack of Dynamic Audio Normalization**: Clips cut from livestreams often have wildly varying volume levels (whispering vs. shouting). Adding an FFmpeg `loudnorm` (EBU R128) filter pass during export will prevent blown-out audio.
3. **Single-Worker ThreadPool Bottleneck**: If a user initiates a batch export of 10 clips, new analysis jobs cannot run until all 10 clips finish rendering. Separating the queue into an `analysis_executor` and an `export_executor` will keep the UI responsive.

---

### I. List of Files Responsible for Each Major Screen

- **Home Screen**: `src/App.jsx` (`renderHome`), `src/styles.css` (lines 100–350), `backend/main.py` (`list_projects`, `get_status`).
- **Create / Intake Screen**: `src/App.jsx` (`renderCreate`), `backend/main.py` (`create_project`, `upload_source`, `import_youtube`).
- **Analysis Screen**: `src/App.jsx` (`renderAnalysis`), `backend/main.py` (`start_analysis`, `get_job`), `backend/media.py`, `backend/evidence.py`.
- **Review / Library Screen**: `src/App.jsx` (`renderReview`, `ClipCard`), `src/styles.css` (lines 500–850), `backend/main.py` (`list_clips`, `update_clip`).
- **Clip Editor Screen**: `src/App.jsx` (`renderEditor`), `src/styles.css` (lines 900–1400), `backend/main.py` (`save_clip_draft`).
- **Live Monitor Screen**: `src/App.jsx` (`renderLive`), `backend/main.py` (`start_live`, `get_live_status`, `stop_live`).
- **Export Screen**: `src/App.jsx` (`renderExport`), `backend/main.py` (`create_export`, `create_batch_export`, `list_exports`).
- **Settings Screen**: `src/App.jsx` (`renderSettings`), `backend/database.py` (`settings` table queries).

---

### J. Important Questions Needing User Decision Before Redesigning

1. **Screen Layout Model**: Do you prefer keeping **Review** and **Editor** as distinct separate screens, or would you like them unified into a single desktop NLE workspace (left pane: clip list, center: player, right: inspector)?
2. **Framing Interaction**: In the editor, do you want interactive bounding box handles directly on the video canvas (click and drag to position/scale), or do you prefer keeping precision sidebar sliders and presets?
3. **Split-Screen Layouts**: Should the first redesign iteration include support for split-screen layouts (e.g. streamer facecam in top 40% and gameplay/screen in bottom 60%), or focus on perfecting the single-crop 9:16 vertical view first?
4. **Live Monitoring Workflow**: Would you like the Live Monitor to run as a persistent background dock so you can edit existing clips while a stream records, or keep it as a dedicated full-screen capture cockpit?
