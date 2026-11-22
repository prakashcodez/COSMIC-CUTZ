# Cosmic Cutz — Agent Reference Packet

Updated: 2026-11-21  
Workspace: `C:\CODING FILES\cliptesrt`

This folder is a decision and research packet for a future Antigravity (or other coding-agent) session. It does **not** contain vendored third-party code, downloaded binaries, credentials, media, or a request to change the current implementation.

## Read order

1. [`../AGENTS.md`](../AGENTS.md) — durable product, safety, design, and implementation instructions.
2. [`../COSMIC_CUTZ_CONTEXT.md`](../COSMIC_CUTZ_CONTEXT.md) — living current-state record.
3. [`../ANTIGRAVITY_HANDOFF.md`](../ANTIGRAVITY_HANDOFF.md) — full application architecture, provenance, setup, and validation handoff.
4. [`2026-11-21-live-capture-caption-roundtrip-research.md`](2026-11-21-live-capture-caption-roundtrip-research.md) — current recommendation for live ingest, animated captions, and external colour-grade/replacement round trips.
5. The relevant implementation files before editing: `backend/main.py`, `backend/database.py`, `backend/media.py`, `src/App.jsx`, `src/api.js`, and `src/styles.css`.

## Current decision boundary

The app currently has a local FastAPI/FFmpeg backend, SQLite, a direct RTMP/RTMPS monitor path, experimental YouTube modes, local Parakeet ASR, review/edit controls, and FFmpeg export. It is **not** validated as a reliable third-party YouTube live recorder.

This research recommends narrow, replaceable integrations instead of merging a complete third-party clipping product:

- For streams the creator owns or is authorized to ingest: evaluate MediaMTX as a separate local recording service.
- Keep YouTube recent-DVR capture experimental; it remains provider-controlled and is not guaranteed by any GitHub tool.
- For Instagram-style captions: use a canonical per-word caption timeline, with MotionCaption as the strongest Python/FFmpeg rendering candidate and Tscaps' MIT engine/templates only as a possible browser-preview reference.
- For an After Effects or colour-correction round trip: add explicit per-clip derived-asset revisions; never overwrite the immutable project source globally.

Do not copy code, install services, or alter the product solely because a repository appears in the report. Re-check the upstream license, commit/version, security posture, Windows support, and compatibility at the time of implementation.

## Important constraints

- Keep this workspace named `cliptesrt`.
- Do not store YouTube PO tokens in SQLite, settings, logs, project metadata, or this packet.
- Do not claim a provider-specific live path works until it has passed an authorized end-to-end capture, stop/finalize, project-creation, analysis, and export test.
- Preserve original sources and completed exports. Media replacement must be an explicit clip revision with a compatibility check.
- Docker, recurring paid APIs, and full NLE scope are not default assumptions for this Windows-local product.

