# Cosmic Cutz validation results

Updated: 2026-11-19. Results below distinguish checks on the current app from historical checks on its selected speech-recognition source.

## Current app

| Check | Result | Evidence |
|---|---|---|
| `npm run setup:backend` | PASS | Reused the existing Python environment and verified its installed dependencies. |
| `npm run dev` | PASS | Started Vite at `http://127.0.0.1:5173/` and the FastAPI engine on `127.0.0.1:8765`; UI and proxied health/diagnostics returned HTTP 200. |
| Duplicate dev launch guard | PASS | A second `npm run dev` now stops with “Port 5173 is already in use”; the original UI/backend remained healthy and no 5174 listener was created. |
| Windows dev shutdown | PASS | Ctrl+C released both the Vite and backend ports after the launchers were changed to terminate their child process trees. |
| `npm run build` | PASS | Vite built the client and preserved the Sites server bundle and manifest. |
| Home screen visual check | PASS: static screenshot | Captured and reviewed the 1600×1000 Home screen in headless Chrome after the redesign; real recent-project media was present. Interaction click-through remains unverified because the Windows UI bridge is unavailable. |
| Settings navigation regression fix | BUILD PASS; UI interaction not verified | Fixed the `undefined` settings state assignment on Settings navigation. The Windows computer-use bridge returned `native pipe is unavailable`, so the click-through could not be repeated in this run. |
| `npm run test:sites` | PASS: 4 tests | Static asset routing, SPA fallback, API/write fallback behavior, and Sites packaging. |
| Python compile | PASS | `backend/.venv/Scripts/python.exe -m compileall -q backend` completed without syntax errors. |
| Local media workflow | PASS: synthetic smoke | Imported a generated 27.87-second H.264/AAC source, ran local English transcription and candidate generation, loaded the waveform, saved a per-clip edit, and rendered a 720p vertical MP4. |
| Pause-cut render and auto-cleanup | PASS: synthetic smoke | A two-second edit interval reduced output duration from about 27.87 to 25.87 seconds. With auto-clean enabled, the analysis WAV was removed; the project source and rendered file remained. |
| Browser view | PARTIAL | Captured and inspected the Create screen at 1600x1000 in headless Chrome. The native CUA browser bridge was unavailable, so browser-based interaction and console QA were not completed. |

The generated smoke source and output were kept under `C:\cc-audit\CosmicCutz-smoke5`, outside the repository. No user-owned media was used. The exported file probed as 720x1280 H.264 with AAC audio at 30 fps. This confirms the tested plumbing, not semantic quality or performance on long videos.

## Known validation gaps

- No user-owned footage has been processed or reviewed.
- The live RTMP/RTMPS capture path has not been tested against a real stream provider.
- 4K exports, long-video behavior, cancellation/retry under failure, and peak RAM/VRAM have not been benchmarked.
- Speech recognition is English-only in this build. The first analysis downloads its local model once.
- The pause-cut render path was exercised with a manually supplied two-second interval. Natural speech pause detection still needs review on real recordings; all suggested intervals should be listened to before export.
- UI visuals were checked from a rendered screenshot; the unavailable CUA bridge prevented browser-driven interaction QA.

## Selected speech source: PeakCut

- Pinned source commit: `1bef2b48385568c26a798f2ef20152d2b0f531dd`.
- Only the PeakCut license and selected local Parakeet model-loading/transcription modules are vendored in this workspace. Cosmic Cutz's API, database, media pipeline, and UI are separate.
- In the isolated upstream checkout on Windows 11/Python 3.12, `PYTHONUTF8=1 python tests/run.py` passed **21 test groups and 527 checks**. This is upstream evidence, not a Cosmic Cutz product test, and it does not validate clip quality.
- The older PeakCut-specific local media smoke is historical source evaluation; it is not counted as current app validation.
