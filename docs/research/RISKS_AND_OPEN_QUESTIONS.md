# COSMIC CUTZ — RISKS AND OPEN QUESTIONS
**Document Type:** Risk Register, Open Questions & Mitigation Strategies  
**Audit Baseline:** 19 November 2026

---

## 1. Technical Risk Register

| Risk ID | Category | Description | Likelihood | Impact | Mitigation Strategy |
|:---:|---|---|:---:|:---:|---|
| **TR-01** | **Hardware / Memory** | Long VODs (>2 hours) causing out-of-memory errors on 16 GB RAM or CUDA OOM on RTX 4050 6GB. | Medium | High | **Sequential execution & chunking:** Process audio in 15-minute chunks; run faster-whisper in int8 precision (~1.8 GB VRAM); unload model before rendering; stream video via FFmpeg pipes. |
| **TR-02** | **OS / Windows 32** | Windows file-locking `[WinError 32]` during atomic file replace or temporary chunk deletion while FFmpeg/Python holds a handle. | High | Medium | Explicitly close all subprocess pipes (`proc.stdout.close()`); use defensive retry loops with 50ms exponential backoff (up to 3 retries) on `os.replace()` and `os.unlink()`. |
| **TR-03** | **Media / Audio Desync** | Conservative pause reduction (`tighten.py`) causing progressive drift between audio and video tracks on variable frame rate (VFR) sources. | Medium | High | Probe for VFR via FFprobe (`has_vfr`); normalize source timestamps with FFmpeg `-vsync cfr` before cutting; apply exact keep-range remapping to both video and audio filtergraphs simultaneously. |
| **TR-04** | **AI / Speech Quality** | Hallucinations or word timing inaccuracies on heavily accented or mixed Tamil-English (Tanglish) creator speech. | High | Medium | Provide human-editable transcript interface; never make cuts based solely on unverified speech tokens; combine speech signals with audio spectral flux (loudness/laughs) and visual scene cuts. |
| **TR-05** | **Storage / Live Ingest** | Unbounded disk consumption during live stream monitoring leading to disk-full failure on limited SSD storage (~100 GB). | Medium | High | Enforce a strict disk-capped rolling buffer (default 5 GB / 60 minutes) in Stage 4; auto-expire unselected chunks; pin only candidate-selected segments. |
| **TR-06** | **Security / Injection** | Command injection via maliciously crafted filenames or URLs passed into FFmpeg subprocesses. | Low | Critical | **Zero shell usage:** Prohibit `shell=True`; always pass arguments as structured Python string lists; sanitize and validate filenames against strict regex `^[a-zA-Z0-9_\-\. ]+$`. |

---

## 2. Legal & Licence Risk Register

| Risk ID | Category | Description | Severity | Mitigation Strategy |
|:---:|---|---|:---:|---|
| **LR-01** | **Copyleft Contamination** | Inadvertent inclusion of AGPL-3.0 code (from HotClip or Clips Studio) forcing Cosmic Cutz to adopt AGPL copyleft terms. | **High** | **Strict Cleanroom Policy:** No source code from AGPL repositories is copied. Only general algorithmic concepts (e.g. reverse text matching, QA verification) are independently authored in Python. |
| **LR-02** | **FFmpeg Redistribution** | Bundling GPL-configured FFmpeg binaries with proprietary distributions without providing complete build source scripts. | **Medium** | Invoke user's system-installed FFmpeg; if bundled in future desktop packages, include source offer and retain unlinked sidecar separation. |
| **LR-03** | **Model Weights Usage** | Third-party model weights carrying non-commercial or academic-only licenses (e.g. some IndicConformer or Pyannote checkpoints). | **Medium** | Use only officially permissive weights (Whisper MIT, Silero VAD MIT); document weight license cards in documentation before adding new models. |

---

## 3. Key Open Questions to Resolve During Staged Implementation

### Q1: faster-whisper vs. IndicConformer for Tamil/Tanglish Speech
- **Question:** Does `faster-whisper-medium` provide acceptable recognition on creator-specific mixed Tamil-English dialogue, or is a dedicated Indian-language model (`IndicConformer`) required?
- **Action:** Test actual user audio samples during Stage 2 before finalizing the default model. Keep ASR behind a swappable interface (`ASRProvider`).

### Q2: 4K NVENC Export Speed & Thermal Throttling on Laptop
- **Question:** What is the sustained encoding speed when exporting 4K H.264/HEVC on the RTX 4050 Laptop GPU under thermal load?
- **Action:** Run a dedicated benchmark script (`scripts/benchmark_nvenc.py`) exporting a 1-minute 4K clip at CRF 18; measure fps, VRAM usage, and GPU temperature.

### Q3: Native OS File Picker vs. Browser Drag-and-Drop
- **Question:** How should the React web client trigger local file selection on Windows without exposing arbitrary filesystem access?
- **Action:** Implement a local `/api/system/file-picker` endpoint using Python's native `tkinter.filedialog` (or PySide file dialog) that runs on the host machine and returns the absolute local path to the web client safely.

### Q4: Subtitle Studio ASS Rendering (Browser vs. FFmpeg)
- **Question:** Should future caption animations be rendered via WebAssembly JASSUB on a browser canvas, or pre-rendered into video via FFmpeg libass?
- **Action:** Defer to Stage 6. For V1 clean exports, all subtitle rendering is disabled by default.
