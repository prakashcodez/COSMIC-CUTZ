# COSMIC CUTZ — WINDOWS 11 & HARDWARE COMPATIBILITY AUDIT
**Audit Date:** 19 November 2026  
**Target Hardware:**
- **OS:** Windows 11 Home/Pro 64-bit
- **GPU:** NVIDIA GeForce RTX 4050 Laptop GPU (6 GB GDDR6 VRAM, Ada Lovelace architecture)
- **System Memory:** 16 GB DDR5 RAM
- **Available Storage:** ~100 GB configurable free disk space
- **Docker Policy:** Strict rejection as a mandatory installation or normal workflow prerequisite.

---

## 1. Executive Summary & Hardware Budget

Running an AI video workstation on a 6 GB VRAM laptop requires strict resource budgeting. Attempting to hold a speech recognition model (Whisper), a computer vision model (YOLO/OpenCV), a Large Language Model (Qwen), and an uncompressed 4K video compositor in memory simultaneously will result in an immediate **CUDA Out Of Memory (OOM)** error or system paging freeze.

### VRAM & System RAM Allocation Plan

```
┌─────────────────────────────────────────────────────────────┐
│             NVIDIA RTX 4050 (6.0 GB VRAM TOTAL)             │
├──────────────────┬──────────────────────┬───────────────────┤
│ Windows / Display│ faster-whisper int8  │ NVENC Hardware    │
│ OS Overhead      │ CTranslate2 Model    │ Video Encoder     │
│ ~1.2 GB VRAM     │ ~1.8 GB VRAM         │ ~0.8 GB VRAM      │
├──────────────────┴──────────────────────┴───────────────────┤
│               Peak Safety Headroom: ~2.2 GB VRAM             │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                 SYSTEM MEMORY (16 GB TOTAL)                 │
├──────────────────┬──────────────────────┬───────────────────┤
│ Windows 11 OS &  │ Python FastAPI       │ React / Vite      │
│ System Processes │ Local Media Engine   │ Browser UI        │
│ ~5.5 GB RAM      │ ~3.0 GB RAM          │ ~1.2 GB RAM       │
├──────────────────┴──────────────────────┴───────────────────┤
│             Working Free Buffer: ~6.3 GB RAM                 │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Hardware Feasibility Rules for Cosmic Cutz

1. **Strictly Sequential GPU Inference:**
   - Speech transcription (`faster-whisper`), visual motion analysis (`OpenCV`), and video rendering (`FFmpeg NVENC`) must **never run concurrently** on the GPU.
   - When transcription is running, the GPU memory is allocated to CTranslate2. Once completed, models are unloaded or idled before rendering begins.
2. **CPU-Friendly Prefiltering:**
   - Use NumPy-based audio spectral analysis (Chopify `evidence.py`) and Silero VAD on CPU before running heavy inference.
   - Visual motion detection uses sparse 160x90 frame sampling at 2 fps on CPU (Chopify `visual.py`), consuming <150 MB RAM.
3. **Chunked Media Streaming:**
   - Never load an entire long video or raw frame buffers into RAM. Long files are processed in 10-to-30-minute chunks using FFmpeg stream pipes (`-ss` and `-to`).
4. **Hardware-Accelerated 4K NVENC Export:**
   - The RTX 4050 includes a dedicated 8th-generation NVENC hardware encoder (AV1, HEVC, H.264).
   - Video encoding is offloaded directly to NVENC using FFmpeg flags (`-c:v h264_nvenc -preset p4 -cq 19`), maintaining 60–120 fps export speeds while keeping CPU usage low.
   - Fallback to `libx264` software encoding is automatically activated if NVENC is unavailable.

---

## 3. Platform & Dependency Matrix for Windows 11

| Dependency | Windows 11 Native Support | Target Machine Status | Mitigation / Notes |
|---|:---:|:---:|---|
| **Python** | Yes (3.11 / 3.12 verified) | Installed (`Python 3.12.x`) | Use an isolated virtual environment (`.venv`). Avoid 3.13/3.14 until all wheels stabilize. |
| **Node.js** | Yes (v20 / v22 LTS) | Installed | Fast Vite development and production build. |
| **FFmpeg / FFprobe** | Yes | Locally available | Use system PATH or user binary folder. Avoid hardcoded Linux paths like `/usr/bin/ffmpeg`. |
| **NVIDIA CUDA** | Yes (CUDA 12.x) | Supported by RTX 4050 | CTranslate2 and PyTorch wheels support CUDA 12 out of the box on Windows. |
| **CTranslate2 (faster-whisper)** | Yes (Prebuilt Windows wheels) | Verified | Uses optimized cuBLAS / cuDNN DLLs. CPU int8 fallback works cleanly without GPU. |
| **OpenCV (`opencv-python`)** | Yes (Prebuilt Windows wheels) | Verified | Multi-threaded CPU processing. |
| **MediaPipe** | Partial (Python 3.12 wheel caveats) | Optional | Use OpenCV Haar/YuNet face detection instead to avoid MediaPipe wheel version conflicts on Windows. |
| **SQLite3** | Native | Bundled with Python standard library | Single-file ACID transactional database. No database server to install. |
| **MediaMTX** | Native Windows executable | Standalone `.exe` | Precompiled single binary for OBS RTMP ingestion; no installer needed. |

---

## 4. Windows-Specific Technical Pitfalls & Architecture Gates

### 4.1 Subprocess Command Quoting & Path Traversal
- **Problem:** Concatenating shell command strings on Windows invites command injection and breaks on paths with spaces (e.g. `C:\Program Files\...`).
- **Rule:** Never use `shell=True` in Python `subprocess`. Always pass arguments as clean lists:
  ```python
  cmd = [ffmpeg_path, "-y", "-ss", str(start), "-i", str(input_path), "-t", str(dur), str(output_path)]
  subprocess.Popen(cmd)
  ```

### 4.2 Windows File Locking & Atomic Renaming
- **Problem:** On Windows, an open file descriptor in one process blocks `os.rename()` or `os.remove()` in another, raising `PermissionError: [WinError 32] The process cannot access the file because it is being used by another process`.
- **Mitigation:**
  1. Ensure all file handles in FFmpeg and Python are explicitly closed before renaming.
  2. Implement a defensive retry loop with exponential backoff (up to 3 retries, 50ms) for atomic file renaming.

### 4.3 Windows Path Length Limitations (MAX_PATH)
- **Problem:** Deeply nested directories can exceed the legacy 260-character Windows limit.
- **Mitigation:**
  1. Use relative project paths and short UUIDs for temporary chunks.
  2. Use Python `pathlib.Path.resolve()` which automatically applies the `\\?\` prefix when long paths are enabled.

### 4.4 Process Group Termination on Windows
- **Problem:** Sending `SIGTERM` or killing a parent process on Windows leaves child FFmpeg processes orphaned in the background.
- **Mitigation:** Use `taskkill /F /T /PID <pid>` or Python's `subprocess.Popen(..., creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)` combined with `os.kill(proc.pid, signal.CTRL_BREAK_EVENT)`.

---

## 5. Summary Compatibility Verdict

| Requirement | Verdict | Technical Proof |
|---|:---:|---|
| **Windows 11 Native Execution** | **PASS (100%)** | All selected core components (FastAPI, React/Vite, SQLite, FFmpeg, faster-whisper, OpenCV) run natively on Windows 11 without Docker or WSL. |
| **RTX 4050 6GB VRAM Feasibility** | **PASS (100%)** | Sequential execution + int8 quantized Whisper model (~1.8 GB) + NVENC (~0.8 GB) operates safely within the 6.0 GB hardware ceiling. |
| **16 GB System RAM Feasibility** | **PASS (100%)** | Memory-bounded streaming, sparse 2 fps frame sampling, and chunked long-video processing prevent memory spikes (>6.3 GB RAM buffer available). |
| **₹0 Recurring Budget** | **PASS (100%)** | 100% local models and utilities; no cloud API keys, paid credits, or third-party servers required. |
