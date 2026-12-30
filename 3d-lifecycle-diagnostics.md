# Orchestra Atlas — Stage B1.2 targeted lifecycle diagnostics

## Executive summary

- The delay accumulates **before the model host commits**. With fully cold code and normal motion, the first model import resolution preceded host commit by **524.9 ms** median. The passive effect began **0.4 ms** after host commit. Reduced motion did not remove the wait. Warming the Inspector code reduced acceptance-to-fetch from **600.1 ms to 335.3 ms**, while leaving a **299.0 ms** median between Inspector and model host commits.
- The warm production trace shows a **292 ms single-shot timer** firing immediately before the model host commit, and the cold trace captures hundreds of timers installed and cancelled during repeated model lazy attempts. Together with the shipped React scheduler code, the evidence strongly supports Suspense retry throttling. The trace lacks a JavaScript stack for timer installation and a record of retry lanes, so the exact contribution of each scheduling path on cold entry remains unresolved.
- **`PMREMGenerator.fromScene` accounts for 34.6 ms** median of the **35.8 ms** cold normal-motion studio scope and overlaps the longest frame gap in 25 of the 27 trials. These are elapsed wall times around synchronous Three.js API calls.
- Start with **one stable Inspector feature-level lazy boundary**. It addresses the measured wait and repeated lazy attempts independently of GLB transfer and studio work. This checkpoint adds diagnostics only.

## Protocol and milestone definitions

This checkpoint follows the B1 primary screening and B1.1 source audit. The instrumentation adds opt-in observations to the existing request timeline. The application still controls selection, mounting, model cache requests, renderer construction and GSAP transitions through the same paths. [B1 screening](3d-performance-screening.md) · [B1.1 audit](3d-preparation-lifecycle-audit.md) · [Benchmark infrastructure](3d-benchmark-infrastructure.md)

| Marks | Meaning |
| --- | --- |
| `map-preparation:start/end` | First GSAP tween activity and completion callback. Reduced motion brackets the synchronous pose assignment with `animated: false`. |
| `experience-slot:request` | Immediately before the Map requests the React slot state update. |
| `explore-module`, `inspector-module`, `model-module` | Start before invoking the import and end inside its successful promise handler. Diagnostic attempt IDs pair every invocation and resolution, including repeated calls for an already fetched module. |
| `explore-screen:commit`, `inspector:commit`, `model-host:commit` | Mount layout-effect callbacks. Within a common commit, React can fire the descendant callback first. Signed intervals near zero therefore denote one observed commit. |
| `model-effect:entry`, `stage:start/end` | First line of the passive effect, then existing stage constructor boundaries. The host check and local setup precede the stage mark. |
| `reveal:start`, `reveal-animation:start/end`, `reveal:settled` | Existing request on public readiness, actual GSAP start and completion, then application settlement. Reduced motion brackets the immediate reveal pose and marks it as unanimated. |
| `studio-generator`, `studio-room`, `studio-pmrem`, `studio-disposal`, `studio-assignment`, `studio-lights` | Paired elapsed wall-time boundaries around construction, environment capture/filtering, temporary resource disposal, assignment and final lighting settings/additions. |

The browser observer retains all lifecycle attempts only when explicitly enabled. Ordinary timing captures use an in-memory timeline and rAF timestamps. Trace captures additionally forward the app marks to User Timing, and capture Chromium task and timer events from just before Explore through reveal settlement. Both stop at the request terminal event. This protocol does not add GPU fences or readbacks. Stage readiness continues to mean a submitted first model frame after texture/shader preparation. It does not report display presentation or GPU completion. [Observation](src/shared/utilities/model-observation.ts) · [Map transitions](src/modules/orchestra-map/explore-transition.ts) · [Browser observer](tests/model-benchmark-observer.js) · [Runner](tests/model-performance-browser.mjs)

