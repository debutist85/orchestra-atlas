# Stage 0 · Modular architecture audit

**Status** · Findings verified against the working tree on `standalone-orchestra-map` at `fd16252`, including the in-progress Explore transition. Proposals are for review. The [staged roadmap](modular-refactoring-roadmap.md) is the implementation companion.

The default entry point already has the production map and a usable Inspector adapter. Audio is connected in the composition preview and in the historical app. The main work is to replace the implicit coordination between those pieces with explicit contracts. The existing map renderer, chunk scheduler and generic model inspector should remain the rendering and playback foundations.

## Verified · Current dependencies

```mermaid
flowchart TD
  App["main.tsx → App.tsx"] --> PM["ProductionMap"]
  App -->|"development preview"| Atlas["AtlasExperience / CompositionEditor"]
  PM --> Scene["OrchestraScene"]
  PM --> Framing["Authored framing, illustration cache, caption binding"]
  PM --> Route["Navigation and experience stores / URL"]
  PM --> Transition["bindExploreTransition"]
  PM --> Explore["ExploreScreen → InstrumentExplore"]
  Atlas -->|"OrchestraMap adapter"| Scene
  Atlas --> Route
  Atlas --> Ensemble["Ensemble data and PersonalEnsemble UI"]
  Atlas --> Controls["PlaybackControls and FullOrchestraLock"]
  Atlas --> Engine["listeningEngine and chunk scheduler"]
  Controls -->|"decorative pulse"| Engine
  Controls -->|"transport actions"| EngineState
  Route -->|"navigation selection subscription"| Engine
  Controls --> Lock["Listening lock store"]
  Lock --> Engine
  Engine --> Load["Listening load store"]
  Atlas --> Bridge["connectMapActivity"]
  Bridge --> Engine
  Bridge --> Scene
  Explore --> Viewer["InstrumentModel → Atlas stage adapter"]
  Viewer --> Inspector["src/lib/model-inspector"]
  Explore -->|"demo pause and resume"| EngineState["Playback store"]
  Engine --> EngineState
  Transition -->|"contextual map rectangle"| Viewer
```

- **Default app.** [App.tsx](../src/app/App.tsx) selects `ProductionMap`. [ProductionMap.tsx](../src/modules/orchestra-map/ProductionMap.tsx) mounts a map-only `OrchestraScene`, implements browser history and opens the lazy `ExploreScreen`. Its working-tree [transition binding](../src/modules/orchestra-map/explore-transition.ts) reuses the legacy layout and timing and publishes the miniature rectangle through `explore-layout-store`. The settled miniature is static because the binding calls `scene.setActive(false)`. The default path does not connect the listening engine, the map activity bridge or the playback UI. Personal Ensemble in this path consists of the real pin action and development-only placement placeholders.
- **Composition preview.** [AtlasExperience.tsx](../src/dev/composition-editor/AtlasExperience.tsx) uses `OrchestraMap`, `connectNavigationRoute`, `listeningEngine.connect()`, `connectMapActivity`, the transport footer and the real ensemble panel. It measures the stage, safe insets and footer and resolves editor definitions. It deactivates the map in Explore and displays `ExploreScreen` above it. Its authored preview input is `art-direction/definitions.json`. Production uses `production/compositions.json`. Both have real consumers and distinct framing purposes.
- **Historical full app.** At commit `4f01855` (`df8bfff^`), `src/main.tsx` connected routing and audio. `OrchestraMap.tsx` coordinated model preparation, loading-wave completion, retry, deep-link restoration, `ExperienceMotion`, focus restoration and playback controls. The shared scene already had `setExperienceOverview` and `overviewBounds`. This is a reference for choreography and preparation, while the current working tree is the reference for production navigation and routing. The [transition history](instrument-experience-transition.md) describes the earlier choreography.

## Verified · Implementation inventory

