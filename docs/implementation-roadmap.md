# Cosmic Cutz implementation roadmap

This roadmap follows the product handoff and the current repository audit. It is a sequence of reviewable, testable stages. The current stage is **source and architecture review**; no backend implementation has started.

## Stage 0 — Audit and checkpoint (complete)

- Inspect the current React/Vite app and record mock data/simulated paths.
- Create a Git checkpoint before implementation: `3da050b1d1f54d93f743daf326db18495537da7f` on `checkpoint/pre-implementation`.
- Pin and compare all 33 candidate repositories.
- Validate the PeakCut source/test suite in an isolated folder; finish the local-media smoke before recommending reuse.
- Keep all prototype data unchanged until the user approves the selected approach.

## Stage 1 — Local service connection

- Preserve the existing React/Vite UI and add a central API client.
- Adapt selected FastAPI service code into a local engine that binds only to `127.0.0.1`.
- Add health/readiness/diagnostics for actual FFmpeg/FFprobe, data-folder, and optional GPU/ASR availability.
- Define validated schemas and real persistent states for projects/jobs/candidates/exports.
- Add a local run/start/stop workflow and setup documentation without Docker.

Acceptance: the UI reports backend connected/disconnected from an actual API response, and diagnostics reflect the installed local tools.

## Stage 2 — One local-file VOD vertical slice

- Import one permitted local video; probe duration, stream codecs, resolution, and frame rate.
- Create a project/job and generate a real preview frame.
- Extract audio in bounded stages and run the selected local ASR path.
- Return candidate intervals as continuous source time ranges with transcript/audio/scene evidence and a human-readable reason.
- Persist, reopen, and resume job state across service restart.

Acceptance: one test video goes from import through real candidate review; no generated placeholder candidates or success toasts stand in for work.

## Stage 3 — Individual edits and clean export

- Persist independent trim, split/restore, crop/framing, aspect ratio, zoom/position, and source FPS decisions per clip.
- Create a clean renderer with no captions, title, watermark, B-roll, music, or effects by default.
- Probe and decode each output; verify dimensions, FPS, duration, audio presence/sync, and output path.

Acceptance: modify/render one candidate, reopen the project, and confirm another candidate is unchanged. Test 720p/1080p first; add 1440p/4K only after resource and output validation.

## Stage 4 — Queue, recovery, and temporary-data safety

- Sequential batch export with real status, cancel/retry and recoverable job records.
- Show measured temporary storage and a configurable cap.
- Preview exact cleanup targets and keep originals, project metadata, and final exports safe.

Acceptance: export a batch, restart, check every output and record, then exercise cleanup against generated data only.

## Stage 5 — Authorised live input

- Ingest a direct local OBS/RTMP feed.
- Use short disk-capped segments; pin ranges referenced by candidates or queued exports.
- Keep capture independent from ASR/ranking, with backpressure and a single GPU-heavy task at a time until measured.
- Show actual capture status, buffer size/age, analysis lag, candidate events and errors.

Acceptance: a local test stream continues recording during delayed analysis, stops cleanly, preserves pinned candidate ranges, and expires only safe unselected temporary segments.

## Stage 6 — ASR and visual quality

- Compare local Parakeet/sherpa, faster-whisper and Tamil-capable options using user-approved English/Tamil/mixed samples.
- Validate transcript accuracy, word/phrase boundaries, memory, VRAM, time and model size on the target laptop.
- Add optional VAD and scene-change evidence only if the quality gain justifies cost.
- Keep Creator Memory, captions, translation and effects deferred until the V1 clipping path is dependable.

Acceptance: document the sample set and measured results; do not promote language support beyond what is tested.

## Stage 7 — UX and release verification

- Remove fake production candidates/projects/statuses and replace with real empty/loading/error/backend-disconnected states.
- Keep only working controls, visibly disabled with reasons, or real configuration actions.
- Verify Create, Review, Editor, Live Monitor, Projects, Export and Settings at 100% zoom and target desktop sizes.
- Update README, notices, test results, performance data and limitations.

Acceptance: browser interaction record/screenshots plus actual backend workflows. A passing Vite build alone does not certify media processing.
