# Cosmic Cutz product instructions

## Cosmic Cutz product direction

- Use the user's supplied palette as a color reference only: action red `#EF4444`, deep red `#B91C1C`, background `#0B0B0C`, surface `#141416`, card `#26262B`, primary text `#E5E7EB`, and secondary text `#9CA3AF`.
- Keep the product workflows distinct: Create/source intake, Review and individual clip editor, and Live Monitor. They are not alternate layouts for one screen.
- Use a compact four-item primary navigation: Home, Live Monitor, Projects, Settings. Reach New Project, Review, Clip Editor, Batch Export and Analysis through the home actions and main workflow.
- Home should follow the supplied desktop reference: a clear brand headline, only implemented New Project and Live Capture actions, real recent-project thumbnails, and useful local readiness/storage status. Do not show unsupported Batch Process or Open Project quick actions.
- Use Inter for interface text and Sora for headings. Keep the red accent restrained and preserve the brief's clean, graphite desktop direction.
- Make the workspace feel more colorful through real footage thumbnails, warm red lighting, and clear status colors; do not use generic AI-dashboard art, purple/cyan gradients, or stock creator imagery in place of the user's own media.
- Prefer frames sampled from the imported source for project cards, clip cards, and previews. Keep the red/black palette as the product identity while letting source footage provide the visual variety.
- Cosmic Cutz now has a local FastAPI/FFmpeg backend. Keep UI status truthful to backend responses; never imply live capture, VOD access, model readiness, or export support has been validated when it has not.
- Keep source timecodes explicit and edits per-clip. Put destructive project cleanup behind confirmation. Original files and completed exports must remain preserved.
- Projects and clip review must stay usable with dozens or hundreds of moments. Offer a compact list/table view and strong search/filter/sort controls; do not rely on large three-column cards as the only way to browse.
- Treat the clip editor as an editing workspace. Default social framing to 9:16, keep framing controls visible, and support zoom plus horizontal/vertical position. Plan a streamer-above-game/screen composition for portrait clips; do not imply automatic subject tracking exists until implemented and tested.
- Replace browser-native select menus with controls that match the app's dark UI and remain keyboard accessible.
- Let the user choose an output directory explicitly. Never hard-code a machine-specific destination in the interface.
- Long-source and live-source workflows should let the user limit the time range to process, so analysis does not need to cover an entire many-hour stream. Clarify the exact source/provider path before adding a heavy Docker-based integration.
- Keep `COSMIC_CUTZ_CONTEXT.md` current after each implementation/decision turn. It is the durable handoff for future chats and Antigravity; update the dated status, completed work, known gaps, and ordered next steps.

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.

## Durable live capture and editor decisions (2026-11-19)

- Keep the workspace folder named `cliptesrt`; the user explicitly said not to rename it.
- Keep direct RTMP/RTMPS monitoring as its own workflow. YouTube livestream capture is a separate optional path that uses the `Kethsar/ytarchive` helper for a user-selected recent DVR interval. Do not add Docker or replace the existing RTMP path.
- The YouTube helper is optional and experimental. Configure its executable in Settings or find it on `PATH`. YouTube backfill depends on DVR retention, account access, and upstream compatibility. Never report real-stream capture as validated until a permitted stream has been tried.
- ytarchive 0.5.0 does not have or support a `--potoken` flag (passing `-potoken` causes a fatal flag error). The previous assumption that ytarchive required a PO token was incorrect. Neither YouTube mode asks for or passes a PO token.
- Keep YouTube modes visibly separate: "YouTube recent window" uses ytarchive for bounded recent DVR intervals; "YouTube from now" uses yt-dlp's live edge and cannot fetch earlier hours. Neither mode prompts for or requires any token.
- On successful YouTube capture, preserve the finalized media as a project source and start the existing local analysis workflow. Show the selected window and actual capture/storage status from the backend.
- The editor now presents visible zoom stepping, zoom scale, explicit horizontal/vertical crop focus, reset, and center/speaker-upper/screen-lower focus presets. These presets move one crop area; they do not create a camera/game split layout or automatic subject tracking.
- Keep `COSMIC_CUTZ_CONTEXT.md` synchronized with implementation details, experimental status, validation evidence, known gaps, and next steps after each implementation turn.

## Dual-agent (Codex <-> Antigravity) collaboration rules

- Both Codex and Antigravity must use `COSMIC_CUTZ_CONTEXT.md` as the sole canonical living context file.
- Do not generate separate agent-specific handoff files (`ANTIGRAVITY_HANDOFF.md`, `CODEX_NOTES.md`). Maintain all state, architecture, and registers in `COSMIC_CUTZ_CONTEXT.md`.
- Every turn modifying application code must append a dated entry to the Change Register in `COSMIC_CUTZ_CONTEXT.md` detailing: (1) Files touched, (2) Defect/feature solved, and (3) Verification proof (tests, builds, captured screenshots).
- When planning, scoping features, or reviewing design catalogs, do not modify application code until the user explicitly selects and approves the specific milestone.
- Maintain high token efficiency: keep context factual, structured, and free of speculative or promotional prose.