| Area | Existing implementation and appropriate boundary |
| --- | --- |
| Map geometry, hit testing and camera | [OrchestraScene](../src/modules/orchestra-map/rendering/OrchestraScene.ts), `three/seating.ts`, `three/navigation-motion.ts`, `utils/group-hit-regions.ts` and `utils/navigation.ts`. Preserve concave and disconnected regions, node-core precedence, drag rejection and browser navigation semantics. Keep calibrated framing and hit testing together. |
| Production composition and artwork | [framing.ts](../src/modules/orchestra-map/composition/framing.ts) and `fitProtectedComposition` in [protected-framing.ts](../src/modules/orchestra-map/composition/protected-framing.ts) fit the selected geometry and measured caption within reserved space. [compositions.ts](../src/modules/orchestra-map/composition/compositions.ts) resolves authored poses and dev overrides. [illustrations.ts](../src/modules/orchestra-map/illustrations/illustrations.ts) projects artwork. [illustration-assets.ts](../src/modules/orchestra-map/illustrations/illustration-assets.ts) chooses and prepares responsive assets. These are cohesive map internals. |
| Caption and ensemble | [CompositionContent.tsx](../src/modules/orchestra-map/CompositionContent.tsx) owns a separately mounted React root, title fitting, projected placement, outgoing copies, and actions. Its `Content` loads its own ensemble snapshot and persists pin changes. [AtlasExperience](../src/dev/composition-editor/AtlasExperience.tsx) holds a separate live ensemble state for [PersonalEnsemble](../src/dev/composition-editor/PersonalEnsemble.tsx). [ensemble.ts](../src/dev/composition-editor/ensemble.ts) validates and deduplicates persisted groups under `orchestra-atlas.personal-ensemble`, generates cached SVG miniature geometry, and contains `ensembleStemIds`. The latter is exercised in tests but has no application caller. Pinning currently has no effect on the mix. |
| Audio runtime and UI | [listening-engine.ts](../src/modules/audio-engine/listening-engine.ts) owns the Web Audio graph, limiter, transport origin and reconciliation. `chunk-scheduler.ts`, `chunk-playback/transport.ts`, `playback-plan.ts` and `playback-transition.ts` already isolate scheduling, time math and source handoffs. [audio-selection.ts](../src/modules/audio-engine/mixing/audio-selection.ts) combines pure gain rules with navigation and lock subscriptions. [PlaybackControls](../src/components/playback-controls/PlaybackControls.tsx) reads singleton state for time/status and calls store commands. It uses its own decorative DOM pulse rAF fed by `listeningEngine.pulseLevels()`. `FullOrchestraLock` writes the lock store. `ListeningDiagnostics` reads runtime counters. |
| Inspector core and Atlas adapter | [model-inspector](../src/lib/model-inspector/README.md) already has an independent consumer in [examples/model-inspector](../examples/model-inspector). `createModelInspector` combines renderer, controls, model session and projection utilities. [createInstrumentStage](../src/modules/instrument-inspector/scene/instrument-stage.ts) supplies lighting and orbit constraints, with Atlas taking responsibility for fitting and resize. [InstrumentModel](../src/modules/instrument-inspector/rendering/InstrumentModel.tsx) coordinates that adapter with Atlas framing, markers, gestures, focus camera, projected anatomy labels, hotspots and debug. Reuse `createMarkers`, `createPartFocus`, model preparation and `InstrumentExplore`'s composition. |
| Explorer presentation and media | [SpatialTypography](../src/modules/instrument-inspector/typography/SpatialTypography.tsx) places title, description, performance action and credits alongside the viewer. Anatomy note placement lives in `viewer/focus-overlay.ts`. `ExploreScreen` supplies Back and Escape handling. `DemonstrationStage` and `PerformanceStage` currently use [demo-playback-coordination.ts](../src/modules/instrument-inspector/media/demo-playback-coordination.ts), which holds a module-scoped resume flag and override subscription. Local technique/example audio and model credits have different ownership from the orchestral transport. |
| Diagnostics and editing | Production map keys C/D/H/I/M cover calibration, frame guides, hit regions, illustration loading and cadence. `production/navigation-performance.ts` records browser callbacks, GSAP advances, pose changes, scene renders, WebGL submissions and illustration writes. `atlas-composition/editor` hosts desktop/mobile preview and definitions editing. Inspector `debug/` has hotspot, pose and lighting tools linked through `debug-bridge.ts` and the hotspot store. `activity-review` is a development review/export tool with its own worker and audition player. |

## Verified · Identifiers and semantic state

