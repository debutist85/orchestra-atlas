# Orchestra Atlas — Experiment 4 · Adaptive texture preparation

**Recommendation: revise before adoption.** The screened four-texture policy removed 139–363 ms from median texture preparation on the four high-texture models in Chromium. Its Chromium frame cadence was similar to the control. Native Safari showed longer frame gaps during preparation, including 52 ms on Trombone. The ordinary build retains per-texture yielding. Both candidates remain available in the isolated benchmark mode.

## Lifecycle audit

The reusable model Inspector traverses the loaded scene in order and deduplicates texture objects by identity across material properties. The resulting insertion order also determines upload order. The control yields before each initialization so the browser can paint the loading hint between uploads. The yield schedules a timer from a requestAnimationFrame callback. Each individual `initTexture` call is synchronous on the calling thread. Its measured wall time includes driver submission and any waiting visible to JavaScript. GPU execution time is unavailable.

Model instantiation resolves before attachment and instrument configuration. The stage assigns the existing renderer-specific studio environment before model texture preparation. The shader path still gets its own paint yield and then awaits `compileAsync`. Public readiness follows the first prepared render through the existing session and transition barrier. Cancellation stops between operations and after yields. The model session owns detachment and renderer-local resource cleanup. The decoded model and CPU environment caches retain their existing lifetimes. [Preparation loop](src/lib/model-inspector/prepare-model.ts) · [Session](src/lib/model-inspector/model-session.ts) · [Instrument stage](src/modules/instrument-inspector/scene/instrument-stage.ts)

The experiment used the current checkout based on `19ba374`. That revision already has the audio-first gate and the 128 px precomputed environment as its ordinary path. Both were held constant, including the 700 ms optional waiting budget. Each timed Inspector entry also verified decoded environment readiness before Explore. The procedural recovery path remains available, and the historical procedural control stays reproducible through the archived source documented in the adoption report. [Startup reference](3d-production-adoption.md) · [Historical procedural comparison](3d-startup-resource-preparation.md)

## Candidates and screening

- **Control** yields before every texture.
- **Fixed** yields before each batch and allows up to four calls.
- **Adaptive** allows up to eight calls and stops the batch after any call that takes elapsed batch time to 3 ms or more. An individual call can use the entire budget or exceed it.

