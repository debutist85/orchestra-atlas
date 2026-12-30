# Orchestra Atlas — Stage B1.1 Inspector preparation lifecycle audit

## Executive summary

- All 48 cache-verified cold entries reached Inspector readiness. The model import resolved a median **25.3 ms** after Explore acceptance. Stage initialization started **505.6 ms** after that resolution and lasted **39.2 ms**. The first call to fetch the GLB came **572.0 ms** after acceptance. The pre-stage interval accounted for a median 88.4% of acceptance-to-fetch time.
- The Map starts its outgoing animation and requests the hidden Inspector mount in the same call. The animation completion callback can delay the final reveal once a frame is ready. It has no role in starting the stage or the fetch. The nested React lazy boundaries and the post-commit model effect are on the critical path. React 19.3 has a 300 ms Suspense retry throttle, but B1 has no commit or scheduler events that attribute the observed interval to it.
- The longest frame gap in each of the 15 separate diagnostics overlaps stage initialization and, specifically, studio setup. No maximum gap overlaps a marked lazy import. The studio calls Three.js PMREM generation synchronously on the main thread. The recorded intervals measure elapsed time around those calls and leave GPU and driver contributions unquantified.
- The narrowest candidate for a subsequent experiment is to start the existing cache’s byte request on accepted Explore and let the existing Inspector session consume it. That could overlap transfer with lazy loading, renderer setup and the outgoing Map animation without shifting the visual readiness gate. First isolate the React wait and the studio cost in a small diagnostic run.

## Verified benchmark findings

I recalculated elapsed times by subtracting paired, request-scoped timestamps in each raw trial, then calculated medians and ranges before rounding to 0.1 ms. The primary file contains 48 ready records for 16 unique URLs in three randomized rounds, with a unique, chronologically ordered set of the six required marks per request. All 48 records carry verified asset identity, a fresh stage and a verified network transfer following an Inspector cache miss. The first-fetch endpoint below is the application mark immediately before `fetch(url)`. Browser request and response timing are recorded separately. [Primary trials](reports/stage-b1-model-benchmark/primary/trials.json) · [Comparative summary](reports/stage-b1-model-benchmark/comparative-summary.json) · [Environment](reports/stage-b1-model-benchmark/environment.json)

| Interval | Median (ms) | Observed range (ms) |
| --- | ---: | ---: |
| Explore acceptance → model-module:end | 25.3 | 21.2–37.9 |
| model-module:end → stage:start | 505.6 | 328.2–574.2 |
| stage:start → stage:end | 39.2 | 37.3–43.7 |
| stage:end → resource:request | 2.4 | 0.8–2.7 |
| resource:request → fetch:start | 0.0 | 0.0–0.1 |
| Explore acceptance → fetch:start | 572.0 | 404.3–639.2 |

The B1 screening headline of 571.9 ms measures acceptance to `resource:request`. Using the exact fetch mark gives 572.0 ms. Results describe scenario A on the B1 production build and local media proxy, with hardware-accelerated Chrome on Apple M1 Pro, 1200 × 800 at DPR 1, default motion, paused playback and no configured throttling. The benchmark records identify the revision as `9beb956` and flag the checkout as dirty. [B1 screening](3d-performance-screening.md) · [Benchmark infrastructure](3d-benchmark-infrastructure.md) · [Recorded build revision](reports/stage-b1-model-benchmark/build-revision.txt)

### Checks for associations

