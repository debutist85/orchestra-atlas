# Stage 0 · Incremental implementation roadmap

**Status** · Stages 0–4 are complete. [Stage 4.5](modular-architecture-stage-4.5.md) records the source reorganization before Inspector isolation. [Audit, ownership and contracts](modular-architecture-audit.md) contain the original inventory and baseline.

The order puts the headless audio boundary ahead of the live miniature, and Inspector readiness and overlay geometry ahead of the integrated transition. Keep the current standalone path as the working entry point at each checkpoint. The preview and legacy app provide reference behavior. Each stage should be independently reviewable and reversible.

## Baseline and release gates

- Record the current production route sequence, selected framing, timing, artwork and focus across orientation, deep links, rapid reversal and reduced motion. Review the existing browser recordings and reproduce representative cold and warmed routes on hardware before judging performance changes.
- Resolve or explicitly track the existing R2 URL and virtual-frame test failures before treating those suites as release gates. Verify expected behavior against `specs/orchestra-map.md` and the current authored assets. Keep fixture updates independent of extraction.
- Every stage runs build/type checks, lint and its targeted regressions. Confirm the standard entry still works on completion. Test fixtures can inject a clock or known profile without a production asset request. Browser tests should distinguish software-rendered functional results from hardware cadence. Keep the existing dev-only diagnostics and verify their exclusion from production entry points.

## 1 · Define the seams and consolidate route coordination

- **Scope and reuse.** Introduce shared semantic types and a catalog access boundary around the existing identity data. Start with `navigation-store.ts`, `navigation-path.ts`, `navigation-route.ts` and the `ProductionMap` location bridge. Move route/mode coordination behind one shell-facing adapter and keep the existing presentation callbacks. Route stays a projection of validated map selection. Avoid moving the entire catalog file tree in this stage.
- **Dependencies and ownership.** Shell owns route, mode, direct-link restore and focus intent. Map owns canonical selection and navigation rules. Preserve the store interfaces through adapters where needed by previews.
- **Acceptance.** Canonical and legacy URLs, query/hash, history push versus replace, invalid IDs, Back/Forward, direct Explore and ordinary map startup behave as before. Dev entry points still resolve.
- **Regression.** `tests/navigation-route.mjs`, `tests/navigation-path.mjs`, `tests/experience-mode.mjs` and the standalone transition browser case. Check subscription cleanup under Strict Mode and when mounting preview frames.

## 2 · Encapsulate the production Orchestra Map

- **Scope and reuse.** Wrap existing `OrchestraScene`, `frameMap`, protected fit, `bindIllustrations` and caption measurement behind the Map interface. Use one map-owned ensemble controller reusing `loadEnsemble`, `saveEnsemble`, `updateEnsemble` and miniature geometry. Adapt current pin surfaces to that controller. Keep the real panel in preview until the shell supplies its production slot. Avoid combining legacy and production composition formats.
- **Dependencies and ownership.** Stage 1. Map owns scene and image lifecycle, selection, pins and panel. Shell provides viewport intent. Keep the current static miniature and transition until later stages.
- **Acceptance.** Authored JSON and values, calibration persistence, mask layers, protected fit, click regions, camera and fade timing, and R2 asset selection match the established baseline. Pin/unpin updates all mounted map consumers of the session and survives navigation and reload.
- **Regression.** `test:map`, `test:map:gpu`, targeted composition browser flags for artwork, calibration, portrait/landscape, caption entry, hit regions and cadence. Check ensemble deduplication and storage compatibility, cache limits and aborted view teardown.

## 3 · Encapsulate the headless Audio Engine

