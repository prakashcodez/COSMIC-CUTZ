# Cosmic Cutz current-state audit

Audit date: 2026-11-18
Workspace: `C:\CODING FILES\cliptesrt`
Checkpoint: branch `checkpoint/pre-implementation`, commit `3da050b1d1f54d93f743daf326db18495537da7f`

## What is in the workspace

The workspace contains a Vite + React single-page prototype. It has no backend, database, media worker, API service, project persistence layer, or real media pipeline. `package.json` identifies it as `cosmic-cutz-prototype`; dependencies are React 19, Vite 6, Phosphor icons, and locally bundled Inter/Sora fonts.

The main app is concentrated in `src/App.jsx` (about 800 lines) with its styles in `src/styles.css`. The app has views for Create, Analysis, Review, Clip Editor, Live Monitor, Projects, Batch Export, and Settings. Primary navigation is Create, Live Monitor, Projects, and Settings. `public/assets/creator-preview.png` supplies a repeated example talking-head image.

There is no `README.md`, `docs/` directory before this audit, Python project, `.env.example`, or real application backend. `worker/index.js`, `.openai/hosting.json`, and `scripts/prepare-sites-build.mjs` support static Sites packaging; they are not a media API. The existing `tests/sites-worker.test.mjs` covers static asset routing, SPA fallback, refusal to turn missing API/write requests into the app shell, and required packaging files.

## Mock and simulated behavior

| Area | Current prototype behavior | What is needed for a real feature |
|---|---|---|
| Candidate review | `seedCandidates` defines 30 canned clips with sample titles, transcript, category, start times, durations, and scores. `candidates` derives display entries from this array. | Candidates produced from a real source and evidence, persisted with source timecodes. |
| Projects | Three `exampleProjects` seed project rows; metadata and candidate/export counts are fabricated. | Project records stored on disk or in a database and restored after restart. |
| Source thumbnail | The same bundled preview image is reused and cropped to look like different moments. | Frames or proxies generated from the imported source. |
| Local file selection | Browser file input and object URL allow a temporary preview in the page. Metadata and bytes are not sent to a processing service or persisted. | Safe local-agent import, probing, source reference, and lifecycle handling. |
| URL input | UI explicitly says no URL connector is configured and does not fetch the source. | A supported and permitted source adapter with validation and honest failure states. |
| Analysis | A timer increments progress and transitions to example candidates. It does not inspect media or run AI. | Cancellable/checkpointed worker job whose status and results come from the backend. |
| Editing | Trim, framing, selection, and history-like controls update browser state. They do not create a renderable edit decision list or alter media. | Per-clip non-destructive edits persisted against exact source intervals, followed by render validation. |
| Export | A timer advances queued items and marks them completed; no output files are rendered. | FFmpeg job queue, actual output path, probe/decode validation, failure and retry reporting. |
| Live Monitor | “Connect” toggles a demo state; candidate events, preview, queue, and buffer readings are sample values. No stream is captured. | Authorized RTMP/OBS input, bounded rolling segments, independent capture/analysis, protected candidates. |
| Cleanup | A confirmation changes a UI flag/toast. No file is deleted. | Backend inventory and safe cleanup rules that preserve sources, project data, and exports. |
| Settings/device | Toggles and folder values are page state; device/GPU/storage status is unavailable. | Persisted preferences, OS folder selection, measured hardware/runtime/storage details. |

Production-facing demo data is in `src/App.jsx`, not separated into test-only fixtures. The prototype labels several demo states visibly, which should be retained until each corresponding backend capability is real. No mock rows or preview images have been removed in this audit.

## Build and test evidence

- `npm run build` succeeded with Vite 6.4.2 and generated the client, worker bundle, and Sites hosting manifest.
- `npm run test:sites` succeeded: 4 passed, 0 failed. These are packaging/worker tests only; they do not validate source import, analysis, editing, live ingest, exports, or cleanup.
- The browser-based visual QA recorded in `design-qa.md` remains blocked: its browser bridge was unavailable and no implementation screenshots were captured. That file’s note that automated tests had not been run is stale; the four Sites tests above have since passed.
- There is no end-to-end media test evidence because there is no media backend yet.

## Existing product and workspace guardrails

`AGENTS.md` preserves the supplied red/black palette, treats the three source screens as separate workflows, and explicitly says that media processing, source availability, device status, and output folders are simulated until a real backend exists. It also says to keep the Sites packaging files intact. The latest project-context handoff adds the current product requirements: clean continuous clips, independent edits, local-first processing, hardware-aware sequential work, no mandatory Docker or paid API, and no primary repository selected yet.

## Audit boundary

This checkpoint and report describe the workspace and existing test evidence. They do not select or integrate a third-party codebase, remove prototype fixtures, or claim that Cosmic Cutz can process media. Repository comparison and architecture recommendation are recorded separately before implementation decisions.
