# Orchestra Atlas navigation performance audit

## Findings

The matched Chromium runs on an Apple M1 Pro with ANGLE Metal held the display's roughly 60 Hz cadence before and after the changes. The test did not reproduce sustained hardware stutter. A separate initial hardware run had two intervals above 33.4 ms on the first Strings visit and three on the first Cello visit, with worst intervals of 500 and 250 ms respectively. All four later scenarios in that run stayed below 33.4 ms. That points to a first-visit investigation, but the result did not repeat in the matched runs and does not isolate a cause.

SwiftShader showed much longer intervals during both navigation and settled Cello. Hiding artwork with CSS left the settled median at 150 ms in the two optimized desktop captures. Warm Cello's median fell from 200 to 100 ms in the hidden-art capture. Both captures had very few samples and high variance. Artwork presentation may add cost in software rendering, but these results do not isolate it as the primary source of desktop Safari stutter. That isolation retained image requests, decoding, and the WebGL renderer.

## Production profile

Chrome DevTools Protocol tracing on macOS, with a temporary browser profile for each run. Each row sampled approximately 1.5 seconds of animation-frame intervals. The sequence started at Orchestra, visited Strings and Cello, then revisited both, interrupted several successive transitions, and stayed on Cello. Initial routes used a new browser profile with normal preloading enabled. The OS and driver shader caches were not cleared. Repeat visits used the same profile and in-memory cache. These are browser frame callback intervals, not a count of physical display presentations. Values are milliseconds.

| Scenario | M1 Pro 1280 × 800 DPR 1 before p50 / p95 / p99 | M1 Pro after p50 / p95 / p99 |
| --- | ---: | ---: |
| First Orchestra → Strings | 16.7 / 16.8 / 16.8 | 16.7 / 16.8 / 16.8 |
| First Strings → Cello | 16.7 / 16.7 / 16.8 | 16.7 / 16.8 / 16.8 |
| Cello → Strings revisit | 16.7 / 16.7 / 16.8 | 16.7 / 16.8 / 16.8 |
| Strings → Cello revisit | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 |
| Interrupted navigation | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 |
| Settled Cello | 16.7 / 16.7 / 16.8 | 16.7 / 16.7 / 16.8 |

Both matched runs sampled 90 intervals per scenario. Neither recorded an interval above 33.4 ms or an identified renderer-main task above 50 ms. At 1024 × 768 DPR 2 on the same GPU, the optimized first Strings visit had one 233 ms interval. Cello entry, revisits, interruptions, and idle each held p95 at 16.8 ms or lower, with zero intervals above 33.4 ms.

| DevTools trace event total, full run | Before ms | After ms |
| --- | ---: | ---: |
| JavaScript FunctionCall | 417.5 | 419.3 |
| UpdateLayoutTree | 122.3 | 117.9 |
| Layout | 30.2 | 30.6 |
| Paint | 29.9 | 29.7 |
| RasterTask | 81.1 | 82.9 |
| Image decode | 19.2 | 16.7 |
| Minor GC | 3.8 | 3.4 |

Trace totals can overlap across threads and nested events. These small differences do not demonstrate a speedup. The sampled JS heap ended at 10.8 MB before and 8.1 MB after. The DOM node count ended at 437 in both runs. One snapshot per run cannot establish retention trends or a memory reduction.

At 1280 × 800 DPR 1, SwiftShader measured warm Cello p95 of 250 ms before and 233 ms after. Settled Cello p95 was 233 ms before and 250 ms after. At 390 × 844 DPR 2 and 1024 × 768 DPR 2 in software rendering, optimized settled Cello p95 was 167 ms and 317 ms respectively. These software figures describe emulated viewports on this Mac, with only 4–12 settled samples per run. They are unsuitable as estimates of actual phone or tablet performance.

