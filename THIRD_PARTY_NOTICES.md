# Third-party notices

## Current application dependencies

Cosmic Cutz currently includes direct React/Vite and icon dependencies under MIT licences. It also bundles the Inter and Sora font files under the SIL Open Font License 1.1. Their original licence files remain in the installed package directories and should be retained in any distribution.

## PeakCut local speech engine

Cosmic Cutz vendors three unchanged support modules from [PeakCut](https://github.com/haziqahmedqasmi/PeakCut), pinned at commit `1bef2b48385568c26a798f2ef20152d2b0f531dd`, under the MIT License. The copied files are `backend/upstream/peakcut/studio/config.py`, `fetch_model.py`, and `transcribe.py`; the upstream `LICENSE` is retained at `backend/upstream/peakcut/LICENSE`. Cosmic Cutz uses these modules for local Parakeet speech recognition and the one-time model download. The Cosmic Cutz API, project database, candidate ranking, editing, rendering, and interface are separate implementations.

The Parakeet model weights are downloaded separately at first analysis. Their licensing and terms are those published by the model authors; they are not covered by PeakCut's MIT code licence. Cosmic Cutz does not bundle the weights.

## External media tools

Cosmic Cutz invokes the locally installed FFmpeg and FFprobe executables and does not bundle them. Users should review the licence of their own FFmpeg build, particularly if redistributing the application with FFmpeg. Model weights are also not bundled.

The optional YouTube recent-live-window integration invokes a user-installed [Kethsar/ytarchive](https://github.com/Kethsar/ytarchive) executable. Cosmic Cutz does not bundle ytarchive source or binaries. The upstream project licence and terms apply to that helper; review them before redistributing it with Cosmic Cutz.
