# Prototype Instructions

## Cosmic Cutz product direction

- Use the user's supplied palette as a color reference only: action red `#EF4444`, deep red `#B91C1C`, background `#0B0B0C`, surface `#141416`, card `#26262B`, primary text `#E5E7EB`, and secondary text `#9CA3AF`.
- Keep the generated concepts as separate product screens: Create/source intake, Review and individual clip editor, and Live Monitor. They are not alternate layouts for one screen.
- Use a compact four-item primary navigation: Create, Live Monitor, Projects, Settings. Reach Review, Clip Editor, Batch Export and Analysis through the main workflow.
- Use Inter for interface text and Sora for headings. Keep the red accent restrained and preserve the brief's clean, graphite desktop direction.
- Mark media processing, source availability, device status, and output-folder selection as simulated until a real backend is connected. Never imply that this prototype uploads, downloads, captures, analyses, renders, or deletes actual media.
- Keep source timecodes explicit, edits per-clip, and finalise/cleanup behind a clear confirmation. Original files and final exports must be described as preserved.

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.