Cello used a 523 × 1516 original, approximately 3.0 MiB of decoded RGBA before browser overhead. Its transformed bounding box at desktop was approximately 618 × 1159 CSS px and can extend outside the viewport. The received WebP bytes, decoded source estimate, transformed bounds, and actual compositor allocations are different quantities. The traces reached two mounted illustrations during crossfades and one at rest. The browser did not expose actual decoded image or GPU memory, per-texture upload times, or hardware GPU pass timings in this capture.

## Code findings and changes

| Area | Finding and action |
| --- | --- |
| Camera and frame ownership | GSAP interpolates camera and emphasis and schedules the scene's guarded frame loop. Text, illustration, and hit-test state do not run separate camera solvers. Illustration readiness and the short late fade use a coalesced callback. Idle materials remain intentionally active and honor reduced motion. |
| Static and event-driven work | World geometry and neighbor-aware hit cells are created on scene rebuild. Group bounds cache by navigation path. Framing and responsive composition are solved on navigation, resize, or caption size invalidation. Caption rendering and its synchronous measurement happen when the layout changes. |
| Caption and layout | Destination projection, protected overlap checks, and transform writes were repeated throughout camera travel even when the frame and target were fixed. They now reuse the projection until the frame is invalidated or changes. A settled camera that still drives the caption can update it on actual camera movement. Fade and letter spacing retain their existing curve. |
| Artwork and assets | The prior Safari change already bounds the DOM to an incoming and outgoing masked image, with an atomic decoded variant swap at rest. A mounted image now checks variant readiness on a new frame, cache notification, or transition settlement rather than every camera tick. Initial loads and late-entry fades still work. Cache tests cover deduplication, asynchronous decoding, eviction, and cleanup. Active artwork is protected. No raster dimensions, filter settings, or files changed. |
| Glows and WebGL | Instanced nodes and the existing bloom cache already reuse geometry and render targets. Camera travel can invalidate bloom. Idle animation, bloom and compositing are candidates for the next GPU capture, but the trace does not attribute the long intervals to a particular pass. No glow quality, effect culling, or adaptive quality threshold changed. |
| Interaction | Hit cells are cached in world coordinates. Pointer picking maps a point through the camera and applies a cell-radius rejection before testing neighbor planes. No evidence supported adding more spatial indexes or rebuilding geometry around the viewport. |
| React and diagnostics | Camera poses stay in the scene and imperative DOM bindings. No React state setter is in the production camera callback. The caption root updates when its render inputs change. React commit frequency was inspected in code without a React profiling build. Dev calibration and debug draw hooks remain gated. |

## Development monitor

Press **M** on the map in development for live render callback statistics, independent rendering isolation switches, and JSON recordings. See [Safari navigation recording](./navigation-performance-recording.md) for the manual comparison procedure and export fields.

## Validation

- The production build, map suite, and illustration asset tests passed. The full composition suite had a pre-existing frame/playback-edge assertion verified on the untouched commit during the preceding illustration investigation.
- Chromium production traces covered the desktop plus emulated portrait and tablet viewports. A targeted browser regression passed the map DOM layering, Back button, caption and artwork crossfades, and inactive-node visibility. The development monitor passed its keyboard toggle and recording check.
- Firefox production navigation settled on Strings, Cello, then Strings with the expected caption and one destination illustration each time. This was a functional smoke check rather than a Firefox performance trace.
- macOS Safari WebDriver timed out creating a session. The audit could not verify Safari rendering or reproduce the reported stutter there. iOS Safari and physical mobile/tablet devices were unavailable.
- Playback-motion coverage in this pass came from the existing map suite. The browser profiles did not run synchronized audio.

## Follow-up

Capture a first-visit trace on the affected Safari device and repeat the same sequence after warming the assets. In that capture, isolate browser image presentation from decode and WebGL work. Use GPU pass timings or a Safari rendering capture to compare main drawing, bloom, and compositing at the reported device pixel ratio. If the slow path is repeatable, use that evidence before changing preload concurrency, glow quality, or illustration resolution. A longer soak and heap snapshots would be needed to assess retention.