- Instrument identity shows substantial variation within the three repeats. Per-instrument medians span 445.5–568.8 ms and the median within-instrument range is 111.0 ms. Cello alone spans 328.2–574.2 ms, the full primary range. Asset bytes have Spearman ρ = −0.06. The model bytes have yet to be requested at this point, so GLB transfer and decode cannot explain the interval.
- The three round medians are 525.8, 488.9 and 496.6 ms. Spearman ρ is −0.19 for overall trial order, −0.13 for position within round and −0.15 for round. These values show little monotonic association in this sample.
- The Explore, Inspector and model import durations have medians of 7.7, 6.8 and 7.7 ms and rank correlations with the gap of −0.10, −0.09 and −0.17 respectively. Acceptance to model import resolution has ρ = −0.11. Acceptance timestamp relative to page time origin has ρ = +0.13, stage duration −0.10 and later GLB fetch-to-body time +0.09.
- These are descriptive checks on repeated observations. The trial set has three observations per instrument and holds browser, viewport, motion, playback and cache scenario fixed. It cannot establish an instrument effect independent of scheduling or estimate the effect of those fixed settings. The separate responsiveness run has a 572.2 ms median pre-stage wait (568.6–574.9 ms) under a different capture protocol. Keep the two distributions separate.

## Production lifecycle and milestone placement

```mermaid
sequenceDiagram
    participant App as Caption / experience store
    participant Map as Production Map / GSAP
    participant React as React lazy boundaries
    participant Stage as InstrumentModel / Inspector session
    participant Resource as URL cache / GLB fetch
    App->>App: Guard selection, mark explore:accepted, set explore mode
    App->>Map: Route subscriber opens experience
    Map->>Map: Hide Inspector, begin outgoing Map preparation
    Map->>React: Set experience slot immediately
    React->>React: ExploreScreen → InstrumentInspector → InstrumentModel imports
    Note over React: model-module:end marks promise resolution
    React->>Stage: Commit model host and run passive effect
    Stage->>Stage: stage:start → renderer → studio → stage:end
    Stage->>Resource: resource:request → cache lookup
    Resource->>Resource: On miss, fetch:start → fetch(url)
    Resource-->>Stage: Body → parse → cloned instance
    Stage->>Stage: Attach, configure, prepare textures, compile, render
    Stage-->>Map: First nonzero-size model render, public:ready
    Map->>Map: Reveal after outgoing preparation if still active
    Map->>Map: Settle reveal, pause Map drawing, enable Inspector interaction
```

