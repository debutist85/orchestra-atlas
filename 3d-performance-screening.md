# Orchestra Atlas — Stage B1 broad 3D model performance screening

## Executive summary

The hardware Chromium screening produced **48 valid cold-entry timings**, **16 verified visual companions** and **15 separate responsiveness trials** for the selected pinned assets. Flute had the highest median Explore-to-ready time at **2,825.6 ms**, and Clarinet the lowest at **1,053.2 ms**. Delivery generally explained the overall ordering. Trombone and Bassoon had the most post-body work, dominated by texture scheduling waits. In the responsiveness runs the largest callback gaps overlapped stage initialization, which points to a different question from aggregate texture latency.

[Primary raw trials](reports/stage-b1-model-benchmark/primary/trials.json) · [Comparative JSON](reports/stage-b1-model-benchmark/comparative-summary.json) · [Comparative CSV](reports/stage-b1-model-benchmark/comparative-summary.csv) · [Environment](reports/stage-b1-model-benchmark/environment.json)

## Environment and asset identity

The production build came from clean commit `9beb956bd14a221a9a95f3259fb1ab1f01e43808`. Build asset SHA-256 values were sorted by filename and hashed together as build ID `a488260b6bcac63ea6959681fc44c7dff71e82aabaa8f37ae42775d9a9779339`. The app ran in Chrome 159.0.8154.113 using ANGLE Metal on a 32 GiB arm64 Apple M1 Pro and macOS 27.3 (26C62). Each record includes browser version, WebGL backend, GPU flags, dimensions, launch arguments and the dedicated profile path. The viewport was 1200 × 800 CSS pixels at DPR 1, normal motion, playback paused, CPU multiplier 1 and no artificial network shaping.

The setup probe reported AC power with a discharging battery. The matrix-start snapshot reported battery power at 69%, with low-power mode disabled in both power profiles. Power source was not sampled per attempt. The internal display resolution was identifiable, with no reliable hardware refresh-rate value in the startup probe. Responsiveness trials use their own observed pre-request browser cadence. The previous dedicated Blender listener was inactive. The benchmark launched no Blender, encoder or concurrent benchmark session. Background OS activity, temperature, upstream routing and the CDN state were not controlled. [Build and environment metadata](reports/stage-b1-model-benchmark/environment.json)

The app used the same local production proxy setup as Stage 1. `VITE_MEDIA_URL=/__media` and `VITE_LOCAL_MODELS=false` were fixed at build time, then Vite preview ran with the existing configured public R2 base. Before timing, the current catalogue and route resolver yielded 17 identities and 16 distinct model URLs. The corresponding proxied GETs all matched Stage A SHA-256, byte length and ETag. The Violin case represents its shared Violin/Viola object. No Blender round-trip or experimental asset entered the matrix. Each timed response was matched to the preverified local URL, instrument ID, body length and pinned ETag using existing events and headers, with no additional request or hashing during timing. This is controlled proxy delivery with a real upstream fetch when the proxy needs one. It is not direct browser-to-R2 production delivery. [Delivery and identity evidence](reports/stage-b1-model-benchmark/asset-identity.json) · [Stage A manifest](reports/stage-a-model-inventory/runtime-asset-manifest.json)

The prior inventory confirms Flute at 484,340 triangles and 14,864,312 bytes, Trombone at 58 parsed texture objects, Bassoon with the largest estimated mipmapped footprint, Timpani with the largest encoded image payload and Clarinet with the smallest total file. None of the current GLBs declares geometry compression. These facts predate this screening’s timing measurements. [Stage A inventory](3d-asset-inventory.md) · [Machine-readable structure](reports/stage-a-model-inventory/instrument-models.json) · [Stage A CSV](reports/stage-a-model-inventory/instrument-models.csv)

## Method, trial order and validity