- Instrument IDs originate in [orchestra-map/config.ts](../src/modules/orchestra-map/config.ts) and family definitions in [utils/navigation.ts](../src/modules/orchestra-map/navigation/navigation.ts). [catalog.ts](../src/modules/orchestra-map/catalog.ts) enumerates groups from map configuration. `src/modules/orchestra-map/catalog.ts` re-exports it. The canonical selection is a discriminated `NavigationState` in [navigation-store.ts](../src/modules/orchestra-map/navigation/navigation-store.ts). [navigation-path.ts](../src/modules/orchestra-map/navigation/navigation-path.ts) handles URL aliases, including the historic `/strings/double-bass` route and canonical `/strings/contrabass`.
- One instrument ID can identify several seats. The separate seat/node IDs come from `createOrchestraPositions`. The same instrument ID keys the instrument activity series, model content in [explorable-instruments.ts](../src/modules/instrument-inspector/content/explorable-instruments.ts), and the WAV filename lookup in [excerpt.ts](../src/modules/audio-engine/resources/excerpt.ts). `doubleBass` maps to the `contrabass` stem via `instrumentStemId`. Family premixes can share an underlying stem, as percussion does with timpani. The output manifest lists playable stem IDs independently of the catalog. Missing stems can represent an intentional rest. Display names, route slugs, seat IDs, stems and asset paths should retain their separate meanings.
- Model URLs and attributions come from model records and `public/licenses/`, through the catalog adapter and `VITE_LOCAL_MODELS`/media URL resolution. Violin and Viola can share a GLB resource without sharing instrument identity. Map illustration URLs have their own variant and treatment manifests. Keep both mappings intact.

## Verified · Clock, profiles and frame scheduling

```mermaid
flowchart LR
  Nav["Navigation and full-orchestra lock"] --> Policy["effectiveAudioSelection"]
  Policy --> Plan["playbackPlan → bed and focus stems"]
  Plan --> Scheduler["Chunk scheduler → AudioContext"]
  Context["AudioContext.currentTime + origin"] --> Position["Engine clockPosition"]
  Position --> Gains["Gain profile and chunk scheduling"]
  Position --> UI["Throttled playback-store position"]
  Position --> Audible["activityPosition subtracts outputLatency or baseLatency while running"]
  Audible --> Sample["Map bridge samples revised profile or gain fallback"]
  Sample --> Frame["OrchestraScene frame → liquid lights"]
  State["Playback status and epoch"] --> Sample
  State -->|"wake map"| Frame
```

The scheduler runs against Web Audio independently of paint. `createListeningEngine` ticks every 25 ms and throttles UI clock writes to 80 ms, with forced publication at transport boundaries. The chunked bed and focused stems share the clock origin, with sources scheduled ahead and continuous bed playback on normal focus swaps. The scheduler uses current and next chunk coverage, an abortable four-load queue, generation/command guards, a 24 MiB speculative PCM cap and pruning. Preserve the separate gain stages for scope fades and continuous boosts. `connect()` detaches subscriptions on cleanup. Engine disposal separately stops the timer and sources, invalidates loads and closes the context. A factory call currently still accesses global playback and load stores, so it does not provide isolated sessions.

[ActivityProfile](../src/modules/audio-engine/activity/activity-profile.ts) defines the version 2 JSON envelope with excerpt ID, duration, sample interval, descriptive analysis settings, calibrated instrument series and comparable shared series. Optional fields cover family/orchestra levels, sounding spans as flat start/end pairs, explicit onset time/strength pairs and raw-peak chunk masks by stem. The excerpt has separate gain and visual runtime files. The engine consumes the gain profile for gain and mask decisions. Preview `connectMapActivity` independently fetches the revised visual profile, checks excerpt identity and falls back to the engine profile. [sampleBrightnessActivity](../src/modules/orchestra-map/activity-visualization/brightness-response.ts) adds the existing visual lead and applies gate/onset behavior. `setActivitySource` lets the scene pull the latest sample in its own frame with status and epoch. Store events wake it on status/seek and profile readiness. The HUD's published position is too coarse for light response.

`OrchestraScene` owns the GSAP camera timeline and rAF. Production navigation submits from its navigation tick while suppressing the ordinary rAF path during travel. Outside travel, it schedules frames for effects and activity under visibility, motion and quality rules. Illustrations and captions share the scene's camera/progress and skip redundant writes. The current miniature keeps a final low-resolution frame and cancels map animation. `setActive` currently couples input, quality and rendering. A live miniature needs separate lifecycle, input and render policies at that seam. The Inspector has its own on-demand loop in `inspection-stage.ts`. Keep both independent of React frame commits and avoid introducing a second map ticker.