A and B start from a new Chromium process, profile and production Map document for each attempt. C starts the same way, explores Violin first, verifies Inspector disposal on return and then explores the target in that same document. C corresponds to runner scenario B. Measure Clarinet, Flute and Trombone at 1200 × 800, DPR 1 and paused playback, without configured throttling. Preflight compared each proxied GLB body hash, byte length and ETag against the B1 pins. Each measured target load checks for a new stage, cache miss, fresh parse, one actual network transfer and no prior request for that URL. C leaves module evaluation, browser-level warm-up and any driver state from the primer available. It tests that the target GLB, decoded scene and stage are fresh, and cannot isolate code reuse from all other process warm-up. [Preflight](reports/stage-b12-lifecycle/preflight.json) · [Reproduction](reports/stage-b12-lifecycle/reproduce.sh) · [Build log](reports/stage-b12-lifecycle/build.log)

## Timing results

Each condition has nine valid trials, with three independent attempts per instrument. Tables show median (observed range) in milliseconds. One initial C Trombone trial timed out after the Violin primer was disposed and before a target request was accepted. Its record is retained and a fresh independent attempt fills the third Trombone slot. The two trace trials are outside these statistics. [A cold raw records](reports/stage-b12-lifecycle/A-cold/trials.json) · [B reduced raw records](reports/stage-b12-lifecycle/B-reduced/trials.json) · [C warm raw records](reports/stage-b12-lifecycle/C-warm-code/trials.json) · [Replacement](reports/stage-b12-lifecycle/C-warm-code-replacement/trials.json) · [All derived metrics](reports/stage-b12-lifecycle/metrics.txt) · [Summary calculator and verification](reports/stage-b12-lifecycle/summarize.mjs)

| Metric | A cold | B reduced | C code warm |
| --- | ---: | ---: | ---: |
| Accept → first model resolve | 26.7 (23.3–37.8) | 21.5 (19.0–31.3) | 7.9 (6.4–9.3) |
| Explore resolve → commit | 286.6 (283.1–290.2) | 288.7 (279.8–299.0) | — |
| Inspector resolve → commit | 278.8 (277.1–283.5) | 283.4 (272.9–293.4) | — |
| First model resolve → host commit | 524.9 (439.1–568.3) | 556.3 (453.4–574.3) | 294.2 (292.7–296.6) |
| Last model resolve before host → host commit | 251.6 (171.2–294.1) | 266.2 (166.2–303.7) | 294.2 (292.7–296.6) |
| Explore commit → Inspector commit | -0.1 (-0.2–0.0) | -0.1 (-0.2–0.0) | 0.0 (-0.1–0.0) |
| Inspector commit → model host commit | 254.2 (172.0–296.9) | 270.8 (167.8–305.4) | 299.0 (298.0–300.1) |
| Model host commit → passive effect | 0.4 (0.3–0.5) | 0.4 (0.3–0.5) | 0.0 (0.0–0.1) |
| Passive effect → stage | 0.0 (0.0–0.0) | 0.0 (0.0–0.0) | 0.0 (0.0–0.0) |
| First model resolve → stage | 525.3 (439.4–568.7) | 556.6 (453.7–574.7) | 294.3 (292.8–296.6) |
| Accept → fetch | 600.1 (514.3–637.1) | 619.4 (516.4–645.8) | 335.3 (333.4–341.4) |
| Accept → ready | 1837.2 (977.5–2926.0) | 1925.1 (946.0–2934.7) | 1669.9 (731.7–3084.5) |
| Map preparation | 314.4 (312.4–315.5) | 0.6 (0.5–0.7) | 329.2 (327.3–336.2) |
| Reveal request → actual start | 5.3 (2.8–7.6) | 0.9 (0.8–0.9) | 6.2 (2.0–7.3) |
| Actual reveal | 832.5 (829.6–833.8) | 0.8 (0.7–0.9) | 833.5 (830.3–834.6) |

Reduced motion collapsed both GSAP spans and left the pre-stage wait intact. The difference between the two cold medians is descriptive with overlapping ranges and sequential groups. The warm run retained no new ExploreScreen or InstrumentInspector import events because it reused evaluated code and their existing lazy definitions. It still recorded one new model lazy invocation per entry. Cold ExploreScreen and Inspector layout effects ran in the same commit at about 296 ms after acceptance in normal motion. The model host committed substantially later. The negative sub-millisecond parent interval reflects layout-effect callback order.

