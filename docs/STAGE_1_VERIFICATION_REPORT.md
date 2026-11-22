# Stage 1: Real Local VOD Vertical Slice — Verification Report

**Date:** 2026-11-19  
**Workspace:** `C:\CODING FILES\cliptesrt`  
**Git Branch:** `research/foundation-selection`  
**Test Environment:** Windows 11, Intel Core i5 / 16 GB RAM, NVIDIA GeForce RTX 4050 Laptop GPU (6 GB VRAM)  
**Status:** **PASSED ALL 7 VERIFICATION CRITERIA**

---

## 1. Backend Verification & Diagnostics

The Cosmic Cutz local backend was launched on loopback interface `127.0.0.1:8765`:

- **Health Endpoint (`GET /api/health`):**
  ```json
  {
    "ok": true,
    "app": "Cosmic Cutz",
    "service": "local",
    "speech_model_ready": true,
    "data_dir": "C:\\Users\\COSMIC\\AppData\\Local\\CosmicCutz"
  }
  ```

- **Diagnostics Endpoint (`GET /api/diagnostics`):**
  - **FFmpeg:** v9.0.1 Essentials (`Gyan.FFmpeg.Essentials`) detected with `libx264`, `libx265`, and `h264_nvenc` support.
  - **FFprobe:** v9.0.1 Essentials detected.
  - **GPU:** `NVIDIA GeForce RTX 4050 Laptop GPU, 6141 MiB` detected. Dedicated video encoder `h264_nvenc` active.
  - **Speech Model:** `sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8` downloaded, verified on disk, and ready.
  - **Storage:** Data directory configured at `C:\Users\COSMIC\AppData\Local\CosmicCutz`.

---

## 2. Test Video Preparation

A synthetic 10.0-second test video was generated using FFmpeg to test precise stream boundaries, timestamps, and audio/video packet alignment:
- **Resolution:** 1280 × 720 (16:9)
- **Framerate:** 30.0 fps
- **Video Codec:** H.264 (`libx264`, High Profile)
- **Audio Codec:** AAC (44.1 kHz mono, 440 Hz test tone)
- **Duration:** 10.00 seconds

---

## 3. VOD Ingest & FFprobe Probing

The test video was ingested via `POST /api/projects/import`:
- **Project ID:** `47559ab9-2f27-4a89-b5e9-828e9b30bf3e`
- **Probed Metadata:**
  - `duration`: `10.0s`
  - `width`: `1280`
  - `height`: `720`
  - `fps`: `30.0`
  - `codec`: `h264`
  - `bytes`: `244,415`
- **Thumbnail:** Automatically extracted at `3.0s` (`min(8.0, duration * 0.3)`), saved as `source.jpg`, and served at `/api/projects/{id}/thumbnail` (19,000 bytes JPEG).
- **Source Protection:** Source video stored safely in project directory without modifying the original.

---

## 4. Continuous Interval & Clean Export Execution

1. **Continuous Candidate Interval Created:**
   - Interval: `start = 2.0s`, `end = 8.0s` (Duration: `6.0s`)
   - Aspect Ratio: `16:9` (Source native)
   - Decision: `suggested`
   - Thumbnail: `clip-f379294b8a.jpg` (18,620 bytes JPEG)

2. **Export Requested via `POST /api/exports`:**
   - Quality: `High Quality`
   - Codec: `H.264` with NVENC hardware acceleration (`h264_nvenc`)
   - Target Resolution: `1080p` (`1920 × 1080`)
   - Render Duration: ~3.2 seconds
   - Output Path: `C:\Users\COSMIC\AppData\Local\CosmicCutz\exports\Synthetic Test 10s - Highlight 1 (2.0s - 8.0s).mp4`
   - Clean export verified: **No forced subtitles, watermarks, background music, or overlays.**

---

## 5. Output Verification & Decoding

The rendered MP4 clip was thoroughly inspected using `ffprobe` and `ffmpeg`:

- **Stream Inspection (`ffprobe`):**
  - **Video Stream:** `h264` (High Profile), `1920x1080`, 30 fps, progressive, 180 frames.
  - **Video Duration:** `6.000000s` (exact match to `8.0 - 2.0`).
  - **Video Encoder:** `Lavc63.1.101 h264_nvenc` (NVIDIA RTX 4050 hardware encoder).
  - **Audio Stream:** `aac`, 44.1 kHz, 260 frames.
  - **Audio Duration:** `6.000000s` (exact audio/video synchronization).
- **Packet Integrity Check (`ffmpeg -v error -i ... -f null -`):**
  - **Result:** Exited with code 0.
  - **Errors / Corrupt Packets:** **Zero.**

---

## 6. Persistence & Reopen Verification

The backend uvicorn service was intentionally terminated (`Stop-Process`), verifying that port `8765` was fully released, and subsequently restarted:

- **State Verification on Reopen:**
  - `GET /api/projects/47559ab9-2f27-4a89-b5e9-828e9b30bf3e` loaded successfully.
  - `project.title`: `Synthetic Test 10s` (Persisted)
  - `clip_count`: `1` (Persisted)
  - `clips[0].start`: `2.0`, `clips[0].end`: `8.0` (Persisted)
  - `clips[0].thumbnail_name`: `clip-f379294b8a.jpg` (Persisted)
  - `exports[0].status`: `completed` (Persisted)
  - `exports[0].path`: `C:\Users\COSMIC\AppData\Local\CosmicCutz\exports\Synthetic Test 10s - Highlight 1 (2.0s - 8.0s).mp4` (Persisted)

---

## 7. Frontend Integration & Proxy Check

The Vite development server was started on `http://127.0.0.1:5173`:
- **Vite HTTP Status:** `200 OK`
- **Reverse Proxy:** `/api` calls routed to `http://127.0.0.1:8765` successfully:
  - `http://127.0.0.1:5173/api/health` -> `{"ok": true, ...}`
  - `http://127.0.0.1:5173/api/projects` -> Returned projects list including `Synthetic Test 10s` with `clip_count: 1` and `export_count: 1`.
- **Production Build:** `npm run build` completed cleanly (4,572 modules transformed, 0 errors).

---

## Summary of Code Improvements Completed

1. **`backend/media.py`:**
   - Fixed `title` scope bug in `find_candidates` where `words_in_clip` previously leaked from the outer while loop.
   - Added robust non-speech fallback in `find_candidates` so videos without speech transcribe into continuous candidate intervals rather than returning an empty list.
   - Protected empty token lists with fallback titles (`Moment 1`, `Moment 2`, etc.).

2. **`backend/main.py`:**
   - Added `CreateClipRequest` schema and `@app.post("/api/projects/{project_id}/clips")` endpoint to allow creating continuous manual intervals directly via API/UI.
   - Fixed `KeyError: 'text'` in `_add_clip` when handling clips without transcript text.

3. **`src/api.js`:**
   - Added `api.createClip(projectId, body)` method to support manual candidate creation in the React client.
