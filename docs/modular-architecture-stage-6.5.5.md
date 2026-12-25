# Stage 6.5.5 — Development isolation

## Baseline audit

The baseline is commit `17eb4ad`, built with the normal Vite production configuration. The HTML entry loaded `src/app/App.tsx`. The unified calibration editor and most playgrounds already used static development gates, but entry-mode query probes survived. The Map shell also pulled part of its dependency graph into the initial entry. The Inspector was already split into a lazy entry and a separate model renderer.

Vite chunk metadata showed rendered legacy hotspot store code in the lazy Inspector entry. The lazy model renderer contained DebugButton, the debug bridge, LightingControls, ModelPoseControls and InstrumentDebugPanel. The Map renderer contained embedded diagnostic rendering branches, and `forceQuality` could override adaptive quality in production. The main stylesheet contained Map guides and utilities generated from development templates. No development-only chunk or exclusive third-party dependency was identified. Three.js loaders, OrbitControls and environment helpers still serve the production Inspector. The public copy included ten empty directory placeholders. The local baseline contained zero bytes of development-only payload assets.

A Chromium startup sample registered five keydown listeners in both builds. The isolated browser check exercised shortcuts and wrapped storage methods after seeding five development keys. It observed zero production draft reads, writes or deletions. The baseline could include inactive development code without invoking it. In particular, the legacy hotspot storage branch was present in the emitted Inspector, but its presence does not establish a baseline storage access.

## Implementation and boundaries

| Area | Change |
| --- | --- |
| App entry | `src/app/App.tsx` attaches `src/dev/DevelopmentApp.tsx` through one Vite DEV-gated lazy import. The ordinary production shell is lazy. `src/dev/entry-mode.ts` owns the development route and query selection. Audio Lab, activity review, standalone playgrounds and style studies use this development entry. The generic model-inspector example remains a separate development HTML entry. |
| Map | `src/dev/map-diagnostics/` owns calibration sessions, guide CSS, overlays, listeners and measurement hooks. `mount-production-map.ts` uses the explicit contract in `diagnostic-attachment.ts` for development attachment and cleanup. `OrchestraScene.ts` gates grid, axes, diagnostic labels, node numbers and forced quality previews. Runtime fitting, hit regions, adaptive rendering quality and illustration loading stay in the Map. |
| Inspector | `src/dev/inspector-diagnostics/` owns model, lighting and camera controls, legacy hotspot editing and legacy persistence. The runtime exposes a small development attachment contract for those controls. The Inspector session consumes committed hotspot definitions. Marker projection and selection, on-demand geometry, readiness, overview restoration and the hotspot preview and camera-basis contracts stay in the runtime. Legacy draft migration continues in the unified development workspace. |
| CSS and assets | `vite.config.ts` limits production Tailwind source discovery to runtime templates. Map guide and Inspector debug CSS follow their development owners. The build excludes placeholders, raw stem working files and the historical activity fixture from production output when present, preserving development source files. Runtime public paths are checked against the built output. |
| Audio | `src/modules/audio-engine/resources/excerpt.ts` excludes unused authoring inputs and the legacy activity reference from production resource metadata. Node tools and development retain access. The production scheduler and activity inputs continue through the existing Audio Engine. |

## Reproducing the checks

- `node tests/module-boundaries.mjs` checks source import direction and static value cycles. The sole development attachment visible to runtime source is the gated lazy import in App. The two attachment contracts live with their runtime owners.
- `npm run test:isolation` performs a normal optimized Vite build in a temporary directory. It checks rendered module origins in initial and asynchronous chunks, CSS-only entries, known development selectors, keys and route probes, and the copied public file inventory. Failures name the relevant artifact or module. This check also runs in `npm test`.
- For a comparable baseline, use a checkout at `17eb4ad` with the same lockfile, Node and normal Vite production settings. Inspect `OutputChunk.modules` from a Vite `generateBundle` hook. Calculate the entry and Map totals by walking each chunk's static `imports`; use the entry, shell and scene as roots for the Map. Sum the raw sizes and the Node `gzipSync` and `brotliCompressSync` results per file. Exclude the metadata report from distribution size. The optimized baseline and final measurements used this method with Node 22.
- The production isolation browser workflow is `ATLAS_PREVIEW_URL=<preview-origin> node tests/composition-browser.mjs --production-isolation`. The same-origin draft round trip additionally requires `ATLAS_SWITCH_BUILD=1` and a test proxy with the harness's build-switch endpoint. The harness blocks recording requests and uses synthetic audio when testing transport. The development editor workflow runs against the development server.