| Milestone or dependency | Source |
| --- | --- |
| Explore action, guard and acceptance | Caption action calls the Map’s instrument action. The production wrapper captures the caption position and forwards the request. The store checks availability, starts observation and sets Explore mode. The observer stamps acceptance with `performance.now()` before the state update. [Caption](src/components/instrument-caption/InstrumentCaption.tsx#L99) · [Map action](src/modules/orchestra-map/CompositionContent.tsx#L54) · [Production wrapper](src/app/ProductionExperience.tsx#L183) · [Store](src/app/routing/experience-store.ts#L25) · [Observer](src/shared/utilities/model-observation.ts#L22) |
| Route, transition kick-off and mount request | The production route subscriber calls `view.experience`. The Map calls `transition.prepare` and immediately calls `setExperience`. A populated experience slot renders the Explorer regardless of tween progress. [Route](src/app/routing/navigation-route.ts#L88) · [Map handoff](src/modules/orchestra-map/mount-production-map.ts#L164) · [Map slot](src/modules/orchestra-map/ProductionMap.tsx#L150) |
| Three import marks | Each lazy loader emits `*-module:start` before its dynamic import and `*-module:end` inside the resolution handler. Each has a Suspense boundary. The model branch requires a model URL. The observer keeps the first mark of each name per request, so repeated lazy attempts are invisible. [ExploreScreen loader](src/app/ProductionExperience.tsx#L48) · [Inspector loader](src/app/transitions/ExploreScreen.tsx#L10) · [Inspector boundary](src/app/transitions/ExploreScreen.tsx#L86) · [Model loader](src/modules/instrument-inspector/InstrumentExplore.tsx#L31) · [Model boundary](src/modules/instrument-inspector/InstrumentExplore.tsx#L57) · [Observer](src/shared/utilities/model-observation.ts#L29) |
| `stage:start`, constructor subphases, `stage:end` | `InstrumentModel` enters a passive `useEffect`, verifies its host and brackets `createInstrumentStage`. The generic stage brackets renderer construction and extension probes. Atlas brackets its environment and lighting setup separately. [Model effect](src/modules/instrument-inspector/rendering/InstrumentModel.tsx#L137) · [Generic constructor](src/lib/model-inspector/inspection-stage.ts#L25) · [Studio callback](src/modules/instrument-inspector/scene/instrument-stage.ts#L24) |
| `resource:request`, `resource:lookup`, `fetch:start` | The same effect wires the model UI and calls `stage.loadModel`. The wrapper forwards to the session, which invalidates the previous load, starts preparation and publishes loading. The session marks request before awaiting instantiation. Cache lookup and the miss-path call to `fetch` execute before the first suspension in instantiation. [Effect call site](src/modules/instrument-inspector/rendering/InstrumentModel.tsx#L960) · [Generic facade](src/lib/model-inspector/model-inspector.ts#L52) · [Session](src/lib/model-inspector/model-session.ts#L49) · [Resource cache](src/lib/model-inspector/model-resource.ts#L20) |
| `frame:ready`, `public:ready`, `reveal:start`, `reveal:settled` | The session waits for a successful model render with positive width and height after texture and shader preparation. Inspector reports its first frame and the Map checks that the handoff is current. The Map emits public ready and reveal start immediately before requesting the GSAP reveal. If outgoing preparation is still active, the actual reveal waits for that tween. Settle is marked by the completion callback. [Session readiness](src/lib/model-inspector/model-session.ts#L68) · [Inspector callback](src/modules/instrument-inspector/InstrumentInspector.tsx#L38) · [Map handoff](src/modules/orchestra-map/mount-production-map.ts#L174) · [GSAP transition](src/modules/orchestra-map/explore-transition.ts#L85) |

The slot condition is selection state. The inner model condition is the presence of a URL and resolution of its lazy component. The settled flag reaches the Inspector as `presented` for presentation, layout and focus. The model effect is mounted independently of that flag. Its setup schedules certain UI hints and layout work with timers or rAF, then reaches `loadModel` in the same effect without waiting for those callbacks. Texture and shader yielding happens later, after the body has been fetched and parsed. [ExploreScreen](src/app/transitions/ExploreScreen.tsx#L72) · [InstrumentInspector](src/modules/instrument-inspector/InstrumentInspector.tsx#L20) · [InstrumentModel](src/modules/instrument-inspector/rendering/InstrumentModel.tsx#L137) · [Texture and shader preparation](src/lib/model-inspector/prepare-model.ts#L12)

### What explains the pre-stage wait

**Source-verified.** There is no application timer, frame callback, stage activation gate or GSAP completion gate between the experience slot update and the model effect. The tween runs concurrently with lazy mounting. The last import mark records the resolution handler before React commits the host. The interval ends inside a passive effect, so it includes any remaining React retries, render and commit work, browser task scheduling and delay before effect entry. The first recorded import resolution can precede a later lazy retry because the observer deduplicates marks. Consequently B1 isolates a lifecycle interval but does not decompose it.

**Leading hypothesis.** React’s documented Suspense behavior includes a 300 ms reveal throttle. The installed React DOM 19.3.0 production code updates `globalMostRecentFallbackTime` in Suspense commit handling, and the retry-only branch schedules the remaining portion of that window when its lane and pending-work conditions allow it. Multiple nested boundaries make repeated or overlapping retry waits plausible. The measured 328–574 ms range provides no evidence of a single fixed 500 ms timer. It also cannot identify the retry lanes, the number of waits, or the share spent in browser task scheduling or passive effects. The archived B1 production bundle also contains the 300 ms throttle branch. The precise root cause remains unresolved. [React Suspense](https://react.dev/reference/react/Suspense) · Installed `react-dom-client.production.js` at lines 10811, 12184–12216 and 13346.

### Intentional transition timing

The source already implements the requested ordering. Acceptance starts the outgoing Map preparation and hidden Inspector mount. The Map scene remains available while pending and is deactivated at reveal settle. The Map’s artwork and controls change presentation during preparation, including the 320 ms ensemble tween, artwork fading and inert input. The first prepared model frame unlocks the Inspector reveal. Readiness here means the renderer returned from rendering a configured model at a nonzero size after texture and shader preparation. The record has no compositor presentation or GPU completion timestamp. The intended dependency is readiness before reveal, with a separate wait for the outgoing tween if readiness wins that race. Fetch and stage startup can move earlier without changing either dependency. [Transition](src/modules/orchestra-map/explore-transition.ts#L64) · [Caption timing](src/components/instrument-caption/caption-motion.ts#L4) · [Pending artwork](src/modules/orchestra-map/production-map.css#L85) · [Model readiness](src/lib/model-inspector/model-session.ts#L68)

## Stage initialization and responsiveness

I recomputed each maximum as the largest difference between consecutive recorded rAF timestamps and intersected its time window with the milestone intervals. The median per-trial frame interval was 8.3 ms throughout. The median maximum was **42.3 ms** (40.9–50.1 ms), with one maximum strictly above 50 ms and zero reported Long Task entries. Every maximum intersects stage and studio, 14 intersect renderer construction, three extend into the post-import pre-stage interval and ten extend into the fetch-start-to-body interval. Zero intersect the three recorded import intervals. Fetch overlap at the trailing edge establishes temporal overlap with transfer initiation only. [Responsiveness trials](reports/stage-b1-model-benchmark/responsiveness/trials.json) · [Responsiveness summary](reports/stage-b1-model-benchmark/responsiveness-summary.json)

| Measured subphase | Primary median and range (ms) | Diagnostic median and range (ms) |
| --- | --- | --- |
| Stage | 39.2 (37.3–43.7) | 43.4 (40.3–46.2) |
| Renderer | 5.3 (4.8–5.9) | 7.1 (5.1–8.8) |
| Studio | 32.7 (31.2–37.0) | 34.5 (32.7–38.0) |

- **Renderer.** The synchronous constructor creates the canvas and obtains a WebGL context, initializes WebGL state, capabilities and caches, then the marks include explicit extension probes. Canvas attachment, renderer settings, camera, scene and controls also run within the stage setup. The renderer bracket does not isolate a browser or driver operation. [Generic stage](src/lib/model-inspector/inspection-stage.ts#L25) · Installed Three.js r186 `WebGLRenderer.js` at lines 372–442.
- **Studio.** Atlas builds a `RoomEnvironment`, runs `PMREMGenerator.fromScene(room, 0.04)`, disposes the temporary room and generator, assigns the returned texture and configures lighting. Three.js allocates render targets, captures six scene faces, applies a blur for the supplied sigma and renders the PMREM filter passes before returning. Those calls synchronously create JavaScript objects and submit GL commands. Initial render passes can also allocate GL storage and initialize shader programs. The bracket combines all of that with room construction, disposal and final light setup. Asset shader precompilation occurs later. [Studio environment](src/modules/instrument-inspector/scene/instrument-lighting.ts#L52) · [Studio setup](src/modules/instrument-inspector/scene/instrument-stage.ts#L24) · [Three.js PMREM documentation](https://threejs.org/docs/pages/PMREMGenerator.html) · Installed Three.js r186 `PMREMGenerator.js` at lines 107–134, 286, 332 and 488.
- **Interpretation.** The synchronous studio scope is the most consistent measured overlap and the largest measured part of stage creation. rAF timestamp gaps describe callback cadence. They cannot partition JavaScript execution, WebGL validation, driver blocking, asynchronous GPU execution, style/layout or compositor scheduling. Long Tasks use a separate threshold and timing source, so a 50.1 ms frame gap can coexist with zero Long Task entries. Playback was paused, so the diagnostics do not establish impact on active audio.

## Preparation concurrency

The app should continue to own the accepted Explore intent and visual transition. The generic Inspector should continue to own resource acquisition, decoding and renderer-bound preparation. The URL is available at acceptance through the instrument catalogue. Today the cache module imports Three.js and GLTFLoader, so pulling that module into the acceptance path as-is risks loading the Inspector dependency graph on the Map. An isolated byte-acquisition entry point inside the existing cache is the smallest boundary to test. [Experience store](src/app/routing/experience-store.ts#L25) · [Resource cache](src/lib/model-inspector/model-resource.ts#L1) · [Generic Inspector contract](specs/model-inspector.md)

| Option | Dependency and expected effect | Trade-offs |
| --- | --- | --- |
| Earlier cache lookup | Use the canonical model URL at accepted Explore. A reused pending or decoded entry can be handed to the session. Lookup alone has almost no measured latency benefit on cold entry. Its value is selecting the existing promise before deciding to start I/O. | Early lookup can change LRU recency on a cancelled intent. Avoid cloning or promoting entries based on speculative navigation. Lookup itself requires no decoder and has negligible CPU cost. KTX2 decoded reuse would need compatible capability information if decoder output can differ. |
| Earlier cold GLB fetch | On miss, start the cache’s byte promise at acceptance and have `loadModel` consume it. The measured 572.0 ms median is the current headroom for moving request initiation, subject to browser dispatch and shared bandwidth. | Transfer can outlive a dismissed request. A byte-only entry needs failure eviction and rejection handling even if no consumer attaches. Account for transient bytes, maintain the cache bound and verify one fetch on rapid re-entry. Fetch is format-independent. |
| Fetch alongside lazy modules | Start the byte request while the existing dynamic imports are pending. It can cover both import and post-resolution time. Preserve code splitting by keeping acceptance independent of Three.js and the parser. | GLB bytes can compete with script, CSS and audio transfers. Compare production resource timing and audio responsiveness before assigning request priority. Avoid parsing during module evaluation by default. Meshopt decoder loading could later overlap transfer independently. |
| Fetch alongside renderer and studio | Start bytes before the renderer constructor and consume via the same Inspector session. Network I/O can continue while the main thread builds the stage. | The synchronous stage still occupies the main thread. If the body arrives first it needs temporary memory. Keep the existing generation guard before attach and avoid waiting for a renderer to start the transfer. KTX2 support detection would still use renderer capabilities before selecting a transcode target. |
| Prepare while the outgoing Map animates | Hidden mounting and the ready gate already allow it. Move byte acquisition first. Consider earlier parse only once the profile shows useful overlap and acceptable frame/input behavior. | CPU decode or image work may collide with the Map ticker, playback UI and audio work. Retaining both live scenes or a parsed scene before attachment extends peak resource overlap. Preserve staleness checks through decode, upload and ready callbacks. Meshopt WASM and KTX2 worker activity can still contend for CPU, memory and bandwidth. |
| Initialize renderer earlier | Requires the stage code and an owned canvas or host, with size and disposal handled explicitly. Earlier creation can make capabilities available for KTX2 sooner and move setup into the transfer window. | It moves synchronous context and studio work into the outgoing animation and extends concurrent Map and Inspector context lifetime. Earlier GPU allocation can raise peak memory and disrupt Map frames or main-thread audio control. Close or replacement must dispose the same context and its targets promptly. Meshopt does not require the renderer. Test this separately only if renderer timing remains consequential after earlier transfer. |

The existing decoded cache holds two URL entries, shares the in-flight and decoded promises and clones per consumer. Session generation and Map handoff IDs protect against stale attachment and reveal. Current fetches have no abort signal. A future earlier-start experiment can retain the existing bounded finish-and-reuse behavior and measure wasted bytes after cancellation. If it needs abort semantics, abort only when a shared acquisition has no remaining consumer. Check exit, selection change, re-entry during a pending transfer, network failure and stage failure. The byte promise should have a single owner and settlement path so that unused failures cannot leave a poisoned entry or produce unhandled rejections. Renderer, textures and environment targets stay owned by the active stage. Future Meshopt or KTX2 setup belongs in the existing loader and stage path. [Cache](src/lib/model-inspector/model-resource.ts#L10) · [Generation and disposal](src/lib/model-inspector/model-session.ts#L30) · [Map handoff](src/modules/orchestra-map/mount-production-map.ts#L174) · [Studio cleanup](src/modules/instrument-inspector/scene/instrument-stage.ts#L36)

## Targeted diagnostics and implications for B2

1. **Split import resolution, commit and effect entry.** For a short production-build pilot, add opt-in request-scoped marks for Map slot request, preparation start and completion, and the actual reveal timeline start. Add layout-effect commit marks for ExploreScreen and Inspector, a model host commit mark and an effect entry mark at the first line of the model effect. Keep import attempt IDs if the lazy factory runs again. Capture a bounded Chrome trace with task, timer and User Timing events. Inspect whether idle-looking intervals align with Suspense timeout scheduling and React commits. If the production trace cannot identify retry lanes, use an isolated profiling or locally instrumented React build for attribution and keep its absolute timing separate from B1. Test the same small set with normal and reduced motion and with cold and warm code while holding GLB caching independently controlled. A commit near timeout expiry followed immediately by the effect supports the retry hypothesis. A fast commit and late effect shifts investigation to effect and browser scheduling.
2. **Isolate studio work.** Add paired marks around room construction, `fromScene` and temporary-resource disposal within the existing studio bracket. Compare stage and outgoing Map frame gaps in separate diagnostic runs. Keep CPU wall time and any GPU diagnostics separately labeled. Optional GPU queries must be nonblocking and browser support verified, with any disjoint samples discarded. Use a short window spanning acceptance through the first model frame and retain actual reveal timing so any shifted stall remains visible.
3. **Run one paired acquisition experiment after attribution.** Start one cache-owned byte request on accepted Explore and keep stage mount, parser, texture scheduling and readiness unchanged in the experiment. Use two or three contrasting GLBs, including one with variable pre-stage timing and one with a comparatively heavy body. Compare acceptance-to-fetch, fetch-to-body, acceptance-to-ready, actual reveal start and settle, worst Map frame gaps, duplicate transfers, cleanup and playback controls under both paused and active audio. Include a cancel/re-enter run. Separately test renderer timing or module preloading only when the pilot identifies enough remaining cost, so changes in request timing and scheduling remain attributable.
4. **Preserve B1 as the reference for B2.** Record build identity, asset pins, cache scenario, observer mode, renderer backend, motion and playback with each run. Keep primary timing separate from responsiveness and profiler traces. If the preparation lifecycle changes, take a fresh paired baseline before comparing asset variants, and report transfer, readiness and actual reveal separately. Spot-check a second browser, particularly Safari, and a constrained device before generalizing the Chrome scheduling result. Retain the audited acceptance-to-fetch interval so asset improvements are distinguishable from shared lifecycle changes.

## Individual samples

### Primary cold-entry samples

Values are milliseconds. Row number is the record’s position in the primary trial file. A is acceptance, M is model import end, S is stage start, E is stage end, R is resource request and F is the application fetch mark. [Source records](reports/stage-b1-model-benchmark/primary/trials.json)

| # | Target | Round | A → M | M → S | S → E | E → R | R → F | A → F |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | woodwinds/clarinet | 1 | 29.8 | 527.3 | 39.8 | 2.3 | 0.1 | 599.3 |
| 2 | percussion/unpitched-percussion | 1 | 27.1 | 566.1 | 43.7 | 2.0 | 0.0 | 638.9 |
| 3 | other/piano | 1 | 23.7 | 524.2 | 37.8 | 2.6 | 0.0 | 588.3 |
| 4 | woodwinds/flute | 1 | 25.2 | 463.3 | 42.4 | 2.5 | 0.0 | 533.4 |
| 5 | brass/trumpet | 1 | 24.0 | 573.0 | 39.0 | 0.9 | 0.1 | 637.0 |
| 6 | strings/violin | 1 | 28.3 | 520.9 | 41.3 | 2.7 | 0.0 | 593.2 |
| 7 | brass/horn | 1 | 24.7 | 570.3 | 39.1 | 2.3 | 0.1 | 636.5 |
| 8 | brass/tuba | 1 | 26.4 | 545.0 | 39.8 | 2.4 | 0.0 | 613.6 |
| 9 | percussion/pitched-percussion | 1 | 28.6 | 564.7 | 39.3 | 2.2 | 0.1 | 634.9 |
| 10 | strings/contrabass | 1 | 24.1 | 573.4 | 39.3 | 2.3 | 0.1 | 639.2 |
| 11 | woodwinds/oboe | 1 | 25.6 | 441.5 | 43.0 | 2.5 | 0.0 | 512.6 |
| 12 | woodwinds/bassoon | 1 | 27.8 | 377.1 | 38.4 | 2.4 | 0.0 | 445.7 |
| 13 | percussion/timpani | 1 | 25.1 | 517.3 | 39.2 | 2.5 | 0.0 | 584.1 |
| 14 | other/harp | 1 | 22.4 | 504.8 | 39.2 | 2.3 | 0.0 | 568.7 |
| 15 | strings/cello | 1 | 29.1 | 564.6 | 39.2 | 2.1 | 0.0 | 635.0 |
| 16 | brass/trombone | 1 | 28.8 | 337.2 | 38.6 | 2.6 | 0.1 | 407.3 |
| 17 | percussion/timpani | 2 | 23.0 | 459.7 | 38.6 | 2.6 | 0.1 | 524.0 |
| 18 | brass/trombone | 2 | 26.5 | 470.8 | 39.2 | 2.4 | 0.1 | 539.0 |
| 19 | brass/trumpet | 2 | 27.0 | 535.7 | 38.7 | 2.4 | 0.0 | 603.8 |
| 20 | brass/horn | 2 | 29.2 | 440.8 | 40.4 | 2.5 | 0.1 | 513.0 |
| 21 | other/piano | 2 | 27.7 | 492.3 | 40.1 | 2.2 | 0.0 | 562.3 |
| 22 | percussion/pitched-percussion | 2 | 37.9 | 430.9 | 38.6 | 2.3 | 0.0 | 509.7 |
| 23 | strings/violin | 2 | 25.4 | 550.5 | 39.8 | 2.3 | 0.0 | 618.0 |
| 24 | woodwinds/bassoon | 2 | 37.5 | 445.5 | 39.9 | 2.4 | 0.1 | 525.4 |
| 25 | brass/tuba | 2 | 24.3 | 428.0 | 41.4 | 2.5 | 0.1 | 496.3 |
| 26 | strings/cello | 2 | 33.2 | 328.2 | 40.4 | 2.4 | 0.1 | 404.3 |
| 27 | other/harp | 2 | 27.0 | 566.7 | 40.1 | 2.2 | 0.0 | 636.0 |
| 28 | woodwinds/clarinet | 2 | 35.1 | 497.7 | 39.3 | 2.4 | 0.0 | 574.5 |
| 29 | percussion/unpitched-percussion | 2 | 29.7 | 567.0 | 39.3 | 0.8 | 0.1 | 636.9 |
| 30 | strings/contrabass | 2 | 28.5 | 564.7 | 40.1 | 1.9 | 0.0 | 635.2 |
| 31 | woodwinds/oboe | 2 | 24.3 | 485.6 | 37.3 | 2.6 | 0.0 | 549.8 |
| 32 | woodwinds/flute | 2 | 26.1 | 566.4 | 37.8 | 2.0 | 0.0 | 632.3 |
| 33 | woodwinds/bassoon | 3 | 21.2 | 556.1 | 38.4 | 2.5 | 0.0 | 618.2 |
| 34 | woodwinds/clarinet | 3 | 26.7 | 502.0 | 38.2 | 2.5 | 0.0 | 569.4 |
| 35 | strings/contrabass | 3 | 23.7 | 568.8 | 37.4 | 2.1 | 0.0 | 632.0 |
| 36 | brass/trumpet | 3 | 22.9 | 527.8 | 38.7 | 2.5 | 0.1 | 592.0 |
| 37 | percussion/timpani | 3 | 23.1 | 529.1 | 38.9 | 2.4 | 0.1 | 593.6 |
| 38 | woodwinds/flute | 3 | 23.2 | 546.4 | 38.3 | 2.2 | 0.1 | 610.2 |
| 39 | strings/violin | 3 | 22.5 | 445.6 | 42.3 | 2.4 | 0.1 | 512.9 |
| 40 | percussion/unpitched-percussion | 3 | 22.0 | 418.6 | 41.6 | 2.4 | 0.0 | 484.6 |
| 41 | strings/cello | 3 | 22.6 | 574.2 | 38.5 | 2.2 | 0.1 | 637.6 |
| 42 | percussion/pitched-percussion | 3 | 23.2 | 491.2 | 38.6 | 2.5 | 0.0 | 555.5 |
| 43 | other/harp | 3 | 27.1 | 420.1 | 38.6 | 2.5 | 0.1 | 488.4 |
| 44 | woodwinds/oboe | 3 | 22.9 | 475.9 | 38.5 | 2.3 | 0.1 | 539.7 |
| 45 | brass/tuba | 3 | 24.4 | 446.4 | 37.9 | 2.7 | 0.0 | 511.4 |
| 46 | other/piano | 3 | 23.9 | 438.4 | 38.5 | 2.3 | 0.0 | 503.1 |
| 47 | brass/trombone | 3 | 21.4 | 479.9 | 38.6 | 2.6 | 0.0 | 542.5 |
| 48 | brass/horn | 3 | 22.5 | 506.4 | 38.0 | 2.5 | 0.1 | 569.5 |

### Responsiveness diagnostic samples

Frame window timestamps use the page time origin. Every window intersects stage and studio. The final column lists intersections outside stage. The pre-stage portion follows the model import’s end, and fetch refers to the fetch-start-to-body span. [Source records](reports/stage-b1-model-benchmark/responsiveness/trials.json)

| Target | Round | Max gap (ms) | From (ms) | To (ms) | Stage duration (ms) | Other intersections |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| woodwinds/bassoon | 1 | 41.4 | 1901.7 | 1943.1 | 41.3 | Fetch |
| strings/violin | 1 | 42.3 | 1904.5 | 1946.8 | 41.1 | Pre-stage |
| woodwinds/clarinet | 1 | 40.9 | 1906.1 | 1947.0 | 40.8 | Fetch |
| woodwinds/flute | 1 | 40.9 | 1916.3 | 1957.2 | 41.8 | Fetch |
| brass/trombone | 1 | 50.1 | 1912.5 | 1962.6 | 45.3 | Fetch |
| woodwinds/clarinet | 2 | 41.7 | 1930.5 | 1972.2 | 43.4 | Fetch |
| woodwinds/bassoon | 2 | 40.9 | 1921.7 | 1962.6 | 44.5 | — |
| woodwinds/flute | 2 | 49.4 | 1966.6 | 2016.0 | 46.2 | Fetch |
| strings/violin | 2 | 49.5 | 2008.4 | 2057.9 | 46.1 | Fetch |
| brass/trombone | 2 | 49.7 | 1909.9 | 1959.6 | 44.8 | Pre-stage |
| woodwinds/bassoon | 3 | 49.6 | 1951.1 | 2000.7 | 43.6 | Fetch |
| strings/violin | 3 | 41.9 | 1931.4 | 1973.3 | 43.5 | — |
| woodwinds/flute | 3 | 50.0 | 1928.2 | 1978.2 | 42.3 | Pre-stage, Fetch |
| woodwinds/clarinet | 3 | 49.3 | 1937.6 | 1986.9 | 42.6 | Fetch |
| brass/trombone | 3 | 41.4 | 1947.5 | 1988.9 | 40.3 | — |