### What the production traces establish

Both traces use Clarinet on hardware-accelerated Chromium, with the same production build as the timing runs. Times below are relative to accepted Explore. Timer IDs refer to the traced renderer thread. [Cold trace](reports/stage-b12-lifecycle/trace-cold/A-woodwinds-clarinet-1.trace.json.gz) · [Warm trace](reports/stage-b12-lifecycle/trace-warm/B-woodwinds-clarinet-1.trace.json.gz) · [Cold trace trial](reports/stage-b12-lifecycle/trace-cold/trials.json) · [Warm trace trial](reports/stage-b12-lifecycle/trace-warm/trials.json)

- **Cold.** First model import resolved at 28.6 ms. The two parent commits occurred at 296.9–297.0 ms. The last of 876 model import resolutions occurred at 299.1 ms and the host committed at 481.1 ms. The renderer thread installed and removed 481 single-shot timers before stage start, with requested timeouts from 118 to 295 ms, and none fired in that interval. One timer installed at 300.2 ms requested a further 292 ms, yet the host committed earlier. The cold trace points to repeated retries and commits made runnable through other tasks, including a main-bundle microtask around 479.8 ms in which the host committed. It provides evidence against explaining the cold result as two simply expiring 300 ms timers.
- **Code warm.** The two parent commits were at 3.8 ms and the sole model import resolved at 8.9 ms. Timer 1164 was installed at 8.7 ms with a 293 ms timeout and removed immediately. Timer 1165 was installed at 9.0 ms with a 292 ms timeout, fired at 302.2 ms, and returned just before the React Scheduler function began at 302.46 ms. The host committed at 302.5 ms in that scheduler callback and stage setup started at the same recorded time. The scheduler callback resolves to the production bundle's function at line 2, column 10403. This ties the observed warm wait to timer-driven work.
- **Source evidence.** React 19.3's production retry-only path calculates the remaining part of a 300 ms Suspense window and schedules root completion if the lane and pending-work conditions match. The instrumented Vite bundle contains that branch. The current model lazy type is created in the uncommitted parent’s state initializer. React caches a promise per lazy type, and pre-mount suspension can discard uncommitted state. The cold trial counts of 1,018–1,236 attempts in A and 1,271–1,363 in B show that the factory runs repeatedly despite the module having already resolved. These attempts indicate fresh lazy types and promise reactions. They do not each imply a network transfer. The production traces do not expose exact retry lanes or a timer installation stack, so the source match and event chain do not let us assign every millisecond or timer to that branch. An isolated React build was unnecessary for deciding which architecture to test next. [Model lazy initializer](src/modules/instrument-inspector/InstrumentExplore.tsx#L30) · [React lazy](https://react.dev/reference/react/lazy) · [React Suspense](https://react.dev/reference/react/Suspense)

## Studio and responsiveness

| Metric | A cold | B reduced | C code warm |
| --- | ---: | ---: | ---: |
| stage | 42.0 (38.3–46.1) | 38.8 (37.3–40.5) | 32.3 (29.7–37.0) |
| renderer | 5.5 (5.3–6.2) | 5.2 (4.8–6.0) | 5.6 (4.6–7.3) |
| studio | 35.8 (32.0–38.8) | 32.6 (31.1–34.0) | 25.8 (25.0–29.4) |
| studio-generator | 0.0 (0.0–0.1) | 0.0 (0.0–0.0) | 0.0 (0.0–0.0) |
| studio-room | 0.6 (0.5–0.7) | 0.6 (0.5–0.8) | 0.3 (0.2–0.4) |
| studio-pmrem | 34.6 (30.7–37.3) | 31.4 (30.0–32.7) | 25.4 (24.5–28.9) |
| studio-disposal | 0.4 (0.4–0.6) | 0.4 (0.3–0.5) | 0.1 (0.1–0.2) |
| studio-assignment | 0.0 (0.0–0.0) | 0.0 (0.0–0.0) | 0.0 (0.0–0.0) |
| studio-lights | 0.1 (0.0–0.2) | 0.2 (0.1–0.2) | 0.1 (0.0–0.2) |
| Max frame gap | 41.5 (41.4–49.1) | 41.0 (32.7–42.3) | 33.2 (32.6–42.2) |
| Max PMREM-window gap | 41.5 (41.4–49.1) | 41.0 (32.7–42.3) | 33.2 (32.6–34.4) |
| Max gap overlaps PMREM | 9/9 | 9/9 | 7/9 |