## Verified · Resource and performance constraints

- Production artwork uses public R2 pre-tinted responsive variants where available and falls back through the neutral/generated and live tint paths. Keep the masked image layer, bounded overlap, camera-synchronized opacity, navigation intent preload, constrained-device queue/cache budgets, and decoded small-to-large replacement at rest. `bindIllustrations` and `createIllustrationCache` own pending frame work and disposal. Calibration and authored JSON should survive unchanged. Compare against [Safari cadence](navigation-cadence-follow-up.md), [pre-tinted artwork](navigation-pre-tinted-artwork.md) and [monitor procedure](navigation-performance-recording.md). The cadence report recorded Chromium scene submission p95 changing from 33.8–34.5 ms to 18.3–18.5 ms after the scheduler-only fix, on M1 Pro with ANGLE Metal. The pre-tint report records a separate Safari warmed-artwork benchmark. These are callback/submission timings. The later R2 delivery path, cold-cache behavior and live-miniature cost need their own measurements.
- The model resource cache deduplicates by URL and retains up to two decoded entries. A model session owns the scene instance and uses generation checks on replacement/disposal. Shared resource references preserve geometry and textures still in use. `prepare-model.ts` yields during texture uploads and uses `compileAsync`. Visibility checks are incremental and cached. The Atlas adapter disposes its environment, renderer controls and interaction subscriptions with the stage. Preserve first-frame readiness and cancellation on a stale model request.
- `ProductionMap` binds several independently disposable owners in one async effect. Its transition, routing, captions, illustrator and debug bindings use shared DOM and renderer callbacks. `compositions.ts` holds a mutable development camera resolver. `useExploreLayoutStore`, singleton transport/load stores, and persisted ensemble snapshots are other implicit sharing points. Scope resolver cleanup and phase subscriptions to the feature instance when those boundaries move.

## Verified · Coupling and coverage

Route coordination is duplicated between `ProductionMap` and `connectNavigationRoute`. Caption implementations exist in the production binder, legacy `OrchestraMap` and Inspector typography. Activity bridge behavior exists in the historical `OrchestraMap` and preview adapter. The current map imports Inspector availability and presentation directly. Inspector imports map types and shell stores. Audio imports map catalog/navigation through `audio-selection` and `playback-plan`. These form bidirectional feature dependencies through the stores. A scan of relative static source imports/exports found no definite value-import file cycle. Including explicit type imports showed a map-internal cycle involving `utils/composition`, `art-direction/model` and related geometry/typography types. The scan covers direct relative TypeScript imports and excludes lazy import paths. The cross-feature ownership issues matter more than the map-internal type cycle.

| Area | Regression coverage |
| --- | --- |
| Map and assets | `test:map`, `test:map:gpu`, `tests/group-hit-regions.mjs`, `tests/navigation-motion.mjs`, `tests/illustration-assets.mjs`, and targeted `test:composition:browser` flags for framing, captions, artwork, hit regions and cadence. Working-tree flag `--explore-transition` covers the static handoff, orientation resize, return, reduced motion and deep links. |
| Listening | `test:listening:runtime` covers scheduling, stale decode and lifecycle. `tests/playback-plan.mjs`, `tests/chunk-playback.mjs`, `tests/activity-profile.mjs`, `test:audio-review` and `test:map` cover stem mapping, profiles, gates and onsets. No existing end-to-end live miniature with audio test was found. |
| Inspector and composition | `test:spatial` exercises the generic inspector, model resources, preparation, projection, orbit envelope and typography. `tests/anatomy-store.mjs`, `tests/hotspots.mjs`, `tests/demo-playback-coordination.mjs` and `tests/navigation-route.mjs` provide targeted checks. The browser suite and Safari review are needed for apparent placement, input, focus and visual cadence. |

