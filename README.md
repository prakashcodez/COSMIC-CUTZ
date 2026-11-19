# Cosmic Cutz

Cosmic Cutz is currently a **React/Vite interface prototype**, not a complete video-processing application. The frontend has Create, Analysis, Review, Clip Editor, Live Monitor, Projects, Batch Export, and Settings views. Its candidates, example projects, analysis progress, live events, and export queue are demonstration state; they do not process or save real media.

## Run the current interface

From the project folder on Windows:

```powershell
npm install
npm run dev
```

Vite prints the local URL. Stop it with `Ctrl+C` in the same terminal.

## Build and packaging checks

```powershell
npm run build
npm run test:sites
```

The current Sites tests check static asset routing and packaging. They do not test video import, transcription, candidate quality, export, live ingest, or cleanup.

## Current implementation status

- There is no Cosmic Cutz Python/FastAPI backend or persistent project database in this workspace yet.
- The React UI is not connected to the separately audited PeakCut service.
- The isolated PeakCut candidate passed its own Windows test suite and a synthetic local-file smoke test. That does not mean Cosmic Cutz itself can process media.
- Real processing, render quality, live input, and browser visual QA remain unverified in this product workspace.

Read [the current-state audit](docs/current-state-audit.md), [the 33-source comparison](docs/repo-source-map.md), and [the architecture recommendation](docs/architecture-decision.md) before changing the prototype.