Chromium ran sequentially, with one new process and temporary profile per attempt. It loaded a fresh production Map document at the instrument selection route and used a real pointer click on the visible Explore action. The benchmark verified a fresh stage, a resource-cache miss, an actual browser network transfer, a single matching target GLB request, and no prior target request or Inspector inspection. The post-run validation also checked that the three Inspector lazy-import intervals occurred after acceptance and that the corresponding named chunks were absent from startup script resources. WebGL contexts and app caches were fresh per browser process. The proxy host, OS page and DNS caches, GPU-driver shader caches and upstream CDN caches were outside that isolation. The preflight verified every asset and may have warmed upstream caches.

The seeded round order uses Fisher–Yates and the runner’s integer generator, seed `271828`. There is one attempt slot per unique GLB in each of three primary rounds. Invalid delivery or infrastructure attempts are retained and can be retried once. Application failures, presentation failures, unresolved post-Explore timeouts and valid slow trials are not retried automatically. A pin mismatch stops the run and preserves its raw record. [Primary plan and exact order](reports/stage-b1-model-benchmark/primary/plan.json) · [Failures and invalid trials](reports/stage-b1-model-benchmark/failed-trials.json)

The headline measurement is accepted Explore to public model readiness. Reveal start and transition settlement are separate timestamps. The resource span is the app resource request through ArrayBuffer availability. Browser Resource Timing response start to response end is the observed transfer interval. The fetch-response and body-consumption spans can include buffering or scheduling and must be read alongside the browser-delivery record. The Aggregate GLTFLoader interval includes parsing and decoding without attempting to split geometry and image work. The Atlas configure span includes bounds work. The existing observer has no separate bounds timer. Overview sampling, camera fits and subsequent fit revisions are recorded separately. Texture-loop elapsed, accumulated yield waits and CPU texture calls are distinct. Texture initialization uses one yield per initialization plus a separate pre-compile yield. The shader span follows the existing compilation promise. First renderer call to CPU return is a submission measure. The runner captures the first successful nonzero-size render, public ready, reveal and settlement without GPU synchronization. A total is always derived from its endpoints. [Stage 0 timing audit](3d-benchmark-audit.md) · [Stage 1 measurement semantics](3d-benchmark-infrastructure.md#instrumentation-and-measurement-boundaries)

## Reproduction and infrastructure

The production build was made before runner-only edits. From the repository root, with the original project public media URL configured in Vite’s local environment:

```sh
base="$PWD/reports/stage-b1-model-benchmark"
VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false npm run build -- --outDir "$base/build"
npm run preview -- --outDir "$base/build" --host 127.0.0.1 --port 4176 --strictPort
```

Before using the saved target file, resolve the catalogue again if the application revision or model records changed. Fetch each pinned `targets[].url` once through the proxy with `Accept-Encoding: identity`, compute SHA-256 and compare it with `sha256`, and match the byte length and ETag. Do not start timed trials with mismatches. The recorded routing map and exact pins are in [asset-identity.json](reports/stage-b1-model-benchmark/asset-identity.json).

```sh
sh reports/stage-b1-model-benchmark/reproduce.sh \
  reports/stage-b1-model-benchmark/asset-identity.json \
  reports/stage-b1-model-benchmark-repeat
node reports/stage-b1-model-benchmark/summarize.mjs
```

The reproduction script emits new raw captures. To recompute its summaries in a new directory, copy the summarizer and verified asset-identity file into that directory, then add a manual visual-review file keyed by route once the companion screenshots are reviewed. The benchmark runner changes are confined to [the existing runner](tests/model-performance-browser.mjs), [the existing injected observer](tests/model-benchmark-observer.js), and [the opt-in responsiveness observer](tests/model-benchmark-responsiveness.js). They add seeded round ordering, standalone trial modes, version pin checks, a bounded retry policy, persisted launch arguments and failure classification. The diagnostic script is injected only into diagnostic browser documents. The normal application bundle, audio, renderer, assets and schedule are unchanged.

## Primary performance ranking

All 48 primary slots yielded valid measurements on the first attempt. There were no application, infrastructure, delivery, presentation or asset-identity failures. The 16 visual and 15 responsiveness attempts also completed on the first try. No records were excluded. The ranks below are based on per-asset medians. A high range is an observed spread, not a confidence interval. A dagger marks spread greater than 25% of that asset’s median.

| Rank | Asset | Round 1 (ms) | Round 2 (ms) | Round 3 (ms) | Median (ms) | Min–max (ms) | Range (ms) | Valid / attempts |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | Flute † | 3307.9 | 2825.6 | 2522.2 | **2825.6** | 2522.2–3307.9 | 785.7 | 3/3 |
| 2 | Violin | 1895.0 | 1907.0 | 1588.1 | **1895.0** | 1588.1–1907.0 | 318.9 | 3/3 |
| 3 | Unpitched percussions † | 2531.8 | 1874.8 | 1612.1 | **1874.8** | 1612.1–2531.8 | 919.7 | 3/3 |
| 4 | Piano † | 2376.3 | 1873.2 | 1577.4 | **1873.2** | 1577.4–2376.3 | 798.9 | 3/3 |
| 5 | Pitched percussions † | 1747.8 | 2183.7 | 1488.6 | **1747.8** | 1488.6–2183.7 | 695.1 | 3/3 |
| 6 | Trombone | 1509.7 | 1710.0 | 1678.5 | **1678.5** | 1509.7–1710.0 | 200.3 | 3/3 |
| 7 | Horn | 1878.3 | 1641.1 | 1479.5 | **1641.1** | 1479.5–1878.3 | 398.8 | 3/3 |
| 8 | Oboe | 1864.6 | 1634.8 | 1507.4 | **1634.8** | 1507.4–1864.6 | 357.2 | 3/3 |
| 9 | Contrabass | 1462.6 | 1608.1 | 1623.3 | **1608.1** | 1462.6–1623.3 | 160.7 | 3/3 |
| 10 | Bassoon | 1551.1 | 1372.2 | 1583.3 | **1551.1** | 1372.2–1583.3 | 211.1 | 3/3 |
| 11 | Timpani † | 1298.3 | 1294.9 | 1713.4 | **1298.3** | 1294.9–1713.4 | 418.5 | 3/3 |
| 12 | Trumpet | 1278.5 | 1156.2 | 1246.5 | **1246.5** | 1156.2–1278.5 | 122.3 | 3/3 |
| 13 | Tuba | 1475.1 | 1216.3 | 1242.7 | **1242.7** | 1216.3–1475.1 | 258.8 | 3/3 |
| 14 | Harp | 1255.4 | 1196.6 | 1050.1 | **1196.6** | 1050.1–1255.4 | 205.3 | 3/3 |
| 15 | Cello † | 1321.4 | 875.2 | 1112.7 | **1112.7** | 875.2–1321.4 | 446.2 | 3/3 |
| 16 | Clarinet | 1183.7 | 1053.2 | 1030.9 | **1053.2** | 1030.9–1183.7 | 152.8 | 3/3 |

The fastest observed individual entry was Cello at 875.2 ms. Clarinet had the lowest median. Flute held the highest median, but its low end overlapped the high end of Snare drum by about 10 ms. Violin, Snare drum and Piano were separated by only 21.8 ms in their medians despite much larger within-asset ranges. Similar ranks in this set are not reliable orderings across environments.

## Phase comparisons

Each numbered cell shows median milliseconds and rank for that phase, slowest first. Post-body is the directly observed ArrayBuffer-to-ready interval. Separate phase medians need not sum to the median total. Median request-to-reveal was the same as ready at this clock precision for all assets. Settlement added about 850 ms at the median across all primary trials, with 731.7–856.5 ms observed.

| Asset | Resource | Parse | Texture prep | Yield waits | Shader | First render CPU | Settlement | Post-body | Objects |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Flute | 2128.5 (#1) | 12.7 (#14) | 2.5 (#15) | 1.8 (#15) | 24.4 (#6) | 8.9 (#1) | 3668.6 (#1) | 82.9 | 1 |
| Violin | 1208.8 (#2) | 21.1 (#7) | 11.4 (#14) | 9.1 (#14) | 23.1 (#11) | 2.2 (#13) | 2742.9 (#2) | 79.5 | 3 |
| Unpitched percussions | 1023.9 (#5) | 23.8 (#5) | 132.7 (#5) | 123.9 (#5) | 25.4 (#4) | 5.4 (#3) | 2720.5 (#3) | 216.3 | 18 |
| Piano | 1134.8 (#3) | 17.7 (#9) | 98.6 (#7) | 94.6 (#7) | 25.8 (#2) | 5.7 (#2) | 2719.3 (#4) | 176.1 | 14 |
| Pitched percussions | 1035.7 (#4) | 19.6 (#8) | 12.2 (#13) | 10.4 (#13) | 23.0 (#12) | 2.5 (#10) | 2599.2 (#5) | 76.7 | 3 |
| Trombone | 598.5 (#9) | 29.7 (#2) | 469.2 (#1) | 458.6 (#1) | 12.8 (#15) | 2.8 (#8) | 2526.8 (#6) | 537.5 | 58 |
| Horn | 1014.7 (#6) | 17.0 (#11) | 48.9 (#11) | 43.8 (#11) | 24.1 (#7) | 2.6 (#9) | 2491.4 (#7) | 113.5 | 8 |
| Oboe | 841.0 (#7) | 16.9 (#12) | 66.5 (#9) | 59.0 (#9) | 25.7 (#3) | 4.4 (#4) | 2481.7 (#8) | 145.2 | 10 |
| Contrabass | 711.3 (#8) | 26.4 (#3) | 190.0 (#4) | 177.1 (#4) | 24.1 (#8) | 2.4 (#12) | 2455.0 (#9) | 261.6 | 24 |
| Bassoon | 508.4 (#12) | 30.6 (#1) | 297.3 (#2) | 281.4 (#2) | 27.1 (#1) | 3.5 (#6) | 2401.8 (#10) | 382.1 | 37 |
| Timpani | 584.5 (#10) | 24.3 (#4) | 122.2 (#6) | 95.4 (#6) | 23.7 (#10) | 2.5 (#11) | 2146.5 (#11) | 187.6 | 16 |
| Trumpet | 505.3 (#13) | 14.6 (#13) | 90.5 (#8) | 85.8 (#8) | 12.4 (#16) | 1.5 (#14) | 2099.1 (#12) | 138.8 | 12 |
| Tuba | 435.5 (#14) | 23.0 (#6) | 223.5 (#3) | 210.3 (#3) | 24.9 (#5) | 3.0 (#7) | 2091.7 (#13) | 296.2 | 28 |
| Harp | 522.6 (#11) | 7.1 (#16) | 1.5 (#16) | 1.4 (#16) | 13.1 (#14) | 3.6 (#5) | 2046.5 (#14) | 39.1 | 1 |
| Cello | 400.4 (#15) | 17.2 (#10) | 16.4 (#12) | 14.6 (#12) | 24.0 (#9) | 1.2 (#16) | 1964.8 (#15) | 76.9 | 3 |
| Clarinet | 381.7 (#16) | 10.3 (#15) | 52.1 (#10) | 48.7 (#10) | 22.9 (#13) | 1.3 (#15) | 1903.2 (#16) | 103.9 | 8 |

## Asset-specific classification

Labels describe observed medians in this configuration. “Texture-scheduling-heavy” identifies models with larger accumulated yields relative to their post-body time. A relative first-render or initializer label identifies a cohort outlier even when that phase is a small fraction of overall time. Mixed and lightweight labels are descriptive, with no universal threshold or GPU attribution.

| Asset | Observed profile | Evidence |
|---|---|---|
| Flute | transfer-dominated, first-render-heavy relative to peers | 2129 ms resource, 83 ms post-body, 8.9 ms first render (highest median). |
| Violin | transfer-dominated | 1209 ms resource vs 80 ms post-body with three texture objects. |
| Unpitched percussions | mixed | 1024 ms resource and 124 ms yield wait; very broad observed range. |
| Piano | transfer-dominated, mixed preparation | 1135 ms resource and 176 ms post-body; broad observed range. |
| Pitched percussions | transfer-dominated | 1036 ms resource vs 77 ms post-body; broad observed range. |
| Trombone | texture-scheduling-heavy, mixed | 459 ms yield wait and 538 ms post-body, both highest median. |
| Horn | transfer-dominated | 1015 ms resource vs 114 ms post-body. |
| Oboe | transfer-dominated | 841 ms resource and 145 ms post-body. No dominant shader cost despite fragmentation. |
| Contrabass | mixed, texture-scheduling-heavy | 711 ms resource and 177 ms yield wait. |
| Bassoon | texture-scheduling-heavy | 281 ms yield waits; highest median aggregate parse at 30.6 ms remains a smaller component. |
| Timpani | mixed, texture-initialization-heavy relative to peers | 26.0 ms median CPU initializer time, highest. Yields are larger at 95 ms. |
| Trumpet | mixed | 505 ms resource, 86 ms yield wait and short shader span; no dominant post-body CPU cost. |
| Tuba | texture-scheduling-heavy | 210 ms yield waits out of 296 ms post-body. |
| Harp | lightweight preparation reference | Single texture and 39 ms median post-body despite 114k triangles. |
| Cello | lightweight reference, variable | 400 ms resource and 77 ms post-body; 446 ms observed readiness range. |
| Clarinet | lightweight transfer reference | Smallest GLB, 382 ms resource, lowest overall median. |

## Structure and runtime findings

Spearman coefficients use 16 asset medians with averaged ranks for ties. They are exploratory associations. Payload, material structure, image dimensions and network conditions are coupled. [All paired coefficients](reports/stage-b1-model-benchmark/comparative-summary.json)

| Observation | Spearman ρ |
|---|---:|
| GLB size and response transfer duration | 0.976 |
| Geometry bytes and response transfer duration | 0.779 |
| GLB size and aggregate parsing | 0.088 |
| Geometry bytes and aggregate parsing | −0.426 |
| Encoded image bytes and aggregate parsing | 0.815 |
| Triangle count and first-render CPU duration | 0.530 |
| Runtime texture objects and accumulated yield waits | 0.996 |
| Runtime texture objects and CPU texture initialization | 0.904 |
| Estimated mipmapped footprint and CPU texture initialization | 0.980 |
| Material count and shader promise duration | 0.244 |
| Primitive count and shader promise duration | 0.427 |
| Explore-to-ready and resource duration | 0.950 |
| Explore-to-ready and post-body duration | 0.056 |

**Geometry and transfer.** Flute led overall, with a 2,128.5 ms resource span and 1,972.9 ms response transfer. It had one texture object and needed 82.9 ms from ArrayBuffer to ready. Its aggregate parse was 12.7 ms, near the lower end despite the largest geometry payload. The 8.9 ms first-render CPU median was the highest, ahead of Piano and Snare drum. Flute is the strongest candidate for investigating transfer reduction. Flute and Piano can help distinguish byte savings from changes to topology and first submission. The submission data does not determine GPU draw cost.

**Texture preparation.** Trombone reproduced all 58 objects and the Stage 1 yield behavior. Its median texture loop was 469.2 ms, with 458.6 ms accumulated yield wait and 10.0 ms measured CPU initialization. Stage 1 observed 456.8 ms of yield waits in its single primary comparison. Trombone led post-body time at 537.5 ms despite a 598.5 ms resource span. Bassoon was second post-body at 382.1 ms, with 37 objects, 281.4 ms of yields, 16.9 ms of CPU initialization and the highest aggregate parse median at 30.6 ms. Tuba and Contrabass also stand out on scheduling. The number of objects determines the number of deliberate yield points in the current texture loop. The association does not establish how a different scheduler would affect responsiveness.

**Image payload and initializers.** The higher image-payload association with aggregate parsing is consistent with the loader’s bundled image work. The observer cannot isolate decoding or assign the correlation to it. Timpani’s highest encoded image payload coexisted with a relatively short 584.5 ms resource span and the highest CPU texture initialization median at 26.0 ms. Its waits still exceeded initializer time. Bassoon’s estimated footprint and CPU initializer rank make it a useful texture-memory case. A rough footprint estimate does not measure native memory, GPU residency or upload time. Harp was unexpectedly light after bytes arrived, at 39.1 ms post-body with one texture, despite 114k triangles.

**Material structure and startup.** The shader promise medians spanned 12.4–27.1 ms, with parallel shader compilation available in all 48 primary trials. Material and primitive counts were weak standalone proxies for shader duration. Preparation can also vary with driver state and program readiness. Across the 48 trials the accepted request-to-resource span had a 571.9 ms median and 404.2–639.1 ms observed range. The existing model-module-end-to-stage-start marks left a 505.6 ms median gap, with 328.2–574.2 ms observed. The marks locate that time before model loading. They cannot assign it to Suspense, render scheduling, presentation state or any other individual cause. It warrants focused measurement independent of asset changes.

## Responsiveness companion results

The five-asset matrix used three fresh A trials per asset after the visual series. A fixed-size timestamp buffer was written once per rAF callback. A separate PerformanceObserver collected Long Tasks entries where supported. The recorder ran for about 755–759 ms before acceptance, then stopped at settlement. Interval stats only include callbacks completely inside the measured window. The nominal period comes from the median complete pre-request interval in each trial. The thresholds use that period per trial. Full per-trial distributions and preparation overlaps are in the [diagnostic summary](reports/stage-b1-model-benchmark/responsiveness-summary.json), with timestamps in the [raw records](reports/stage-b1-model-benchmark/responsiveness/trials.json).

| Asset | rAF median (ms, range of trial medians) | Maximum gap by round (ms) | >2× nominal | >3× nominal | >50 ms | >100 ms | Long tasks / total observed ms |
|---|---:|---|---:|---:|---:|---:|---:|
| Flute | 8.30–8.30 | 40.90, 49.40, 50.00 | 9 | 4 | 0 | 0 | 0 / 0.0 |
| Violin | 8.30–8.30 | 42.30, 49.50, 41.90 | 3 | 3 | 0 | 0 | 0 / 0.0 |
| Trombone | 8.30–8.30 | 50.10, 49.70, 41.40 | 4 | 3 | 1 | 0 | 0 / 0.0 |
| Bassoon | 8.30–8.30 | 41.40, 40.90, 49.60 | 3 | 3 | 0 | 0 | 0 / 0.0 |
| Clarinet | 8.30–8.30 | 40.90, 41.70, 49.30 | 3 | 3 | 0 | 0 | 0 / 0.0 |

The nominal callback period was about 8.3 ms. This is roughly 120 Hz callback cadence in the diagnostic window, not a separately verified fixed refresh rate. Every trial’s largest complete gap overlapped stage initialization. Trombone’s sole gap above 50 ms, at 50.1 ms, also overlapped the beginning of fetch. No largest gap overlapped the texture-yield sequence. The cumulative waits and worst callback gaps support separate latency questions. The Long Tasks API was available and reported zero entries. This does not establish uninterrupted responsiveness or rule out missed frames. The rAF observer slightly increases callback work. The browser may batch rendering and execute work in other processes. These samples do not measure displayed-frame drops, exact GPU execution, audio behavior or effects of foreground load elsewhere.

## Visual companions

All 16 companions passed the pixel comparison and were manually reviewed. Each full image shows the intended model in its desktop overview with visible surfaces and the settled miniature Map. Each raw record confirms the correct Explore route, settled callback, caption and available miniature, with no error state or resource failure. This validates readiness through the visible end of the actual transition. It does not provide a frame-by-frame transition review or an exact time of first visible presentation. The overlapping captions visible on the Marimba and Snare drum captures did not obscure the identity or invalidate model readiness. [First eight captures](reports/stage-b1-model-benchmark/visual/contact-1.png) · [Second eight captures](reports/stage-b1-model-benchmark/visual/contact-2.png) · [Per-asset review](reports/stage-b1-model-benchmark/visual-review.json) · [Individual visual trial data and paths](reports/stage-b1-model-benchmark/visual/trials.json)

## Validation and limitations

- Production build and isolation passed. The spatial, composition and focused listening runtime tests passed, as did syntax and whitespace checks. Spatial testing printed the existing ancillary sandbox WebSocket bind warning. Lint completed with existing project warnings. [Regression logs](reports/stage-b1-model-benchmark)
- The 48 browser timings and all companion trials verified cache and pinned version evidence. The record checks reconciled distinct profiles/documents, round membership, monotonic milestones, before-click request history and cold Inspector chunks. App acceptance and completion signals were used directly. No production source changed.
- Hardware-accelerated desktop Chromium, a single configuration, an unthrottled proxy and three samples per asset limit generalizability. The upstream connection and network load are uncontrolled, making ranges more informative than close ranks. The study does not establish tails, statistically significant differences, mobile rankings or direct CDN throughput.
- No Safari cache run, active playback comparison or real-playback continuity measurement was attempted in B1. The Stage 1 broader audio browser regression remains unresolved, despite the passing focused listening runtime check. The Stage 1 minimally instrumented spot check does not bound instrumentation overhead here. No fresh instrumentation overhead comparison is inferred from the companion series. [Stage 1 limitations](3d-benchmark-infrastructure.md#overhead-and-limits)

## Recommended Stage B2 matrix

- **Primary hardware Chromium panel.** Keep Flute, Violin, Trombone, Bassoon, Timpani and Clarinet. Five valid repetitions per asset per scenario A–D gives 120 timing trials across 24 asset/cache cells. Reuse up to 18 matching B1 A trials if the build, pins, proxy, renderer, viewport, motion, audio, cache evidence and relevant machine conditions match. That leaves 102 fresh trials in the full reuse case. Keep each scenario’s actual cache verification and do not infer CPU or GPU costs by subtraction. Use Tuba as a targeted scheduling contrast if needed. Snare drum is an optional transfer-variance check with a small predeclared A-only repeat budget, outside the principal panel.
- **Network and direct delivery.** Add five A trials and a five-trial isolated C comparison for Flute and Trombone under one pinned network preset if feasible. For direct delivery, first verify an approved application origin, its CORS and TAO behavior and the same asset identity outside timing. The localhost-origin CORS failure from Stage 1 is an expected constraint. If authorized direct measurements are possible, collect a separate small series and never fold direct CDN or revalidation results into the localhost group. When TAO is absent, mark restricted browser timing fields and use available browser network evidence.
- **Native Safari.** Start with Flute, Violin and Trombone for A and D, three verified repetitions each. Extend the most decision-relevant Safari pair to five, then add a targeted B/C check after confirming first transfer/new document and actual HTTP hit or revalidation on the native browser. Preserve failed or unverified cache attempts. Keep browser populations separate.
- **Responsiveness and playback.** Repeat the diagnostic configuration on Trombone and Bassoon for scheduling, and Flute for first submission. Add controlled paused versus playing comparisons on Trombone and Violin with five matched attempts per state under a single chosen cache/network condition. Validate the existing synthetic playback path first. Track the prior broader audio regression separately and keep playback conclusions provisional if transport or continuity evidence cannot be established. Use authorized media and an active transport verification for separate audible checks.
- **Overhead and startup.** Compare five detailed and five endpoint-only A samples for one geometry case and one texture case using seeded order. Separate diagnostic-frame sampling from timing, and retain separate visual companions. Investigate the pre-resource interval with scoped evidence around lazy completion, component commit and stage effect scheduling. Inspect the longest constructor-window gaps on both browsers before assigning a cost to any sub-step.

Flute’s transfer is the largest measured model-specific lever in this cohort. Trombone and Bassoon offer the strongest cases for testing how much elapsed latency can be removed from texture scheduling. Timpani is the CPU initializer contrast. The pre-resource delay and stage-window callback gaps deserve focused attribution independently of asset optimization. B1 stops at these measurements and recommendations.