`fromScene` dominates all three studio groups. The ordinary timing runs captured one Long Task entry in A and none in B or C. The largest rAF gap overlaps both studio and `fromScene` in 25 of 27 trials. The other two were warm, where their larger gaps fell outside studio. Comparing only the gap windows intersecting PMREM keeps that local cadence visible. Warm studio was faster with a fresh context. Shared code and process warm-up make that result unsuitable for attributing the difference to any one CPU, GPU or driver cache. Frame gaps measure callback cadence, and the CPU brackets include synchronous GL preparation, driver interaction and command submission. GPU completion remains unmeasured.

### Diagnostic overhead and limitations

Cold trials retained a median 2,252 marks under normal motion and 2,680 under reduced motion, versus 58 for warm code. Each attempt emits a start/end pair and retains event objects. Trace runs also pay User Timing and Chromium capture costs. The 876 model attempts in the separately traced cold sample were fewer than in any ordinary cold sample, so trace attempt counts and absolute latencies are unsuitable as primary comparisons. The same three instruments in B1 had a 497.7 ms median first model resolve-to-stage, 569.4 ms acceptance-to-fetch and 38.6 ms stage duration. The B1.2 A values were 525.3, 600.1 and 42.0 ms. These are cross-run comparisons with different observer and rAF capture settings and do not isolate instrumentation overhead.

This matrix uses one desktop GPU and browser, paused audio and unthrottled proxy delivery. Code warm-up also warms the process. rAF and mark resolution limit interpretation of sub-millisecond values. A value of 0.0 ms rounds to the available precision. The matrix locates the wait and its reproducible scheduling pattern without estimating percentiles, active-audio contention or cross-browser impact.

## Offline environment feasibility

