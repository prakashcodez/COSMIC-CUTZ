# Stage 2: AI Candidate Discovery & Speech Transcription — Verification Report

**Date:** 2026-11-19  
**Workspace:** `C:\CODING FILES\cliptesrt`  
**Git Branch:** `research/foundation-selection`  
**Hardware Profile:** Windows 11, Intel Core i5 / 16 GB RAM, NVIDIA GeForce RTX 4050 Laptop GPU (6 GB VRAM)  
**Status:** **PASSED ALL STAGE 2 MILESTONES**

---

## 1. Overview of Completed Capabilities

Stage 2 integrates local AI speech recognition, creator audio evidence feature engineering, and grounded rubric scoring into a unified, continuous-timeline candidate discovery pipeline:

1. **Audio Evidence Engineering (`backend/evidence.py`):**
   - Ported and optimized from Chopify (MIT License).
   - 50 ms frame analysis on 16 kHz mono audio.
   - Spectral flux calculation via FFT with raised-cosine (Hanning) window.
   - RMS energy, peak level, zero-crossing rate, and high-band frequency ratio (≥ 4 kHz).
   - Rolling median baseline calculation for adaptive ambient noise rejection.
   - Non-maximum suppression peak detection (`peak_times`) to locate true emotional/reaction beats.
   - Quiet pause trough detection (`trough_near`) for natural sentence boundary alignment.
   - Atomic disk-backed cache (`work/audio_features.npz`) avoiding redundant computation.

2. **Local Speech Recognition (ASR):**
   - `sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8` model (480 MB) running locally on CPU/INT8 with thread pool management.
   - Full word-level timestamp generation (`w`, `s`, `e`) with sentence grouping based on punctuation and breath pauses.
   - Sequential lock (`ASR_LOCK`) preventing VRAM/RAM contention with export encoding.

3. **Grounded Multi-Modal Rubric Scoring (`backend/media.py`):**
   - Synthesizes text hook signals (questions, suspense keywords, lexical diversity) with audio evidence (`peak_rise`, `burst_density`, `spectral_flux`, `event_arc`, `boundary_quiet`) and visual scene change counts.
   - Formulates human-readable creator reasoning (e.g. `"Complete thought; +8.5dB audio surge; high dynamic energy; natural boundary pause"`).
   - **Strict Continuity Invariant:** Every candidate clip represents a single unbroken chronological interval `[start, end]`. No multi-cut stitching or temporal disruption.

4. **Interactive Decisions & 9:16 Vertical Export:**
   - Candidate clips support creator decision states (`suggested`, `accepted`, `rejected`).
   - Integrated with NVENC hardware accelerated 9:16 reframing for TikTok / Reels / Shorts export.

---

## 2. End-to-End Verification on Real Spoken-Word Media

- **Test Video:** `Creator Speech Sample` (`generated-speech.mp4`, 27.87s, 1280×720, 30fps).
- **Import:** Project `e9c2dfec-e151-4745-8a2f-6ef954b10cc1` created via `POST /api/projects/import`.
- **Analysis Execution:** Job `8e3108ca-f8be-4bf6-b90b-68b99a8d5c0f` completed in **8.2 seconds**:
  - 69 words transcribed with millisecond timestamps.
  - Audio timeline computed and cached to `audio_features.npz` (2,739 bytes).
  - Peak times identified at `[4.0s, 13.0s, 22.0s]`.
  - Natural boundary snapping aligned clip start to `0.0s` and end to `27.0s` (quiet pause before stream end).
- **Discovered Candidate Clip:**
  - **Title:** `The first idea is to make a good tool…`
  - **Category:** `Lesson`
  - **Reason:** `Complete thought; +8.5dB audio surge; high dynamic energy; natural boundary pause`
  - **Score:** 58 / 100
  - **Continuous Interval:** `0.0s – 27.0s` (27.0s duration)
  - **Thumbnail:** Extracted from frame preview (`clip-370c4d5a34.jpg`)
- **Decision:** Accepted via `POST /api/projects/{id}/clips/{clip_id}/decision` -> `accepted`.
- **Vertical Export (9:16 NVENC):**
  - Rendered `Creator Speech Sample - The first idea is to make a good tool_.mp4` (1080×1920) in **4.1 seconds** using `h264_nvenc`.
  - Exact duration: `27.000000s` video, `27.000000s` audio (810 video frames, 583 audio frames).
  - FFmpeg decode check (`-f null -`): **0 errors, 0 corrupt packets.**

---

## 3. Files Created and Modified

- **`backend/evidence.py`:** Complete port of Chopify's `AudioTimeline`, `_TimelineBuilder`, `build_audio_timeline`, `load_audio_timeline`, `audio_evidence`, and `audio_features.npz` cache.
- **`backend/media.py`:** Enhanced `find_candidates` to accept `timeline`, refine start/end boundaries with `trough_near`, incorporate multi-modal audio evidence scoring, and provide grounded human-readable reasons.
- **`backend/main.py`:** Wired `evidence.load_audio_timeline` into `_analyse` pipeline, updated project waveform persistence, and passed timeline into candidate ranking.
- **`src/api.js`:** Added `api.createClip` for manual interval creation.
