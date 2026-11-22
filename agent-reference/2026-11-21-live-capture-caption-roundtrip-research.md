# Research Recommendation — Live Capture, Animated Captions, and Replacement Media

Research date: 2026-11-21  
Scope: evaluate safe, local-first additions to Cosmic Cutz. This is a recommendation document, not an implementation plan and not a claim that any provider integration is working.

## Executive recommendation

Cosmic Cutz can grow into a strong local clipping product without adopting a whole third-party application. The safest direction is to keep the existing React + FastAPI + SQLite + FFmpeg architecture and add narrowly scoped adapters:

| Desired capability | Recommended direction | Why | Current confidence |
| --- | --- | --- | --- |
| Creator-owned live recording | [MediaMTX](https://github.com/bluenviron/mediamtx) as an optional, separately launched local recorder | MIT licensed, native Windows binary releases, and supports RTMP/SRT/RTSP/HLS/WebRTC ingest plus recording segments | Good architectural fit; not integrated or tested here |
| Capture an earlier part of an active YouTube stream | Keep the existing [ytarchive](https://github.com/Kethsar/ytarchive) recent-DVR adapter experimental | It can request a bounded recent window, but YouTube DVR retention, PO-token validity, account/session behavior, formats, and upstream changes control success | Not reliable enough to promise |
| Capture from a YouTube live edge forward | Keep [yt-dlp](https://github.com/yt-dlp/yt-dlp) as an experimental source adapter | It can sometimes access live HLS without a PO token, but client/formats change and are not universal | Not validated against a real authorized stream |
| Word-timed local transcript upgrade | Optional [WhisperX](https://github.com/m-bain/whisperX) worker behind a feature flag | BSD-2-Clause, aligned word timings and diarization options; useful for caption timing | Needs Windows/RAM/VRAM and speech-quality testing |
| Colourful animated captions rendered into exports | [MotionCaption](https://github.com/kunalkosh2004/MotionCaption-A-Motion-Typography-Engine-for-Python) patterns or a pinned dependency | MIT, Python-oriented, structured caption timeline, ASS/JSON/PNG output and FFmpeg-oriented rendering; fits the current backend | Promising, but new and unvalidated in this app |
| Rich browser caption preview and style editing | Study [Tscaps / video-autocaps](https://github.com/z-imagine/video-autocaps) engine/templates only | The engine/templates are MIT and demonstrate word-timing CSS animation; the Studio application is AGPL-3.0 and must not be copied into this product | Useful reference; do not integrate the AGPL Studio |
| Interchange/reference timeline | [OpenTimelineIO](https://github.com/AcademySoftwareFoundation/OpenTimelineIO) optionally | Apache-2.0 editorial interchange; useful for manifests and relinking, not a UI or renderer | Optional later enhancement |
| After Effects or colour-grade replacement | Cosmic Cutz-owned per-clip asset revision model | Ensures replacement affects only the intended 30-second clip and preserves original source/provenance | Required product data-model work |

Do **not** use SupoClip or OpenShorts as a foundation for this codebase. They are valuable market/research references, but they conflict with important product constraints described below.

## What exists today

The current local product already has the appropriate core shape:

- React/Vite interface in `src/`.
- FastAPI, FFmpeg/FFprobe, SQLite and local project storage in `backend/`.
- One original source path per project and per-clip edit JSON, rather than a full multitrack timeline.
- Local English Parakeet ASR with word timing through `sherpa-onnx`; no paid caption or AI service is required today.
- Direct RTMP/RTMPS monitoring with local buffering.
- Separate YouTube paths: a ytarchive recent-DVR window requiring a one-session PO token, and a yt-dlp capture-from-now HLS path with no token field.
- Per-clip trim, framing, zoom, horizontal/vertical crop focus, pause trims and FFmpeg export.

The current schema has no first-class `asset`, `asset_revision`, caption-track, or caption-style table. This is the main reason external colour-corrected replacements and editable caption effects should be added as new explicit data, not squeezed into the existing project source path.

## Live capture: practical boundaries

### Creator-owned streams: the dependable path

[MediaMTX](https://github.com/bluenviron/mediamtx) is the best candidate to evaluate for a future local direct-ingest route. Its official documentation describes a standalone executable and its configuration supports recorded segments, recording paths/formats, retention, and hooks on segment creation/completion. This allows OBS or another authorized encoder to publish to a local service while Cosmic Cutz discovers finalized files or receives an event.

Why it fits:

- It is MIT licensed and has a Windows-friendly standalone deployment model rather than requiring a product-wide Docker architecture.
- It supports more protocols than the current direct RTMP-only path, including RTMP, SRT, RTSP, HLS and WebRTC.
- Segment completion provides a concrete handoff point: preserve each segment, create/reuse a project, then analyse the selected bounded range.
- It separates transport/recording concerns from Cosmic Cutz' existing analysis, review and export concerns.

Integration constraints:

- It must run as a separate local process with explicit ports, firewall/authentication, disk-retention and crash-recovery behavior.
- It is appropriate for content the user owns or is authorized to ingest; it is not a solution for extracting arbitrary third-party YouTube DVR.
- Cosmic Cutz should use a small adapter/sidecar contract, not copy MediaMTX source or make it a hidden product dependency.
- Validate with an OBS-controlled short stream first: publish, record, stop, observe a finalized file, create a project, analyse it, export one clip, and verify cleanup retains the intended original/export.

Relevant upstream material: [MediaMTX repository](https://github.com/bluenviron/mediamtx), [installation documentation](https://github.com/bluenviron/mediamtx/blob/main/docs/1-kickoff/2-install.md), and [recording configuration](https://github.com/bluenviron/mediamtx/blob/main/internal/conf/path.go).

### YouTube: retain a strict experimental boundary

No GitHub repository can make a prior YouTube live segment available if YouTube has not exposed it through DVR. The provider controls retention, seekability, available formats, login/client restrictions, rate limits, and future compatibility.

Current Cosmic Cutz behavior is therefore correctly split:

- **YouTube recent window:** `ytarchive` asks for a selected bounded DVR window. Its current README documents the helper's PO-token requirement. The token is helper-specific, is not a universal YouTube requirement, and must never be stored. Success is not guaranteed.
- **YouTube from now:** `yt-dlp` begins at the live edge and cannot backfill prior hours. The current implementation tries `mweb` then `web_safari` HLS clients because Safari HLS availability can be session/trust restricted. A failure can still be legitimate if the live HLS formats are absent.

[Streamlink](https://github.com/streamlink/streamlink) is useful as a stream-resolution reference but should not be treated as a guaranteed DVR replacement; provider behavior and YouTube stream changes affect it too. [OBS Studio](https://github.com/obsproject/obs-studio) is a practical external recording/replay-buffer tool for the user's own streams, but it is GPL-2.0 software and should be used as an external program, not embedded or copied into Cosmic Cutz.

For own streams, local simultaneous recording or an OBS replay buffer is the only practical way to make the desired earlier segments reliably available independently of YouTube DVR.

## Animated captions and glowing social styles

The product should treat captions as editable source data, then render them deterministically. The stable model is:

```text
caption track
  → cues
    → words { text, start_ms, end_ms, confidence }
  → visual preset + overrides
  → renderer output (preview and final FFmpeg/ASS/PNG overlay)
```

Each caption style should be a named preset with values such as font, size, max lines, safe margin, foreground/stroke/shadow, glow colour/blur/opacity, background pill, word-highlight colour, entrance/exit animation, and optional per-word emphasis. This permits colourful Instagram-like captions while remaining editable and reproducible.

Recommended division of responsibility:

- **Backend source of truth:** canonical word timing, style preset JSON, and final renderer. The existing FastAPI/FFmpeg worker remains responsible for production export.
- **Preview UI:** an editable React overlay based on the same caption JSON. Preview does not become the only renderer.
- **FFmpeg output:** render ASS subtitles when the installed FFmpeg has `libass`, or generate transparent PNG/sequence overlays when a visual effect exceeds ASS capabilities. Check FFmpeg's actual filter build before claiming `libass` works.
- **Timing provider:** use present Parakeet word timing initially. Consider optional WhisperX alignment only when it measurably improves captions enough to justify its model/runtime cost.

MotionCaption is the closest fit because it is Python-oriented and includes a structured timeline plus effects such as pop, bounce, glow, karaoke and pulse. It still requires a pinned version/commit, license check, font/rendering review, a small benchmark, and visual-export QA before adoption.

Tscaps/video-autocaps is attractive for the future caption designer because its MIT engine and templates demonstrate browser-side word-animation patterns. However, its `apps/studio` code is AGPL-3.0. Reuse only after a precise per-directory license review; do not copy the Studio UI, bundle it, or assume WebCodecs browser export replaces the current backend export.

Supporting sources: [MotionCaption repository](https://github.com/kunalkosh2004/MotionCaption-A-Motion-Typography-Engine-for-Python), [Tscaps/video-autocaps repository](https://github.com/z-imagine/video-autocaps), [WhisperX repository](https://github.com/m-bain/whisperX), [FFmpeg subtitle filter source](https://github.com/FFmpeg/FFmpeg/blob/master/libavfilter/vf_subtitles.c), and [libass](https://github.com/libass/libass).

## Safe external colour-correction / After Effects round trip

The desired workflow is valid: export a selected 30-second clip, colour-correct or enhance it in After Effects, then return that corrected file to Cosmic Cutz. The safe product model is **clip-specific derived asset replacement**, not replacement of the whole original video.

Required semantics:

1. The imported project source remains immutable and is never overwritten.
2. Every rendered clip export records a manifest: `clip_id`, source fingerprint, source in/out timecodes, edit revision, output duration, frame rate, dimensions, audio properties, and file hash.
3. Importing a corrected file creates a `derived_asset`/`clip_asset_revision` linked to exactly one `clip_id` and the original export manifest.
4. Cosmic Cutz validates duration/frame-rate/dimensions/audio against a documented tolerance. A mismatch is shown to the user; it is not silently substituted.
5. The editor/export screen lets the user choose the original rendered clip or the selected replacement revision, keeps provenance visible, and allows restoring the original.
6. A project-wide source replacement is a separate explicit operation and should be disabled unless fingerprints/timebase compatibility prove it is safe.

Suggested future data entities (names are illustrative, not a mandate):

| Entity | Essential fields |
| --- | --- |
| `assets` | id, kind (`source`, `export`, `derived`), filesystem path, content hash, bytes, duration, fps, width, height, audio summary, created time |
| `clip_asset_revisions` | id, clip_id, parent_asset_id, replacement_asset_id, export_manifest JSON, compatibility result, active flag, creator note |
| `caption_tracks` | id, clip_id, timing_source, language, cue/word JSON, active revision |
| `caption_styles` | id, project or clip scope, display name, versioned style JSON |

OpenTimelineIO can later export/review a structured editorial manifest, but it does not make After Effects round-tripping automatic and it should not be introduced simply for this one feature. [Sprocket](https://github.com/SprocketVideo/Sprocket) and [proj](https://github.com/jonesphillip/proj) are useful references for non-destructive project/relink models; they are not compatible drop-in components for the current React + Python app.

## Repositories to avoid as foundations

### SupoClip

The supplied screenshot correctly identifies SupoClip as a clipping/caption research example. Its current public repository documentation describes an AGPL-3.0, multi-service Docker deployment involving Postgres, Redis, workers and AI/provider configuration. That is materially different from Cosmic Cutz' local Windows, no-recurring-cost, no-default-Docker direction. Do not merge its application code or present it as a permissive local dependency.

References: [SupoClip repository](https://github.com/FujiwaraChoki/supoclip), [environment example](https://github.com/FujiwaraChoki/supoclip/blob/main/.env.example), [quick start](https://github.com/FujiwaraChoki/supoclip/blob/main/QUICKSTART.md).

### OpenShorts

OpenShorts is useful product inspiration: face-aware portrait cropping and caption rendering are relevant. Its repository describes a Docker-based stack with Gemini, faster-whisper and MediaPipe dependencies. That conflicts with the current product's low-overhead/local-by-default assumptions and introduces model/API operational choices. Treat it as a feature reference, not a codebase to merge.

Reference: [OpenShorts repository](https://github.com/mutonby/openshorts).

### Full editors and restrictive source-available applications

Avoid importing a full NLE to solve captions or clip replacement. It creates competing project/timeline models, renderer duplication and licensing risk. Also avoid source reuse from AGPL/GPL/code-without-clear-license projects unless the product licensing decision is deliberately made with legal review. A public repository being visible on GitHub is not permission to copy it into Cosmic Cutz.

## Decision checklist before any implementation

- Confirm the exact user workflow: creator-owned OBS/RTMP ingest, YouTube from-now capture, permitted YouTube DVR recovery, captions, or replacement media. These are separate requirements.
- Pin exact upstream versions/commits and record licenses in `THIRD_PARTY_NOTICES.md` before source reuse.
- Design the persisted data and migrations first; do not overload project `source_path` or clip `edit_json` with untracked replacement files.
- Add a feature flag or explicit enablement for an optional model/service.
- Test with controlled, authorized media: happy path, cancelled capture, failed finalize, full disk/storage cap, bad replacement file, source preservation, and export restore.
- Benchmark on the actual Windows 11 / 16 GB RAM / RTX 4050 (6 GB VRAM) machine. Do not infer performance from repository claims.
- Update `COSMIC_CUTZ_CONTEXT.md`, `ANTIGRAVITY_HANDOFF.md`, this packet, the license notices, and validation evidence after a decision or implementation.

## Bottom line

The product is feasible. The cleanest evolution is: an optional local MediaMTX ingest service for streams the user controls; narrowly bounded, explicitly experimental YouTube adapters; a first-class caption timeline rendered through the existing backend; and a non-destructive per-clip derived-asset revision system for external colour work. This gives the requested capabilities without converting Cosmic Cutz into a Docker-heavy or license-entangled clone of another tool.