The **generated environment** is a viable offline candidate. Source inspection finds fixed RoomEnvironment geometry, transforms, emitter colors and intensities. Atlas calls `fromScene(room, 0.04)` at the origin with default clipping and resolution, before instrument-specific exposure, tone mapping and environment intensity are applied. The model and its materials are absent at that point. The generator uses its own capture camera and fixed-size render targets. Viewport size, DPR, inspection camera composition and interaction state do not enter the generation path. This makes the scene and parameters deterministic for a pinned implementation. Output can vary numerically across GPUs, shader precision and Three.js versions. This audit does not establish bit-for-bit equivalence. Instrument materials and the per-instrument lighting override still affect how the environment appears on the final model. [Atlas studio](src/modules/instrument-inspector/scene/instrument-stage.ts) · [Lighting settings](src/modules/instrument-inspector/scene/instrument-lighting.ts) · [Three.js PMREMGenerator](https://threejs.org/docs/pages/PMREMGenerator.html)

- **Resolution and filtering.** Three.js r186 defaults to 256 px per cube face and packs the result into a 768 × 1024 CubeUV atlas. It includes a 0.04-radian initial blur and GGX-filtered roughness levels in Three’s layout, including extra roughness levels at minimum resolution. Match face orientation, atlas boundaries, filtering and roughness lookup. Check sharp softbox reflections on polished metals and broad highlights on rough surfaces.
- **Precision and color.** The current target is half-float RGBA, linear sRGB and linear-filtered, with no conventional mipmap generation. Preserve HDR luminance above 1 and the linear color encoding. A plain 8-bit image would clip or quantize the lights without a separate HDR encoding and shader-compatible decode. Half-float EXR carrying the packed atlas or a verified half-float data container are candidates. Raw RGBA16F at this size is about 6 MiB before file compression. Verify decode and upload capabilities on target devices and account for transient CPU copies.
- **Runtime preparation.** Loading an equirectangular HDR or an ordinary cubemap can avoid procedural room capture but Three’s WebGL material path still generates a runtime PMREM for those mappings. A prefiltered packed texture must arrive with `CubeUVReflectionMapping` and compatible dimensions, sampling and color metadata so Three samples the supplied atlas directly. Measure its download, decode, upload and first frame alongside the current path. A cold external texture may move wall time to I/O while improving main-thread cadence.
- **Lifetime.** Keep the same renderer/session lifetime and retain per-stage disposal. Immutable CPU-side file bytes could be shared if bounded. Each renderer needs its own GPU upload and cleanup. An offline test would need cold and warm cache runs, comparison across metallic and rough targets and checks for restored behavior on re-entry and context loss. No replacement asset was generated for this audit.

## Candidate architectural changes

| Experiment | Independent implementation and verification |
| --- | --- |
| **A. Early byte acquisition** | Expose a lightweight byte entry point on the existing cache that does not import Three.js or GLTFLoader on the Map path. Use the same canonical URL and promise for acceptance and the later session. Maintain pending-fetch deduplication, decoded cache reuse, byte retention limits and LRU behavior. Evict errors even if no session subscribes. Keep generation and handoff staleness guards. In a dismissal or rapid re-entry, share the live request and abort only if there are no consumers and the chosen policy calls for it. Compare request and ready milestones, transferred bytes, script/audio bandwidth contention, cancellation and repeated entry. |
| **B. Consolidate the lazy feature boundary** | Keep the Map’s feature-level lazy edge. Inside it, static imports of Inspector and its renderer can preserve module hierarchy while eliminating nested suspensions. Alternatively load the required modules in parallel behind one stable feature promise, while keeping optional Inspector UI lazy. Check emitted Vite chunk and preload edges because shared vendor chunks or a new eager import could affect the initial Map. Preserve outer loading/error behavior, per-model fetch errors, hidden mounting and ready-driven reveal. Use the current trace and attempts as comparators. |
| **C. Precompute the studio** | Test a compatible prefiltered CubeUV texture independently of scheduling and fetch changes. Compare total time and whether the PMREM interval disappears, then compare stage-local frame gaps and reflection fidelity. A source HDR alone tests deferred conversion or moving work, with runtime filtering still present. |

## Validation

- Production TypeScript/Vite build, lint, module boundaries, production isolation, composition tests and Inspector model, preparation and resource tests passed. Lint reported existing warnings. The full `npm test` command reached listening-state and stopped because the local legacy activity-profile fixture `public/audio/beethoven-7th-2nd/activity/beethoven-7th-2nd_legacy.json` is absent. Its log also records a sandbox restriction on Vite's WebSocket bind. [Build](reports/stage-b12-lifecycle/build.log) · [Lint](reports/stage-b12-lifecycle/regression-lint.log) · [Full suite](reports/stage-b12-lifecycle/regression-test.log) · [Composition](reports/stage-b12-lifecycle/regression-composition.log) · [Inspector](reports/stage-b12-lifecycle/regression-model-inspector.log) · [Preparation](reports/stage-b12-lifecycle/regression-model-preparation.log) · [Resource](reports/stage-b12-lifecycle/regression-model-resource.log)
- The timing summary verifies nine unique target/round slots in each condition, request-scoped attempt pairing, playback and motion settings, target identity, a fresh stage and a single network transfer on an Inspector cache miss. The browser runner closed its trial processes and temporary profiles. No asset variants or B2 runs were used.

## First implementation experiment

Keep the existing lazy `ExploreScreen` edge from the Map and evaluate its required Inspector and renderer modules as ordinary imports within that lazy graph. Preserve the existing component hierarchy, model error boundary and first-frame reveal gate. Use the same three instruments and production protocol to test whether repeated lazy invocations disappear and acceptance-to-fetch moves earlier in cold and warm conditions. Also verify the Map startup bundle graph, normal and reduced motion, close/re-entry, and model failure. It is the smallest of the candidate experiments that directly removes the observed nested commit gates without changing the model cache or adding a new media asset. Evaluate early bytes and offline studio preparation in separate follow-up experiments after a new comparable baseline.
