# Orchestra Atlas — Inspector lazy-boundary optimization

## Executive summary

- The candidate removes the two nested lazy boundaries while keeping the Map’s feature-level lazy edge. Cold normal-motion median GLB fetch start moved from **637.3 ms to 349.2 ms** (45.2% earlier). Code-warm fetch start moved from **335.1 ms to 40.9 ms** (87.8% earlier). The cold feature import still has a roughly 290 ms wait before host commit.
- Median public readiness was earlier under all three tested conditions. Transfer variation affected the size of the readiness change. The strongest attribution is the near-constant reduction of roughly 285–300 ms before stage setup, where the model has yet to make its GLB request.
- Initial Map payload and request count did not grow. The candidate’s earlier stage startup moved the longest frame gap into outgoing Map preparation in all nine responsiveness trials. The median longest gap during that animation rose from **9.2 ms to 42.4 ms**. Treat this as a latency versus animation-cadence trade-off requiring review.

## Change and scope

The initial production Map still enters Inspector code through the stable lazy `ProductionExperience → ExploreScreen` edge. `ExploreScreen` now imports `InstrumentInspector` normally. `InstrumentExplore` now imports `InstrumentModel` normally, so React no longer creates a new lazy type in an uncommitted parent’s state initializer. The Inspector component hierarchy and model error boundary are intact. The optional functionality and the outer loading boundary remain in place. Vite chooses how to split and share the output. Stage, fetch, decode, texture/shader preparation, first-frame readiness, Map choreography and the handoff guard use their existing paths. [ExploreScreen](src/app/transitions/ExploreScreen.tsx) · [InstrumentExplore](src/modules/instrument-inspector/InstrumentExplore.tsx) · [Production slot](src/app/ProductionExperience.tsx#L48) · [Inspector spec](specs/model-inspector.md)

Stage B1.2 had already located the wait before host commit and measured repeated model lazy attempts. Its warm trace supports a React retry throttle. The before/after experiment tests whether removing the nested suspense can remove the additional commit gate without advancing any model resource work ahead of stage creation. [B1.2 diagnostics](3d-lifecycle-diagnostics.md) · [Preparation source audit](3d-preparation-lifecycle-audit.md) · [B1 asset screen](3d-performance-screening.md) · [Benchmark infrastructure](3d-benchmark-infrastructure.md)

The runner keeps the same request, component commit, stage, transfer, ready and reveal timestamps. It preserves the first import markers and counts invocations in primary mode. Diagnostic mode keeps the individual attempts. Missing import boundaries appear as not applicable in the timing output. Warm code can also omit the outer mark when the feature remains evaluated. This avoids assigning synthetic timestamps to removed boundaries. Diagnostic capture adds rAF samples and is kept out of the primary timing comparison. The opt-in observer alone adds overhead. In particular, counting and retaining repeated imports costs more on the baseline. [Observer](tests/model-benchmark-observer.js) · [Runner](tests/model-performance-browser.mjs)

## Baseline and comparison method

The baseline was freshly built from the existing B1.2 working tree before changing either component. The candidate uses the same revision, toolchain, media URL settings and local proxy. The saved baseline patch and working-tree status identify the diagnostic code that was already present. Both builds used `VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false npm run build -- --manifest --outDir <build>`. Timing used independent hardware Chromium processes and fresh profiles at 1200 × 800 DPR 1 in paused playback on Apple M1 Pro, macOS 27.3.0 and Chrome 159.0.8154.113. Cache and body identity were validated against three pinned GLBs. The primary blocks alternate builds across A (cold normal), B (cold reduced) and C (normal motion after a different GLB primed code in the same document). Trial order within rounds is seeded. The test runner records attempts and checks for a fresh stage, a cache miss, a single browser network transfer and matching URL, ETag and bytes. C disposes the primer before opening an untouched target URL. Warm runtime and driver state may also persist. [Revision](reports/experiment-1-lazy-boundary/revision.txt) · [Baseline working tree](reports/experiment-1-lazy-boundary/baseline-working-tree.txt) · [Baseline patch](reports/experiment-1-lazy-boundary/baseline-working-tree.patch) · [Candidate working tree](reports/experiment-1-lazy-boundary/candidate-working-tree.txt) · [Reproduction](reports/experiment-1-lazy-boundary/reproduce.sh) · [Preflight](reports/experiment-1-lazy-boundary/preflight.json) · [Per-attempt cache verification](reports/experiment-1-lazy-boundary/cache-verification.json) · [Dependency versions](reports/experiment-1-lazy-boundary/dependencies.json)

## Initial Map isolation and transfers

The manifest closures include static imports and CSS plus the Map’s initial dynamic entry points (`ProductionExperience` and `OrchestraScene`). They exclude the ExploreScreen edge until the user enters. The initial Map already included Three.js for its own scene. Its shared modules were regrouped by Vite, while GLTFLoader, Inspector rendering and studio initialization stay behind ExploreScreen in the candidate. The emitted graph contains no new eager Inspector boundary or preload. Inspector CSS stays deferred. There are no GLB requests before accepted Explore in the validated cold samples and the stage marks are downstream of acceptance.

| Assets | Baseline files | Candidate files | Raw before → after (B) | Gzip before → after (B) | Brotli before → after (B) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Initial Map JS | 8 | 5 | 1,270,718 → 1,269,807 | 354,409 → 353,352 | 298,079 → 297,577 |
| Initial Map CSS | 1 | 1 | 66,564 → 66,564 | 14,655 → 14,655 | 12,631 → 12,631 |
| Deferred Inspector JS | 3 | 1 | 167,100 → 165,383 | 53,824 → 50,602 | 47,682 → 44,494 |
| Deferred Inspector CSS | 2 | 1 | 8,137 → 8,136 | 2,297 → 2,127 | 1,956 → 1,823 |

Browser Resource Timing in A corroborates the manifest split. The median initial JS traffic fell from 356,846 B to 354,852 B including HTTP overhead, with the observed request count falling from eight to five. Initial CSS stayed at 14,955 B with one request. Deferred JS fell from 54,724 B to 50,902 B, with three requests becoming one. Deferred CSS fell from 3,439 B to 2,427 B, with two requests becoming one. The local browser’s gzip byte counts can differ from separately compressing each emitted file. The build comparison includes raw byte counts, local compression estimates, file hashes, static and dynamic edges, and HTML module preload tags. [Baseline manifest](reports/experiment-1-lazy-boundary/baseline-manifest.json) · [Candidate manifest](reports/experiment-1-lazy-boundary/candidate-manifest.json) · [Bundle comparison](reports/experiment-1-lazy-boundary/bundle-comparison.json)

## Primary timing and lifecycle comparison

All **90** planned slots are represented by valid trials, five per target and condition in each build. Sixteen failed attempts are retained in the raw files. The causes include upstream DNS/502 failures, a request that stalled before response, and code-warm attempts that timed out before the target Explore was accepted. Four missing baseline slots were replaced with the same instrument, round and condition. The comparison retains every valid slow sample. [Baseline A](reports/experiment-1-lazy-boundary/baseline-A/trials.json) · [Baseline B](reports/experiment-1-lazy-boundary/baseline-B/trials.json) · [Baseline C](reports/experiment-1-lazy-boundary/baseline-C/trials.json) · [Candidate A](reports/experiment-1-lazy-boundary/candidate-A/trials.json) · [Candidate B](reports/experiment-1-lazy-boundary/candidate-B/trials.json) · [Candidate C](reports/experiment-1-lazy-boundary/candidate-C/trials.json) · [Repairs](reports/experiment-1-lazy-boundary/repair-plan.tsv)

These are milliseconds except for invocation counts. Changes are differences between group medians, with percent change relative to baseline. The [individual samples](reports/experiment-1-lazy-boundary/samples.csv) and [comparative CSV](reports/experiment-1-lazy-boundary/summary.csv) include per-instrument medians, minima, maxima and range widths. The [comparative JSON](reports/experiment-1-lazy-boundary/comparison.json) also includes failed attempts and responsiveness data. Negative Inspector-to-host offsets in the candidate reflect descendant layout-effect callbacks firing before their parent’s in a single commit. Percentage changes on that signed interval are arithmetic only.

### Condition A (15 baseline / 15 candidate)

| Metric | Baseline median (min–max) | Candidate median (min–max) | Median change | Relative |
| --- | ---: | ---: | ---: | ---: |
| Acceptance → feature import | 9.4 (7.1–12.1) | 13.9 (11.4–19.5) | 4.5 | 47.9% |
| Feature import → ExploreScreen commit | 287.9 (284.7–289.4) | 295.3 (287.6–308.8) | 7.4 | 2.6% |
| Feature import → Inspector commit | 287.9 (284.5–289.4) | 295.3 (287.5–308.7) | 7.4 | 2.6% |
| Feature import → model host commit | 584.4 (579.9–585.6) | 289.4 (282.5–303.7) | -295.0 | -50.5% |
| Inspector commit → model host commit | 296.4 (295.4–297.3) | -5.1 (-6.0–-4.5) | -301.5 | -101.7% |
| First model import → host commit | 571.1 (568.0–573.9) | — | — | — |
| Host commit → passive effect | 0.5 (0.4–0.7) | 5.6 (4.9–6.5) | 5.1 | 1020.0% |
| Acceptance → stage start | 593.4 (592.5–596.2) | 309.2 (307.5–321.7) | -284.2 | -47.9% |
| Stage duration | 41.6 (37.9–46.3) | 39.3 (37.1–50.8) | -2.3 | -5.5% |
| Acceptance → GLB fetch | 637.3 (632.9–642.5) | 349.2 (348.2–362.2) | -288.1 | -45.2% |
| GLB fetch → body | 1343.5 (486.5–4708.7) | 1072.2 (426.1–3436.4) | -271.3 | -20.2% |
| Body → public ready | 109.7 (67.2–561.5) | 106.7 (66.3–569.5) | -3.0 | -2.7% |
| Acceptance → public ready | 2526.4 (1232.7–5414.5) | 2000.1 (874.1–3859.1) | -526.3 | -20.8% |
| Acceptance → actual reveal start | 2532.1 (1239.5–5418.3) | 2004.0 (881.1–3863.0) | -528.1 | -20.9% |
| Acceptance → reveal settled | 3385.9 (2093.9–6263.9) | 2842.8 (1728.9–4711.4) | -543.1 | -16.0% |
| Public ready → actual reveal start | 5.5 (2.9–8.0) | 4.2 (2.9–7.0) | -1.3 | -23.6% |
| Model lazy attempts (count) | 1265.0 (1223.0–1356.0) | 0.0 (0.0–0.0) | -1265.0 | -100.0% |

### Condition B (15 baseline / 15 candidate)

| Metric | Baseline median (min–max) | Candidate median (min–max) | Median change | Relative |
| --- | ---: | ---: | ---: | ---: |
| Acceptance → feature import | 7.7 (5.7–8.5) | 11.9 (10.7–13.8) | 4.2 | 54.5% |
| Feature import → ExploreScreen commit | 289.3 (288.7–291.8) | 297.9 (295.4–309.5) | 8.6 | 3.0% |
| Feature import → Inspector commit | 289.2 (288.7–291.7) | 297.8 (295.3–309.4) | 8.6 | 3.0% |
| Feature import → model host commit | 585.9 (458.9–587.6) | 291.3 (289.3–304.0) | -294.6 | -50.3% |
| Inspector commit → model host commit | 296.3 (169.4–297.1) | -6.5 (-8.9–-5.4) | -302.8 | -102.2% |
| First model import → host commit | 574.8 (447.2–577.2) | — | — | — |
| Host commit → passive effect | 0.6 (0.3–3.3) | 7.1 (5.9–9.8) | 6.5 | 1083.3% |
| Acceptance → stage start | 594.0 (466.6–597.1) | 310.1 (308.9–323.3) | -283.9 | -47.8% |
| Stage duration | 41.6 (37.2–51.4) | 41.6 (38.9–45.2) | -0.0 | -0.0% |
| Acceptance → GLB fetch | 637.9 (508.4–648.5) | 352.7 (350.8–363.2) | -285.2 | -44.7% |
| GLB fetch → body | 1259.1 (341.4–4285.9) | 1436.3 (587.1–4979.6) | 177.2 | 14.1% |
| Body → public ready | 107.2 (60.8–553.0) | 113.2 (59.1–573.1) | 6.0 | 5.6% |
| Acceptance → public ready | 2443.5 (1085.0–4994.8) | 2360.8 (1053.7–5395.5) | -82.7 | -3.4% |
| Acceptance → actual reveal start | 2444.4 (1086.0–4995.6) | 2361.9 (1054.7–5396.4) | -82.5 | -3.4% |
| Acceptance → reveal settled | 2457.5 (1099.9–5007.9) | 2376.4 (1069.6–5408.9) | -81.1 | -3.3% |
| Public ready → actual reveal start | 0.9 (0.8–1.2) | 1.0 (0.8–1.4) | 0.1 | 11.1% |
| Model lazy attempts (count) | 1447.0 (1259.0–1511.0) | 0.0 (0.0–0.0) | -1447.0 | -100.0% |

### Condition C (15 baseline / 15 candidate)

| Metric | Baseline median (min–max) | Candidate median (min–max) | Median change | Relative |
| --- | ---: | ---: | ---: | ---: |
| Acceptance → feature import | — | — | — | — |
| Feature import → ExploreScreen commit | — | — | — | — |
| Feature import → Inspector commit | — | — | — | — |
| Feature import → model host commit | — | — | — | — |
| Inspector commit → model host commit | 299.0 (298.1–300.9) | -1.9 (-2.2–-1.6) | -300.9 | -100.6% |
| First model import → host commit | 294.3 (293.3–296.1) | — | — | — |
| Host commit → passive effect | 0.1 (0.0–0.2) | 2.1 (1.6–2.3) | 2.0 | 2000.0% |
| Acceptance → stage start | 302.9 (302.1–304.5) | 4.3 (3.6–4.5) | -298.6 | -98.6% |
| Stage duration | 31.5 (29.9–34.5) | 36.3 (31.7–42.6) | 4.8 | 15.2% |
| Acceptance → GLB fetch | 335.1 (333.2–339.9) | 40.9 (36.4–46.9) | -294.2 | -87.8% |
| GLB fetch → body | 1355.3 (287.2–5270.7) | 974.4 (345.6–3780.9) | -380.9 | -28.1% |
| Body → public ready | 107.0 (57.6–561.8) | 109.8 (59.5–561.9) | 2.8 | 2.6% |
| Acceptance → public ready | 2235.1 (721.7–5690.7) | 1574.1 (491.1–3884.4) | -661.0 | -29.6% |
| Acceptance → actual reveal start | 2239.3 (729.1–5692.8) | 1579.2 (497.8–3886.5) | -660.1 | -29.5% |
| Acceptance → reveal settled | 3080.5 (1572.4–6529.4) | 2420.0 (1339.6–4727.6) | -660.5 | -21.4% |
| Public ready → actual reveal start | 4.5 (2.1–7.9) | 5.6 (1.9–7.5) | 1.1 | 24.4% |
| Model lazy attempts (count) | 1.0 (1.0–1.0) | 0.0 (0.0–0.0) | -1.0 | -100.0% |

In cold normal motion the first baseline model module resolution preceded host commit by **571.1 ms** median, and hundreds to thousands of subsequent lazy invocations occurred before mount. The candidate removes those invocations entirely. Its measured feature-level resolution includes evaluating the required modules, and the host mounts with its parents after one remaining cold commit wait. Code-warm trials begin with the feature already evaluated, so the feature import has no timestamp for the target request. The warm host now reaches its commit with the Inspector, and median acceptance to stage start falls from **302.9 ms to 4.3 ms**.

Preparing the downloaded model remains the same operation. The body-to-ready medians were within 6 ms across the paired conditions. Fetch-to-body moved in both directions across runs, including a 177.2 ms increase in reduced motion despite stage startup moving earlier. Results show the observed user-facing change, with proxy transfer variation outside the scheduling optimization. Observer allocations still occur when a baseline lazy attempt fires, even though the primary capture retains only the first pair and counts the rest. The before/after observer configuration is equivalent, but the observer work inherent in a repeated-attempt baseline is larger. The magnitude of this effect has not been separately estimated.

## Responsiveness during the outgoing Map animation

Separate cold normal-motion diagnostics covered all nine samples per build. The frame intervals below are rAF timestamp gaps, and the p95 column takes the median of per-trial p95 values. A gap overlaps Map preparation when its timestamp interval intersects the GSAP preparation start/end markers.


| Build | Valid | Median frame / median p95 (ms) | Median of trial maxima (ms) | Largest gap (ms) | >50 / >100 ms gaps | Long Tasks | Max overlaps stage / PMREM / Map | Stage overlaps Map | Median longest Map gap (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| baseline | 9 | 8.3 / 9.1 | 41.7 | 41.8 | 0 / 0 | 1 | 9 / 9 / 0 | 0 | 9.2 |
| candidate | 9 | 8.3 / 9.2 | 42.4 | 50.1 | 1 / 0 | 0 | 9 / 9 / 9 | 8 | 42.4 |

The median longest gap anywhere in the trial grew from **41.7 ms to 42.4 ms**. Its timing changed much more than its size. The median longest gap overlapping outgoing Map preparation grew from **9.2 ms to 42.4 ms**, and the candidate's longest gap overlapped both PMREM and the outgoing animation in all nine trials. The stage and Map-preparation intervals themselves intersected in eight candidate trials, since a gap can straddle two adjacent intervals. One candidate gap exceeded 50 ms (50.1 ms) and none exceeded 100 ms. The candidate reaches the same synchronous studio work earlier, which can make a previously pending-phase hitch visible during the animation. This is measured cadence evidence and leaves GPU execution and perceptual severity unquantified. [Baseline responsiveness](reports/experiment-1-lazy-boundary/baseline-responsiveness/trials.json) · [Candidate responsiveness](reports/experiment-1-lazy-boundary/candidate-responsiveness/trials.json) · [Per-trial frame analysis](reports/experiment-1-lazy-boundary/comparison.json)

## Functional, visual and cross-browser validation

- All six landscape visual companions rendered pixels attributable to the prepared canvas. The matched baseline/candidate Trombone captures show the same framing, orientation and visible markers. Both portrait companions used 390 × 844 CSS pixels at DPR 2. They show the same Clarinet pose and the same existing overlap between the caption and instrument. [Baseline Trombone](reports/experiment-1-lazy-boundary/baseline-visual/A-brass-trombone-1-visible.png) · [Candidate Trombone](reports/experiment-1-lazy-boundary/candidate-visual/A-brass-trombone-1-visible.png) · [Baseline portrait Clarinet](reports/experiment-1-lazy-boundary/baseline-mobile/A-woodwinds-clarinet-1-visible.png) · [Candidate portrait Clarinet](reports/experiment-1-lazy-boundary/candidate-mobile/A-woodwinds-clarinet-1-visible.png) · [Baseline desktop visual records](reports/experiment-1-lazy-boundary/baseline-visual/trials.json) · [Candidate desktop visual records](reports/experiment-1-lazy-boundary/candidate-visual/trials.json)
- Candidate Violin repeat and Violin-to-Viola each hit the same decoded resource in a fresh stage without a second GLB transfer. They became ready at 97.6 and 107.2 ms. The outgoing preparation ended at 320.0 and 321.3 ms, and actual reveal started at 328.5 and 329.0 ms. This exercises the gate where the model is ready before the Map completes. [Cache and transition records](reports/experiment-1-lazy-boundary/candidate-cache/trials.json)
- One active Clarinet companion per build used the application’s normal transport and scheduling with the silent fixture because the workspace has no local recording chunks. Playback stayed in the playing state across Explore and return. Position reached 2.12 and 3.12 seconds on baseline, and 1.84 and 2.74 seconds on candidate. Pause and Play responded after return in both. The trial maxima were 166.7 ms and 50.0 ms respectively. These two smoke samples cannot characterize active-playback responsiveness or audible continuity. Instrument/ensemble routing and mix behavior are covered by the listening regressions. [Baseline active record](reports/experiment-1-lazy-boundary/baseline-playback/trials.json) · [Candidate active record](reports/experiment-1-lazy-boundary/candidate-playback/trials.json)

- Native Safari 27.3 displayed Clarinet at 1024 × 664 DPR 2 in normal motion. Return disposed the Inspector and a second entry created a prepared frame from the decoded resource with one GLB Resource Timing record across both entries. The first entry recorded an application cache miss, with browser HTTP-cache isolation unverified. [Native Safari record](reports/experiment-1-lazy-boundary/safari-smoke.json) · [Safari image](reports/experiment-1-lazy-boundary/safari-clarinet.png)
- CDP fault and interruption tests on both fresh production builds held the feature and GLB requests independently. Escape returned to the Map at both points and rapid re-entry shared the pending GLB, with no stale readiness or premature reveal. A failed GLB showed the recovery action, and a subsequent entry succeeded. Rejecting the outer feature chunk unmounted the React root in both builds. The existing top-level feature failure remains unrecovered. The candidate selected the Mouthpiece hotspot, accepted orbit and wheel input and returned cleanly. [Baseline functional](reports/experiment-1-lazy-boundary/baseline-functional.json) · [Candidate functional](reports/experiment-1-lazy-boundary/candidate-functional.json) · [Orbit capture](reports/experiment-1-lazy-boundary/candidate-after-orbit.png) · [Zoom capture](reports/experiment-1-lazy-boundary/candidate-after-zoom.png)

### Regression suites

- Both TypeScript/Vite builds passed. Lint exited successfully with existing warnings. Module boundaries, production isolation, composition, Inspector composition, generic model Inspector, model resource, model preparation, route and spatial checks passed. The browser caption-recovery and canvas navigation suites passed. [Baseline build](reports/experiment-1-lazy-boundary/baseline-build.log) · [Candidate build](reports/experiment-1-lazy-boundary/candidate-build.log) · [Lint](reports/experiment-1-lazy-boundary/regression-lint.log) · [Composition](reports/experiment-1-lazy-boundary/regression-composition.log) · [Inspector composition](reports/experiment-1-lazy-boundary/regression-inspector-composition.log) · [Generic Inspector](reports/experiment-1-lazy-boundary/regression-model-inspector.log) · [Model resource](reports/experiment-1-lazy-boundary/regression-model-resource.log) · [Model preparation](reports/experiment-1-lazy-boundary/regression-model-preparation.log) · [Navigation](reports/experiment-1-lazy-boundary/regression-navigation.log) · [Spatial](reports/experiment-1-lazy-boundary/regression-spatial.log) · [Reduced-motion recovery](reports/experiment-1-lazy-boundary/regression-browser-failure.log) · [Canvas navigation](reports/experiment-1-lazy-boundary/regression-browser-canvas.log)
- The full suite passed its isolation, routing, transition and listening-runtime checks before stopping at the known missing legacy audio activity fixture. The separate Inspector suite failed the demonstration-playback restoration assertion on both the candidate and a reconstituted baseline. These two broader suites are incomplete. [Full suite](reports/experiment-1-lazy-boundary/regression-full.log) · [Baseline Inspector assertions](reports/experiment-1-lazy-boundary/regression-baseline-inspector.log) · [Candidate Inspector assertions](reports/experiment-1-lazy-boundary/regression-inspector.log)

## Acceptance and next experiment

The candidate meets the lifecycle and initial-load goals. The model lazy retry loop disappears, the code-warm host commits with the Inspector, and model resources are requested earlier while preserving stage-before-fetch and readiness-before-reveal. Target asset identity and cache behavior stayed verified. The observed Map animation gap means overall acceptance requires review. This is a desktop measurement with an isolated native Safari smoke and a synthetic playback check. It leaves device-level perception, cross-browser cadence and real audible continuity unverified.

Evaluate **studio preparation independently next**. The first test should compare the current studio against an offline-prefiltered environment that matches the existing HDR CubeUV/PMREM layout and preserves per-renderer ownership. Measure the outgoing animation gap, reveal timing and reflection fidelity without adjusting choreography. Moving GLB acquisition earlier can help the remaining cold wait, but it does not address the PMREM hitch exposed by this candidate. This experiment ends with the boundary consolidation and its measurements.
