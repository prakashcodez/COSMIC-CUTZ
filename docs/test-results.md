# Cosmic Cutz and candidate validation results

Updated: 2026-11-19. The workspace and candidate repositories are not yet integrated. This document separates prototype checks from backend checks and does not treat a successful build or HTTP 200 as proof of a working product.

## Cosmic Cutz workspace

| Command/check | Result | What it proves |
|---|---|---|
| `npm run build` | PASS | Vite creates the current static client, worker bundle, and Sites manifest. It does not process media. |
| `npm run test:sites` | PASS: 4 tests | Static assets, SPA fallback, API/write fallback behavior, and packaging outputs. It does not test the product media flow. |
| Browser screenshot and interaction QA | NOT RUN | `design-qa.md` records that the browser bridge was unavailable; no screenshot comparison or rendered interaction evidence exists. |

## PeakCut pinned candidate

- Source commit: `1bef2b48385568c26a798f2ef20152d2b0f531dd`.
- Isolated clone: `C:\cc-audit\PeakCut`; virtual environment uses Python 3.12. Installed dependency set came from the pinned `requirements.txt`.
- Documented test runner: `python tests/run.py`.
- First run: the application assertions before the Hindi/Urdu Romanization test passed, then the parent test runner raised `UnicodeEncodeError` on Windows CP1252 console output. It subsequently hit the same encoding issue while printing a security-test line. No application assertion was reported as failed.
- Rerun: with `PYTHONUTF8=1`, `python tests/run.py` exited 0. **21 test groups, 527 checks passed.** It emitted deprecation warnings for FastAPI `on_event` and Starlette's `httpx` TestClient integration.
- Test scope, read from `tests/run.py`: permissions, abuse/limits, queue behavior, deletion, uploads, AI service handling, local mode, romanized Hindi/Urdu, captions, account connections, updates, caption timing, static scenes, game/facecam handling, tool setup, storage, security, and robustness. The runner itself says these tests do not validate clip quality.

## Local-media smoke check

Status: **PASS for a small synthetic VOD plumbing smoke test**. A 27.87-second H.264/AAC 1280×720 MP4 with locally generated speech was created under `C:\cc-audit\sample.mp4` and submitted to PeakCut's real `POST /api/upload` endpoint on port 8766. The isolated server created a persistent job and copied the source into its data directory. The initial job failed while the speech model was being downloaded. Retrying the model fetch through the same pinned download code completed; the 482,440,461-byte archive unpacked to a 0.62 GiB model directory.

After the model was available, a fresh job completed with 69 transcript words and one continuous candidate at source seconds 0.00–27.05. The no-key path explicitly marked selection as loudness-only. The renderer produced H.264/AAC at 1080×1920, 30 fps, 27.146 seconds. A second render request set captions off, cleared the hook, and selected center crop; the resulting 598,934-byte file passed a complete FFmpeg decode. The uploaded source SHA-256 matched the generated input (`A5596C99FAD5173C45FC916559A0FA348DD6D04AE0A50AFC68386808F7D5280F`).

The service reported 9 seconds for the completed job after model setup. This is not a meaningful performance benchmark: the input is short and static, ASR used the default CPU provider, no natural-speech accuracy was scored, and no GPU/RAM peak was sampled. The test does not validate the Cosmic Cutz React UI, 4K export, long-video resume, or live capture.

## Known validation gaps

- No output from user-owned footage has been rendered or checked.
- No user-owned footage has been processed.
- No peak processing RAM/VRAM or duration-per-source performance benchmark has been captured; the synthetic job timing is not a performance benchmark.
- No live stream has been captured or tested.
- No React-to-FastAPI integration has been implemented.
- No third-party application source has been copied into the product workspace.