Both candidates cap the estimated aggregate upload footprint at 12 MiB. The estimate uses width × height × four bytes plus the mip-chain factor when applicable. An oversized image or unknown format gets a batch of its own. This is a conservative grouping rule for the tested GLBs, with no GPU synchronization or readbacks. Bassoon has an estimated 52 MiB mipmapped footprint, Trombone 32.3 MiB and Violin 8 MiB. This makes Bassoon a useful complement to Trombone’s higher call count. [Asset inventory](3d-asset-inventory.md#comparative-asset-profiles)

There were three independently launched Chromium diagnostic samples per instrument and policy. Each cell below shows median texture duration in milliseconds, followed by median batch count.

| Instrument | Control | Fixed | Adaptive |
| --- | ---: | ---: | ---: |
| Trombone, 58 calls | 468.2 / 58 | 107.8 / 15 | 47.9 / 8 |
| Bassoon, 37 calls | 291.1 / 37 | 67.5 / 10 | 71.3 / 10 |
| Violin, 3 calls | 7.1 / 3 | 6.3 / 1 | 7.2 / 2 |

Fixed was selected for the controlled benchmark. It improved both high-work references with a small scheduler and similar Chromium cadence. Adaptive accelerated Trombone further, but showed no additional median benefit on Bassoon and had a valid Violin sample with 4,566 ms in the texture phase and a 5,900 ms frame gap. That sample was retained. The trace does not establish its cause. [Control screen](reports/experiment-4-textures/control-screen/trials.json) · [Fixed screen](reports/experiment-4-textures/fixed-screen/trials.json) · [Adaptive screen](reports/experiment-4-textures/adaptive-screen/trials.json)

## Controlled Chromium benchmark

The 50 primary trials used hardware Chromium with ANGLE Metal on Apple M1 Pro, 1200 × 800 CSS px, DPR 1, normal motion, and paused playback. There were five valid independent cold target repetitions per instrument and scheduler, in seeded round order. Each trial verified the pinned GLB, cache class and offline atlas. The same local gzip atlas, silent HTTP audio fixture and Vite proxy to the existing GLB origin were used throughout. No primary or companion attempt was excluded. The effect of scheduling is best represented by texture and post-download durations. For example, Double Bass had a shorter preparation phase while its median total entry increased and its GLB transfer took longer.

Values are medians with observed minima and maxima, in milliseconds. Batch counts apply to fixed. The control had one batch per texture.

| Instrument | Fixed batches | Texture control | Texture fixed | Post-download control | Post-download fixed | Explore → ready control | Explore → ready fixed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Trombone | 15 | 467.6 (463.6–476.4) | 104.6 (102.9–112.0) | 592.0 (568.9–600.1) | 223.3 (210.1–245.4) | 1,339.9 (1,237.6–1,387.4) | 1,024.7 (873.6–1,317.1) |
| Bassoon | 10 | 290.0 (287.0–291.4) | 69.6 (66.8–111.2) | 413.4 (396.9–442.6) | 175.7 (168.7–276.1) | 1,141.6 (936.8–1,177.0) | 768.2 (681.6–1,154.0) |
| Tuba | 7 | 216.9 (215.2–221.1) | 53.5 (43.5–75.1) | 317.0 (300.6–453.5) | 145.8 (133.6–202.3) | 852.1 (829.1–1,093.0) | 680.0 (547.4–844.8) |
| Double Bass | 6 | 186.5 (183.4–189.2) | 47.9 (44.4–52.9) | 280.5 (277.4–287.4) | 144.0 (127.9–170.4) | 951.0 (865.2–1,203.4) | 1,005.1 (708.8–1,210.1) |
| Violin | 1 | 10.4 (6.9–16.7) | 6.2 (4.7–9.6) | 103.7 (84.6–133.3) | 92.1 (84.3–112.9) | 1,360.6 (1,107.9–1,806.0) | 1,090.1 (1,030.4–1,371.9) |

Trombone’s median accumulated yield waiting fell from 448.1 to 93.7 ms. Median CPU-side initialization changed from 16.2 to 13.2 ms. The raw events separate each batch’s wall time, call count and estimated bytes from the accumulated yield wait. The compile yield is separate. [Control primary JSON](reports/experiment-4-textures/control-primary/trials.json) · [Fixed primary JSON](reports/experiment-4-textures/fixed-primary/trials.json) · [Trial CSV](reports/experiment-4-textures/samples.csv) · [Metric summaries](reports/experiment-4-textures/summary.json) · [Individual batches](reports/experiment-4-textures/batch-samples.json) · [Invalid-attempt records](reports/experiment-4-textures/invalid-attempts.csv)

## Responsiveness

There were three separate Chromium diagnostic repetitions per policy and target. The following are medians of the trial-level measurements, in milliseconds. Gap measurements include overlapping rAF intervals.

| Instrument | rAF median | rAF p95 | Longest gap | Outgoing Map | Pending | Reveal | Over texture batches |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Trombone, control → fixed | 8.3 → 8.3 | 9.3 → 9.3 | 25.1 → 25.1 | 25.0 → 25.0 | 25.1 → 25.0 | 9.4 → 9.4 | 9.4 → 9.2 |
| Bassoon, control → fixed | 8.3 → 8.3 | 9.3 → 9.3 | 24.9 → 25.0 | 24.9 → 25.0 | 16.7 → 17.3 | 9.4 → 9.4 | 9.3 → 9.2 |
| Violin, control → fixed | 8.3 → 8.3 | 9.3 → 9.3 | 24.5 → 25.2 | 24.4 → 24.9 | 16.6 → 17.0 | 17.2 → 17.6 | 9.2 → 8.5 |

Across these 18 trials, the largest gaps were 34.1 ms for control and 50.0 ms for fixed. There were zero gaps above 50 or 100 ms and zero recorded Long Tasks. In the separate 2× CPU companions, fixed raised the worst batch-overlapping gap to 16.9 ms on Trombone and 16.7 ms on Bassoon, compared with 9.3 and 9.2 ms for control. Those four samples are a limited stress check. The mobile viewport used desktop hardware. [Control diagnostics](reports/experiment-4-textures/control-responsiveness/trials.json) · [Fixed diagnostics](reports/experiment-4-textures/fixed-responsiveness/trials.json) · [CPU control](reports/experiment-4-textures/control-cpu/trials.json) · [CPU fixed](reports/experiment-4-textures/fixed-cpu/trials.json)

Native Safari 27.3 rendered both instruments with the offline atlas, complete texture initialization, and disposal on return. A separate matched cadence smoke used one entry per instrument and policy on the same Safari session. Fixed shortened the full texture phase, but the longest gap overlapping that phase increased on both instruments.

| Native Safari | Texture phase control → fixed | Largest overlapping rAF gap | Longest batch wall time |
| --- | ---: | ---: | ---: |
| Trombone | 933 → 261 ms | 18 → 52 ms | 9 → 21 ms |
| Bassoon | 594 → 212 ms | 19 → 32 ms | 16 → 27 ms |

The earlier fixed Bassoon smoke recorded a 48 ms batch. These are native functional and cadence checks, with no claim of isolated Safari HTTP cache state or statistically characterized Safari performance. The observed frame gaps are sufficient to withhold adoption under the responsiveness criterion. [Safari cadence](reports/experiment-4-textures/safari-cadence.json) · [Native lifecycle events](reports/experiment-4-textures/safari-smoke.json) · [Trombone capture](reports/experiment-4-textures/safari-trombone.png) · [Bassoon capture](reports/experiment-4-textures/safari-bassoon.png)

## Functional and visual verification

- The matched reduced-motion Bassoon and Violin desktop captures were pixel-identical. Desktop Trombone differed at 4,752 of 960,000 pixels, in a low-contrast region near the bottom of the view, with a maximum per-channel difference of 14. The 390 × 844 Trombone companion differed by 37 pixels, all by eight channel levels or less. All eight captures passed the existing visible-model pixel check. [Matched captures and comparison](reports/experiment-4-textures/visual-comparison.json) · [Control Trombone](reports/experiment-4-textures/control-visual/A-brass-trombone-1-visible.png) · [Fixed Trombone](reports/experiment-4-textures/fixed-visual/A-brass-trombone-1-visible.png) · [Mobile fixed](reports/experiment-4-textures/fixed-mobile/A-brass-trombone-1-visible.png)
- A Chromium fault probe closed Trombone immediately after its first batch. The stale stage disposed before texture completion or public readiness. Rapid re-entry mounted a fresh stage on the decoded model, completed preparation, and reached first-frame readiness. Trusted pointer drag and wheel input changed model pixels, and the Bell hotspot opened. The warm decoded companions also verified a fresh renderer, no duplicate GLB request, and the shared atlas for Trombone and Bassoon. [Fault probe](reports/experiment-4-textures/texture-functional.json) · [Control decoded companions](reports/experiment-4-textures/control-decoded/trials.json) · [Fixed decoded companions](reports/experiment-4-textures/fixed-decoded/trials.json)
- The active-playback companions verified advancing playheads through entry and return and working Pause and Play in both policies. They used synthetic silence. Audible recording continuity and physical mobile cadence remain unverified. [Control playback](reports/experiment-4-textures/control-active/trials.json) · [Fixed playback](reports/experiment-4-textures/fixed-active/trials.json)
- The three production benchmark builds, lint, production isolation, composition, spatial, listening runtime, and focused model session, preparation and resource tests passed. The full suite stopped at the pre-existing missing local legacy activity fixture. [Focused preparation log](reports/experiment-4-textures/regression-preparation.log) · [Full suite log](reports/experiment-4-textures/regression-test.log)

## Reproduction

Run from the repository root with the Stage B1 model pins and Experiment 2.1 bake in the local reports directories. The scripts use the existing silent HTTP fixture and start local hardware Chromium trials. The raw artifact directories contain the build, plan, sampled trials and timing reports. Ordinary production selects the control. The separate `texture-benchmark` mode selects a candidate through `VITE_TEXTURE_BENCHMARK_POLICY`.

```sh
sh scripts/studio-environment/texture-benchmark.sh screen
sh scripts/studio-environment/texture-benchmark.sh primary fixed
sh scripts/studio-environment/texture-benchmark.sh companion fixed
sh scripts/studio-environment/texture-benchmark.sh functional fixed
node scripts/studio-environment/texture-results.mjs
node scripts/studio-environment/texture-visual-results.mjs fixed
npm test
```

For native Safari, run the preview once per policy, setting the build directory to `/tmp/atlas-texture-fixed` or `/tmp/atlas-texture-control`. Open the instrument on the Map, wait for `startup:environment-ready`, and record rAF timestamps from Explore through `reveal:settled`. Join the timestamps to the batch and texture intervals in `atlasModelBenchmark.exportTrial()`. Return to the Map to record `stage:dispose`.

```sh
ATLAS_STARTUP_AUDIO=silent-http ATLAS_STARTUP_NATIVE_OBSERVER=1 \
  node scripts/studio-environment/preview-brotli.mjs /tmp/atlas-texture-fixed \
  reports/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br 128
```
