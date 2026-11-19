# Cosmic Cutz licence register

Checked 2026-11-18 against the exact source heads listed in [repo-source-map.md](repo-source-map.md). This register records repository source licences only. It does not grant rights to separately distributed model weights, fonts, bundled FFmpeg binaries, creator footage, sample media, or social-platform access.

## Current Cosmic Cutz workspace

No source from the audited GitHub applications has been copied into this workspace. Existing direct application dependencies were checked from the installed package metadata:

| Dependency | Installed version | Declared licence | Current use |
|---|---:|---|---|
| React | 19.2.0 | MIT | UI runtime |
| React DOM | 19.2.0 | MIT | Browser rendering |
| Vite | 6.4.2 | MIT | Development/build server |
| `@vitejs/plugin-react` | 5.0.4 | MIT | React build transform |
| `@phosphor-icons/react` | 2.1.10 | MIT | Interface icons |
| `@fontsource/inter` | 5.3.0 | SIL Open Font License 1.1 | Bundled Inter font files |
| `@fontsource/sora` | 5.3.0 | SIL Open Font License 1.1 | Bundled Sora font files |

The installed package directories retain their license files. Any distributable installer or archive must retain applicable notices and the font licence texts.

## Third-party repository decisions

| Licence class at pinned head | Repositories | Decision |
|---|---|---|
| MIT | OpenSource Clipping, Chopify, PeakCut, StreamCut, Hooky Engine, SoloClip, Cutawan, OpenShorts, AutoClip, MediaMTX, JASSUB, faster-whisper, Silero VAD, IndicConformerASR, IndicXlit, IndicTrans2, TalkNet-ASD-py312, VideoVisualSearch, rclone | Permissive source licences. No code reused yet. If PeakCut source is adapted after approval, pin the exact commit, preserve its MIT notice, record each adapted file and modification, and update `THIRD_PARTY_NOTICES.md`. Model and asset terms remain separate. |
| BSD-2-Clause | Streamlink, WhisperX | Preserve copyright/conditions/disclaimer if source is reused. No code reused. |
| BSD-3-Clause | PySceneDetect | Preserve copyright/conditions/disclaimer and non-endorsement clause if source is reused. No code reused. |
| Apache-2.0 | Lighthouse | Preserve licence, notices, and any required `NOTICE`; check patent and model terms before reuse. No code reused. |
| Unlicense | yt-dlp, auto-editor | Repository source is public-domain-dedicated under the Unlicense; still respect third-party dependencies, platform rules, and bundled media rights. No code reused. |
| AGPL-3.0 | Clips Studio / Clips Kitty; VideoHighlighter | Do not copy, link, or adapt source in the proposed app without an explicit licensing decision. Ideas can be independently implemented. No code reused. |
| SupoClip Noncommercial Source License | SupoClip | Commercial use, including internal business use, requires written permission under the current repository terms. It does not fit the user's freelance workflow without permission. No code reused. |
| No root licence / unclear | Clipit, Viral Clipper, Local Video Intelligence Engine, Video Clipper | Treat as reference-only. Viral Clipper has an MIT badge in its README, but no root `LICENSE` was found at the pinned head; do not infer a licence grant from the badge. No code reused. |
| Build-dependent | FFmpeg | Upstream FFmpeg supports LGPL/GPL configurations; the exact executable's configure flags and bundled libraries determine obligations. This machine resolves Gyan FFmpeg Essentials 9.0.1 with `--enable-gpl`, libx264/libx265 and libass enabled. Cosmic Cutz does not bundle it. Recheck the binary's exact licence/notices before redistribution. |

## Model, data and binary checks still required

- PeakCut's Parakeet/sherpa model archive, any Faster Whisper or Indic model weights, and Pyannote gated weights each require their own model-card and weight-licence review.
- Windows FFmpeg builds must be checked by exact version/configuration. The user currently has Gyan FFmpeg Essentials installed; no copy is included in the project.
- Example screenshots, public test videos, creator reference media, and generated sample footage need their own provenance/permission records if distributed.
- Social-platform connectors and URL tooling do not override platform terms, access controls, DRM, or the user's rights to process a source.

## Reuse status

There is no third-party application code to list as adapted at this audit checkpoint. If the user approves the architecture and implementation, keep source reuse isolated to selected modules, add the upstream licence text and exact commit/file mapping, and rerun the audit before distribution.