## Production build measurements

All size values are bytes. Each triple is raw / gzip / Brotli, compressed independently per artifact.

| Artifact | Before | After |
| --- | ---: | ---: |
| Initial JavaScript static closure | 396,384 / 130,622 / 112,704 | 222,279 / 68,998 / 59,307 |
| First Map JavaScript static closure | 1,261,711 / 349,737 / 294,580 | 1,236,437 / 342,928 / 288,322 |
| Total JavaScript | 1,416,195 / 402,153 / 340,782 | 1,400,507 / 395,697 / 335,011 |
| Lazy Inspector entry | 51,034 / 17,334 / 15,313 | 49,351 / 16,655 / 14,737 |
| Lazy Inspector model | 99,647 / 33,397 / 29,395 | 111,010 / 34,472 / 30,494 |
| Lazy production shell | 123,837 / 26,825 / 22,424 | 294,994 / 86,518 / 73,487 |
| Lazy Map scene | 140,949 / 43,550 / 38,193 | 138,360 / 42,602 / 37,370 |
| Lazy Explore screen | 3,803 / 1,685 / 1,494 | 3,709 / 1,642 / 1,458 |
| Total CSS | 66,466 / 15,718 / 13,552 | 64,605 / 14,857 / 12,827 |
| JavaScript chunks | 12 | 11 |
| Total distribution | 24,757,603 | 24,739,738 |
| Development asset payload | 0 | 0 |
| Copied empty directory placeholders | 10 | 0 |
| Chromium initial script / stylesheet requests | 9 / 2 | 8 / 1 |

The shell split accounts for most of the initial-entry change. The first Map total includes that shell, so it captures the smaller reduction in JavaScript needed for the complete opening scene. OrbitControls moved from a shared chunk loaded by the Map into the lazy Inspector model build. The model chunk therefore grew while the Map scene and total JavaScript shrank. CSS savings come from pruning the guide rules and excluding development templates from utility generation. The final artifact check found zero development implementation modules contributing rendered code.

## Validation and integrity

- On the optimized Chromium build, the isolation workflow checked the Map startup, family navigation, ensemble pinning and removal across reload, the Inspector deep link, Timpani hotspot focus and dismissal, and return via the miniature. Development routes, queries and shortcuts stayed inert. No development asset or code requests were observed. On the same origin, the development editor read the seeded Map draft again after production had left all five stored drafts byte-for-byte intact.
- Optimized Chromium hotspot cases passed for Timpani Pedal, Timpani Head, Violin Bow, Horn, Trombone, Cello, Pitched Percussions and Contrabass from 375 × 667 through 1920 × 1080. The suite exercised responsive composition, the spotlight relative to its anchor and dismissal. The standalone synthetic Inspector fixture passed retry, first-frame readiness, idle draw suppression, projected geometry, resize, media-intent cleanup, decoded-cache reuse and remount on rerun.
- The Chromium development workflow exercised the unified editor across spatial layers, portrait draft isolation, preview, guide toggle, copy, reset, export and reload. Illustration authoring, standalone Map, Audio Lab, Inspector Lab, the generic model example, style foundations, Liquid Orb and activity review mounted at their existing URLs. Native Safari at 1024 × 664 opened the illustration authoring workspace on the development server and the Timpani Inspector on the optimized build. A production query and the C shortcut left the editor absent. The Pedal spot entered focus with its spotlight, and Escape restored the overview.
- The browser's synthetic audio-clock suite passed retry, stem selection, the full orchestra lock, seek, pause and resume, activity updates, continuity through exploration, browser history and teardown. It recorded zero late schedules in its final sample. Its development-server software-rendered Map timings are fixture observations without a comparable baseline.
- `npm run build` passed TypeScript and the optimized Vite build. Composition, Inspector, hotspot workspace, hotspot composition and production isolation checks passed. Lint completed with warnings. The full suite reached the existing listening blocker, the missing local `public/audio/beethoven-7th-2nd/activity/beethoven-7th-2nd_legacy.json` fixture.
- Chromium used desktop software WebGL with emulated viewports. The browser checks covered model and interface behavior and used synthetic transport where applicable. Published recording playback and listening quality, hardware frame times, memory, full Safari parity and a physical mobile run remain unmeasured. The request counts are from a single comparable startup sample. They do not measure startup latency or frame rate.
- Authored Map, Inspector and hotspot compositions, anatomical IDs and attachment coordinates, public model, illustration and audio assets, and deployment configuration were checked for source changes. The implementation changes code and production output only.