- **Scope and reuse.** Keep `createListeningEngine`, `createChunkScheduler`, audio graph, `playbackPlan`, manifest parsing, AAC delivery and preview audition support. Separate route and lock policy from gain math in `audio-selection.ts`. Adapt the existing transport/load stores behind an engine-owned session with one runtime owner, preserving existing consumers temporarily. Move visual profile loading and fallback into the profile resource boundary while keeping visual response in the map adapter.
- **Dependencies and ownership.** Depends on Stage 1 and can be reviewed independently of map presentation work. Engine owns time, command ordering, scheduling and resources. Shell computes resolved selection and lock policy. No runtime engine import reaches map or React implementation.
- **Acceptance.** A headless fixture drives load, play, pause, seek and focus swaps without mounting UI. Time continues between paint frames. Existing fallback, muted/isolated preview, focus fades, bed continuity and missing-stem semantics remain intact. Disposal and reconnect release only owned timers/subscriptions/requests. Initialization applies the latest requested mix.
- **Regression.** `test:listening:runtime`, `tests/chunk-playback.mjs`, `tests/playback-plan.mjs` and `tests/activity-profile.mjs`. Exercise focus churn, stale decode, paused seek, denied resume and background scheduling without a browser render dependency.

## 4 · Connect playback controls and synchronized activity

- **Scope and reuse.** Adapt `PlaybackControls`, `FullOrchestraLock` and diagnostics to the shell-owned connection. Mount one persistent transport in the standalone app, report its reserved safe area explicitly and reuse `connectMapActivity` and `sampleBrightnessActivity` via the read-only reader. First match preview listening behavior. Introduce ensemble-driven playback only after its product rules are approved.
- **Dependencies and ownership.** Stages 2–3. Audio supplies status/epoch/clock/profile. Map consumes activity inside its existing rendering loop. Shell maps navigation and the lock to audio commands. Transport owns scrub and visual pulse presentation.
- **Acceptance.** One clock and one connected session drive the transport and full map. Pausing, seeking, focus swaps and profile fallback show the expected light state and release. Source onset sampling uses output compensation once and visual lead once. Footer reserves measurable space and remains accessible with the root, family and instrument layouts.
- **Regression.** Audio runtime, compact profile and liquid brightness tests. Add a deterministic reader test for startup, pause, seek, profile replacement and output latency. Browser-check keyboard scrubbing, first Play gesture, focus swaps and footer placement. Verify actual output alignment and Bluetooth behavior separately from fake-clock checks.

## 4.5 · Align repository structure with module ownership

- **Scope.** Relocate the map, headless audio engine and Atlas Inspector into explicit modules. Move development tools, playback presentation and state to their owners. Preserve assets and schemas.
- **Acceptance.** Public entry points, development routes, calibration, authored composition and asset pipeline references resolve after relocation. The integrated Stage 4 experience continues to work.
- **Regression.** Run the build, static dependency checks, focused module and asset-tool tests, and integrated browser checks. See the [migration report](modular-architecture-stage-4.5.md).

## 5 · Isolate the Atlas Instrument Inspector adapter

- **Scope and reuse.** Build on `src/lib/model-inspector` and `examples/model-inspector`. Scope `InstrumentModel`, `createInstrumentStage`, lighting, camera focus, marker projection, anatomy/hotspot state and Inspector debug to a session with measured exclusions and ready/error signals. Wrap the existing demonstration and performance media views with shell playback arbitration callbacks. Preserve credits and model records.
- **Dependencies and ownership.** Stage 1 and the playback command boundary from Stage 3. Inspector owns local camera, model and anatomy. Shell owns mode, Back ordering and orchestral playback policy.
- **Acceptance.** An Inspector consumer can mount an instrument by ID without map or orchestral audio implementations. Existing render, rotate, zoom, model preparation, hotspot focus and Back sequences still work. Late and failed loads cannot reveal or alter a replacement session. Demonstration close still respects explicit user transport changes.
- **Regression.** `test:spatial`, `tests/hotspots.mjs`, `tests/anatomy-store.mjs`, `tests/demo-playback-coordination.mjs`, standalone example build and browser walkthroughs of focused parts, model errors, retry and repeated instrument switches.

## 6 · Establish the persistent caption and information overlay

- **Scope and reuse.** Keep the typography, measurement and action surfaces in `CompositionContent` and the Inspector's spatial placement rules as geometry references. Separate a semantic caption view from map projection and Inspector typography. Use one active focusable caption and keep any transition clones inert. Wire the Map pin slot and Inspector info/performance actions. Put the instrument description in an accessible contextual overlay with explicit open/close and focus restoration.
- **Dependencies and ownership.** Stages 2 and 5. Caption view owns rendering and measurement. Shell owns overlay visibility, action context and the agreed exclusion policy. Map still solves authored navigation framing around the caption. Inspector reports bounds and hotspots.
- **Acceptance.** Navigation layout retains its title, actions and protected fit. In Explore the caption has the same instrument identity, preserves its previous position where space allows, hides pin and keeps information and available performance actions. Description opens on request. Each action has one active control for keyboard and screen-reader users.
- **Regression.** Caption placement/framing and spatial typography tests, portrait and landscape screenshot checks, long and multiline titles, fallback for unavailable models, collision cases, keyboard focus and Escape in overlays.

