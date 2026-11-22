# Cosmic Cutz source attribution

Updated: 2026-11-19. This file records code actually included in the current workspace. Repository comparisons and design references are documented separately in `repo-source-map.md` and are not evidence of code reuse.

## Git repository code included

Cosmic Cutz vendors three unchanged support modules from [PeakCut](https://github.com/haziqahmedqasmi/PeakCut), pinned to commit `1bef2b48385568c26a798f2ef20152d2b0f531dd`, under the MIT License:

- `backend/upstream/peakcut/studio/config.py`
- `backend/upstream/peakcut/studio/fetch_model.py`
- `backend/upstream/peakcut/studio/transcribe.py`
- `backend/upstream/peakcut/LICENSE`

They provide local Parakeet speech model configuration, download, and transcription. The separate Parakeet model weights download on first analysis; their terms are set by the model authors, not PeakCut's code license.

No code from the other repositories in the audit was copied into the application. In particular, AI Video Clipping Studio, Chopify, StreamCut, Clipit, Hooky Engine, Cutroom, and MediaMTX were research references only.

The optional YouTube recent-live-window feature references [Kethsar/ytarchive](https://github.com/Kethsar/ytarchive), but does not vendor its source or executable. Cosmic Cutz calls the user-installed helper as a separate process; see `docs/repo-source-map.md` for its flags, PO-token handling, limitations, and validation status.

## Cosmic Cutz implementation

The React/Vite UI in the existing workspace and the Cosmic Cutz API, SQLite project database, media handling, candidate logic, live capture workflow, editing, and FFmpeg rendering are maintained as Cosmic Cutz code. They are not copied from PeakCut or another audited clipping application.

The project also uses package-manager dependencies and locally installed FFmpeg/FFprobe. Their own package and executable license notices apply. Inter and Sora font license files remain with their installed packages.