Stage 0 executed `npm test`, `npm run test:composition`, `npm run test:map` and `npm run test:spatial`. Map and spatial suites passed. Vite test harnesses reported a sandbox websocket bind warning while the affected checks continued. The listening runtime passed. `npm test` subsequently failed at [listening-state.mjs](../tests/listening-state.mjs#L80) because the expected local violin URL differs from the resolved generated R2 URL. The composition suite failed at [atlas-composition.mjs](../tests/atlas-composition.mjs#L146) on virtual frame/footer alignment. These are observed baseline failures. Their expected values or product behavior need separate verification. No browser run, media download or new performance measurement was performed for this document.

## Proposed · Target ownership and dependencies

```mermaid
flowchart TD
  Shell["Application shell · route, mode, listening policy, transition, overlays"]
  Shell --> Map["Orchestra Map"]
  Shell --> Audio["Audio Engine"]
  Shell --> Inspector["Instrument Inspector"]
  Shell --> Chrome["Persistent caption, transport, information overlay"]
  Audio -->|"read-only activity, wired by shell"| Map
  Map -->|"selection, ensemble snapshot, layout anchors"| Shell
  Inspector -->|"readiness, selection events, settled hotspot bounds"| Shell
  Map --> Domain["Instrument IDs, family membership, semantic types"]
  Audio --> Domain
  Inspector --> Domain
  Chrome --> Domain
```

Arrows from modules back to the shell are contract data or callbacks. Feature implementation imports go from the shell to module entry points. Module internals can import shared domain types or their own adapters. Keep Zustand where it serves existing consumers. Move ownership before considering changes to storage or state-library APIs.

| State or responsibility | Current owner | Proposed owner |
| --- | --- | --- |
| Family/instrument identity, hierarchy, display names | Map configuration and catalog | Shared, data-only domain catalog. Map keeps seating, radii, palette and composition parameters. |
| Canonical map selection and hierarchical actions | Navigation store and map utilities | Map owns selection validation and hierarchy. Shell maps route and experience intent to that selection and subscribes to accepted changes. |
| Explore phase, current route/history, reversal and focus | ProductionMap, ExploreScreen, experience store and separate preview connector | Shell owns requested and presented mode, transition progress ownership and route/focus choreography. Map and Inspector retain their own lifecycle. |
| Ensemble entries, persistence, SVG tiles and pin actions | Caption and preview each hold a copy | Map owns one membership snapshot per app session, storage and panel. Caption receives its action through a slot. Shell requests presentation visibility and reads membership for listening policy. |
| Selected scope, full-orchestra override and contextual media arbitration | Audio selection connector, lock store and demo helpers | Shell policy decides what should play or be emphasized. Engine applies the resolved mix. |
| Playback position, seek epoch, readiness, graph and caches | Engine plus global playback/load stores | Engine owns authoritative time, state snapshots, commands, profile resources and playback failures. Transport UI keeps only ephemeral UI state such as an in-progress scrub. |
| Camera, hit geometry, artwork, scene scheduling and visualization response | Map scene and production bindings | Map owns all of these, including full and miniature rendering policies and visual response curves. |
| Viewport safe bounds, caption anchor and exclusions, shared overlay visibility | Split across map, preview, Inspector typography and Explore layout store | Shell coordinates CSS-pixel regions across modules. Modules report measurements and retain their own internal placement rules. Shared caption and info overlay own semantic presentation and accessibility. |
| Model, projection, anatomy, debug and local technique interaction | Atlas Inspector adapter plus anatomy/hotspot stores | Inspector owns session-local model and anatomy state, projection and debug. It emits contextual media intent for shell arbitration. |

### Proposed public contracts

Names are illustrative. Start with adapters for actual call sites. Beat pulses, caption fitting, calibration, GSAP controls, audio sources and Three.js cameras stay internal.

| Boundary | Minimal operations and signals |
| --- | --- |
| **Shared domain** | `InstrumentId`, `FamilyId`, existing selection union and metadata lookups for family membership and display names. Preserve ID strings and history aliases. Excerpt stems and model assets remain module-specific maps keyed by those IDs. A common CSS-pixel rectangle type includes a documented coordinate origin. |
| **Orchestra Map** | Accept selection and route intents through validated `navigate` and `back`. Emit selection and Explore requests. Expose read-only ensemble snapshot and subscription, pin actions/slot, and panel presentation. Accept viewport/safe areas, measured caption box, presentation mode and a nullable activity reader. Report settled formation and caption anchors, expose readiness, and dispose the mounted view and bindings. Preserve a callback appropriate for protected caption premeasurement. |
| **Audio Engine** | Expose lifecycle `load/dispose`, Play/Pause/Seek, read-only transport snapshot and subscription, and an explicit mix command for resolved scope and gain/mute policy. Adapt the current single focus stem plan first. Expose profile readiness and a read-only activity reader separate from presentation. Playback controls consume the same commands as any other transport UI. |
| **Activity reader** | One frame call reads a coherent `{ excerptId, position, playing, epoch }` on the audible timeline and samples the selected profile for the requested instrument IDs. Accept a visual lookahead in seconds so gate and onset lookup use the same adjusted time as intensity. Return gate, intensity and onset data through a caller-owned output or a documented borrowed read-only view valid until the next sample. Notify on readiness, playback status and seek to wake an idle scene. Preserve the existing visual lead and response exactly once. Audio owns profile lookup. Map owns the brightness curve and presentation-specific interpretation. |
| **Instrument Inspector** | Accept instrument ID, stage size/safe bounds, layout exclusions and presentation intent. Report loading, first-frame readiness, failure, settled model bounds and hotspot exclusion geometry in the shared coordinate space. Emit part/Back/media intents. Expose disposal and cancellation through a scoped session. Follow existing per-instrument replacement/reset behavior until the shell has an approved preservation rule. |
| **Shell and shared presentation** | Shell retains semantic mode across pending, presented and returning states. Shared caption consumes an anchor, title, action slots, measured bounds and focus targets. Info overlay consumes selected content and shell-managed open/close state. Transport subscribes to engine state and remains mounted across mode changes. View/readiness snapshots cross boundaries, while high-rate projection data stays local unless an integration actually needs it. |

### Proposed synchronized activity path

On each eligible map render, sample the engine's output-compensated timestamp once and read the activity at that position. Use the same read path in full and miniature presentations. Reset temporal visual state on a new excerpt or epoch and wake a static frame on pause/seek/profile switches. Keep scheduled audio, the gain profile, and chunk masks on logical engine time. The revised visual data can use the fallback gain profile while loading or on failure, preserving version/identity validation and recording readiness for diagnostics. Keep the 20 ms visual lead in a single place and retain quiet gates and explicit onsets. Check the existing preview behavior during pending starts and seeks so the new `playing` field has a documented meaning when a play request precedes the first scheduled audio. No clock accumulates in the map. Enable live miniature frames only as activity or the handoff requires, using the existing scene loop and a measured miniature render budget.

### Decisions to resolve

| Question | Impact and proposed default |
| --- | --- |
| How do selection and pinned groups combine? | Current playback supports the bed and a single pre-mixed family or instrument focus. Simultaneous pins need rules for overlapping groups, mute precedence, gain and premix/stem availability. Keep existing selection and full-orchestra override initially. Treat `ensembleStemIds` as evidence for leaf deduplication and require a product decision before making pins audible. |
| Does uninterrupted playback include opening audible demos and performance videos? | Transition between map and Inspector can leave the engine running. Existing context media pauses it to avoid competing audio and respects subsequent user intervention. Preserve that policy through the refactor until an explicit decision for simultaneous media. |
| Which overlays and hotspots constrain the persistent caption? | Use the navigation placement as the first target. Agree on a deterministic fallback order and which model/hotspot geometry is reserved, especially in portrait and short landscape. Avoid frame-by-frame feedback between caption fit and projection. Test late fonts, long titles, model readiness/errors and dialog focus. |
| Should the miniature receive input? | Today it is inert. Live activity does not require interaction. Leave Back as the semantic return, with miniature navigation as a separate decision. Decide how non-selected lights should appear while the miniature shows the full seating arrangement. |
| What state survives direct links, rapid reversals and different instruments? | Keep map selection, pins, transport and cache across display-mode changes. Preserve Inspector camera and part during interruption of the same handoff where possible. Specify how a completed exit and a different instrument reset local Inspector state and overlays. |
| What performance budget applies with two renderers visible? | Establish comparable warmed and cold hardware baselines with M-key diagnostics, audio scheduler counters and Inspector preparation timings. Compare Safari/Chromium, portrait/landscape, several instruments and Bluetooth/output latency where available. Hardware or GPU completion evidence remains missing for the live miniature. |
