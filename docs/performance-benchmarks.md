# Cosmic Cutz performance benchmarks

Updated: 2026-11-19. No Cosmic Cutz media engine has been implemented yet, so product-level performance numbers are not available. Values are marked **not measured** rather than inferred from other machines or README claims.

## Target environment

- OS detected: Windows 11 Home Single Language, 64-bit, build/version `10.0.26200`.
- Hardware detected: 15.7 GiB physical RAM and NVIDIA GeForce RTX 4050 Laptop GPU with 6,141 MiB VRAM (matches the project handoff).
- Python available: 3.14 and 3.12. PeakCut candidate dependencies installed in an isolated Python 3.12 venv.
- FFmpeg/FFprobe available on the machine. PATH resolves to Gyan FFmpeg Essentials 9.0.1. Its build configuration enables GPL, libx264, libx265, libass, and NVENC; actual NVENC encoding and distribution rights remain untested. Another ffmpeg binary also exists under an installed Python package.

## Current smoke fixture

| Field | Value |
|---|---|
| Input | Locally generated synthetic spoken audio muxed with a static color frame |
| Duration | 27.87 s |
| Video | H.264, 1280×720, 30 fps |
| Audio | AAC mono, 22.05 kHz |
| File size | 329,675 bytes |
| Purpose | Media API/ASR/render plumbing only; not highlight quality or natural-language accuracy |
| Output | H.264/AAC, 1080×1920, 30 fps, 27.146 s after the clean re-render |
| Output integrity | Full FFmpeg decode passed; output file size 598,934 bytes |
| Source preservation | SHA-256 of the original fixture matched the uploaded copy |
| Worker report | 69 transcript words; job record reported 9 seconds after model setup |
| AI selection | No-key loudness fallback; not a semantic highlight-quality result |
| Model | 482,440,461-byte download; 0.62 GiB unpacked Parakeet/sherpa model |
| Resource peaks | Not measured; default ASR provider was CPU |

## Measurements still required

For each ASR or render test, record media duration/resolution/FPS/audio codec, exact source revision and model/provider, wall-clock stage timings, peak process RAM, total system RAM use, GPU/VRAM, temporary disk peak, output duration/dimensions/FPS/audio sync, and FFprobe/decode result. Use at least one representative creator video after obtaining permission; a synthetic fixture cannot validate English/Tamil/code-switched accuracy.

Before 4K is claimed, test a real 4K source and confirm the source itself has 4K detail. Before live resource claims, measure the authorised stream while analysis is intentionally delayed and confirm the bounded buffer remains within its configured disk cap.