## Stage 10A · Personal Ensemble Listening

Brought forward after the persistent Tutti and Clear controls. The shell resolves Tutti, canonical ensemble membership, and Map navigation in that priority order. The existing engine extends focus plans to non-overlapping premixes and instrument stems on one transport. See the [checkpoint](personal-ensemble-listening.md) for catalog coverage, validation, and performance observations.

## 7 · Make miniature presentation live

- **Scope and reuse.** Build on `exploreLayout`, `setExperienceOverview`, `overviewBounds` and the current static transition. Split `setActive` responsibilities so an inert miniature can draw request-driven musical activity with a smaller render budget. Keep one map canvas, one scene and one activity reader. Recalculate layout on viewport/safe-area changes with explicit coordinate inputs.
- **Dependencies and ownership.** Stages 2 and 4. Map owns miniature rendering quality, visual emphasis and idle/wake rules. Shell requests the mode and uses the reported miniature rectangle for exclusions.
- **Acceptance.** Playback is visually synchronized at both map sizes. Pause, seek, reduced motion and hidden tabs obey current activity policy. Formations stay in bounds across rotation. Renderer resources stabilize after repeated transitions and no decorative work runs needlessly while the miniature is idle.
- **Regression.** Extend the standalone browser transition case with clock injection, portrait rotation and DPR tests. Verify sustained playback, processing while hidden, pause/wake and one renderer instance. Compare Chrome/Safari frame cadence, draw calls, render target dimensions and GPU cost with Inspector active.

## 8 · Coordinate the reversible handoff

- **Scope and reuse.** Move orchestration from the standalone `bindExploreTransition` and legacy `ExperienceMotion` roles into the shell transition phase. Reuse existing map camera pullback, timing, model readiness and cancellation. Add the rightward landscape and upward portrait ensemble exit. Keep the persistent caption positioned near its navigation anchor and let overlay availability follow mode. Avoid remounting map, transport or ensemble on a mode change.
- **Dependencies and ownership.** Stages 4–7. Shell owns choreography, focus, interruption and routing. Each module controls its own animation/render state and cleanup with explicit ready and settled signals.
- **Acceptance.** Enter, return, reverse mid-handoff, switch history targets, reopen and deep-link without stale selection or focus. Pin membership, listening state and playhead persist. Inspector readiness/error behavior stays predictable and navigation/Explore transitions leave playback uninterrupted. Reduced motion preserves the same final semantics and overlay state.
- **Regression.** Chrome and Safari walkthroughs, browser assertions for both directions and focus, cancellation during lazy import or model preparation, reduced-motion changes in transit, listening continuity and orientation change. Use delayed assets to exercise failure and recovery.

## 9 · Validate responsive composition and lifecycle together

- **Scope and reuse.** Tune only evidenced integration gaps using current composition and calibration tools. Verify intended model, hotspot, caption, miniature and footer clearances. Keep authored camera and artwork variants and review any requested change to them separately.
- **Dependencies and ownership.** Stage 8. Shell mediates shared safe areas and exclusion precedence. Map and Inspector retain their local projection systems. Each module documents disposal and contribution to frame work.
- **Acceptance.** Representative desktop, tablet and phone layouts remain operable through input, orientation, focus and reduced-motion changes. Compare cold and warm Safari/R2 delivery and hardware rendering baselines. Repeated Explore sessions, media closes and history traversal show stable resource use and no audio gaps caused by rendering. Record unverified device cases and unresolved product decisions.
- **Regression.** Build, lint, focused unit and browser suites, hardware Safari check for masked artwork and rapid reversals, manual touchscreen and keyboard review, and a repeated-navigation trace with live playback. Report measured scene submissions, image readiness, frame intervals, chunk underruns and memory where available.
