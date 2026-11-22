# COSMIC CUTZ — LICENCE AND DEPENDENCY AUDIT
**Audit Date:** 19 November 2026  
**Legal Baseline:** Source code provenance, bundled binary review, model weights licensing, and third-party obligations.  
**Objective:** Establish a safe, legally defensible, and unencumbered dependency and licensing foundation for Cosmic Cutz.

---

## 1. Upstream Licence Classification

All audited repositories and components fall into four legal tiers:

### Tier 1: Permissive (Safe for Direct Code Reuse & Adaptation)
Permissive licences (MIT, Apache 2.0, BSD, Unlicense) allow commercial and personal reuse, modification, and integration, provided that original copyright notices and licence texts are retained in third-party notices.

| Repository / Tool | Upstream Licence | Verified Location | Attribution Requirement |
|---|:---:|---|---|
| **AI Video Clipping Studio** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Copyright (c) 2026 Oseme Edeoghon` |
| **Chopify** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Copyright (c) 2026 mehbul` |
| **Cutroom** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Copyright (c) 2026 Batuk` |
| **Hooky Engine** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Copyright (c) 2026 Pranav` |
| **PaunClip** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Copyright (c) 2026 PaunClip contributors` |
| **CutScript** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Copyright (c) 2026 DataAnts AI` |
| **verticlip** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Copyright (c) 2026 Umesh Chaudhary` |
| **OpenSource Clipping** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Copyright (c) 2026 Naufal Rizqullah` |
| **PeakCut** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Copyright (c) 2026 Haziq Ahmed Qasmi` |
| **AutoClip Local** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Copyright (c) 2026 AutoClip Local Contributors` |
| **MediaMTX** | **MIT** | `LICENSE` (root) | Retain copyright notice: `bluenviron/mediamtx` |
| **faster-whisper** | **MIT** | `LICENSE` (root) | Retain copyright notice: `SYSTRAN` |
| **Silero VAD** | **MIT** | `LICENSE` (root) | Retain copyright notice: `Silero Team` |
| **Streamlink** | **BSD-2-Clause** | `LICENSE` (root) | Retain BSD notice |
| **PySceneDetect** | **BSD-3-Clause** | `LICENSE` (root) | Retain BSD notice |
| **yt-dlp** | **Unlicense** | `LICENSE` (root) | Public domain dedication |

---

### Tier 2: Strong Copyleft (AGPL-3.0 / GPL-3.0) — **Strict Boundary Required**
Code licensed under AGPL-3.0 or GPL-3.0 imposes **viral copyleft obligations**: if derivative code or combined works are distributed or provided over a network, the entire source code of the product must be made available under the same licence.

| Repository | Upstream Licence | Legal Consequence for Cosmic Cutz |
|---|:---:|---|
| **HotClip** (`xixihhhh/hotclip`) | **AGPL-3.0-only** | **Do NOT copy source code directly.** Use as an architectural and algorithmic reference only. Any concepts adapted into Python must be independently authored (cleanroom implementation). |
| **Clips Studio / Clips Kitty** | **AGPL-3.0** | Do not copy code. Study features conceptually only. |
| **VideoHighlighter** | **AGPL-3.0** | Do not copy code. |

---

### Tier 3: Unlicensed / Proprietary (Default Copyright — Zero Source Reuse)
Repositories without a clear root `LICENSE` file grant no rights under statutory copyright law. They must be treated strictly as **reference-only**.

| Repository | Status | Reason | Legal Consequence |
|---|:---:|---|---|
| **Local Video Intelligence Engine** | No License | No `LICENSE` file in repo root | Study schemas conceptually; do not copy files. |
| **Clipit** | No License | No `LICENSE` file in repo root | Study 4-second rolling buffer pattern; write own implementation. |
| **clipper-studio** | No License | No `LICENSE` file in repo root | Study `sendcmd` framing pattern; write own implementation. |
| **clipper-highlights** | No License | No `LICENSE` file in repo root | Reference only. |
| **Viral Clipper** | No License | No `LICENSE` file in repo root | Reference only. |
| **ClipFarmer** | No License | No `LICENSE` file in repo root | Rejected. |

---

### Tier 4: Non-Commercial / Restrictive
| Repository | Licence | Restriction | Legal Consequence |
|---|:---:|---|---|
| **SupoClip** | Noncommercial Source License | Prohibits commercial and internal business use without written consent. | **Rejected** for creator/freelance workflow. |

---

## 2. Bundled Binaries & Model Weights Licensing

A critical legal rule: **a model wrapper's licence does not cover the model weights, and a tool's wrapper does not cover the bundled binary.**

### 2.1 FFmpeg & FFprobe Executables
- FFmpeg is licensed under **LGPL 2.1+**, but builds configured with `--enable-gpl`, `--enable-libx264`, or `--enable-libass` are legally governed by the **GPL 2.0+ / GPL 3.0+**.
- **Rule for Cosmic Cutz:** Do **not** bundle FFmpeg directly in Git. Instead:
  1. Invoke the user's system-installed FFmpeg/FFprobe via subprocess calls (`subprocess.Popen([ffmpeg_path, ...])`).
  2. For a packaged release, ship FFmpeg as an external, unlinked sidecar executable with its accompanying GPL/LGPL notice and source offer.

### 2.2 Speech Model Weights
- **Whisper Models (OpenAI / faster-whisper CTranslate2):** MIT License. Model weights are freely downloadable and usable for commercial/personal applications.
- **NVIDIA Parakeet (sherpa-onnx):** CC-BY-4.0. Requires explicit attribution to NVIDIA NeMo.
- **IndicConformer (AI4Bharat):** Model weights hosted on Hugging Face are under MIT/Academic use. Check individual checkpoint cards before commercial deployment.
- **Rule for Cosmic Cutz:** Never bundle multi-gigabyte model weights inside the application repository. Download weights on first user request into a user-configurable cache directory (`~/.cache/cosmic-cutz/models`).

### 2.3 Bundled Fonts & UI Assets
- Fonts bundled in the existing React prototype (`Sora`, `Inter`) are licensed under the **SIL Open Font License 1.1 (OFL)**.
- OFL permits bundling and embedding with applications, provided the font name is not used for modified versions and the OFL notice is preserved in `THIRD_PARTY_NOTICES.md`.

---

## 3. Mandatory Attribution Checklist for Cosmic Cutz

When integrating code from **AI Video Clipping Studio** (Primary Base) and **Chopify** (Subsystem), the following entries must be recorded in `THIRD_PARTY_NOTICES.md`:

```markdown
# Third-Party Notices & Upstream Licences

Cosmic Cutz incorporates code and algorithms from the following open-source projects:

1. AI Video Clipping Studio
   - Upstream: https://github.com/osemeedeoghon/AI-Video-Clipping-Studio
   - Licence: MIT License
   - Copyright (c) 2026 Oseme Edeoghon
   - Retained files: backend/services/media, backend/services/highlights, backend/api

2. Chopify
   - Upstream: https://github.com/mehbul/chopify
   - Licence: MIT License
   - Copyright (c) 2026 mehbul
   - Retained modules: tighten.py, evidence.py, visual.py

3. SIL Open Font License 1.1
   - Fonts: Inter, Sora
   - Copyright (c) The Inter Project Authors, The Sora Project Authors
```
