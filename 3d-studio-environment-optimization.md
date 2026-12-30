# Orchestra Atlas — Precomputed studio environment experiment

## Executive summary

**Revise before adoption.** The offline atlas removed procedural PMREM from every verified candidate trial. Median cold stage setup dropped from **39.3 to 6.7 ms**, and the median longest outgoing Map frame gap dropped from **42.5 to 16.6 ms**. Rendered lighting matched closely across five instruments and the candidate worked in native Safari.

The first offline entry adds a **1.19 MB** compressed transfer. Under the tested 10 Mbps downlink, public readiness was **0.97 s later for Clarinet** and **1.01 s later for Trombone**, despite overlapping the atlas and GLB transfers. Code-warm entry reused the decoded atlas without a second transfer. The procedural path remains the default while the offline path stays independently selectable.

## Scope and implementation

Both variants use Experiment 1’s single stable Inspector feature boundary. The control is a fresh production build with the procedural studio. The candidate activates through Vite build mode `studio-experiment`; the default build remains procedural. The offline texture and compressed derivatives live in the experiment artifact directory, outside the production asset catalogue. The candidate preview alone receives a copy of the gzip bytes at the experimental route. That route uses a `.bin` extension so Vite serves the compressed payload as data rather than transparently applying HTTP Content-Encoding. The preliminary double-decompression failure and its procedural fallback records are retained and excluded from offline results. [Experiment 1](3d-lazy-boundary-optimization.md) · [B1.2 diagnostics](3d-lifecycle-diagnostics.md) · [Preparation lifecycle](3d-preparation-lifecycle-audit.md) · [Benchmark infrastructure](3d-benchmark-infrastructure.md) · [Delivery pilot](reports/experiment-2-studio/offline-precompressed-pilot/trials.json)

Atlas begins one cache-owned atlas acquisition during candidate stage setup. The existing session still starts the GLB only after stage construction. GLB transfer and parse can proceed while the atlas loads and decodes. After configuring the attached model and before the existing texture and shader preparation, the generic session invokes its optional scene-preparation callback. The callback waits for the atlas, checks the session generation and initializes a per-stage environment texture. The frame and transition gates remain where they were. An acquisition or upload error selects the existing procedural environment and emits an explicit fallback mark. A rejected acquisition is evicted. The 20-second fetch signal bounds a stalled network request. An exiting stage can leave a bounded shared acquisition in flight, but its stale callback cannot create or attach a texture. [Instrument stage](src/modules/instrument-inspector/scene/instrument-stage.ts) · [Atlas loader](src/modules/instrument-inspector/scene/precomputed-studio.ts) · [Session gate](src/lib/model-inspector/model-session.ts)

The document cache owns at most one decoded **6 MiB** CPU array and one pending acquisition. The gzip payload is temporary and drops out of the loader’s scope after decode. Each renderer owns one **6 MiB** RGBA16F GPU texture allocation, excluding implementation overhead. Stage disposal clears the scene’s environment and disposes that texture before renderer teardown. The CPU array is retained for re-entry until document unload. Browser-side decompressor/native upload scratch memory was not measured.

## Exact studio reference

The generator calls the existing `createStudioEnvironment` on pinned Three.js r186 and reads the CubeUV render target offline in hardware Chromium. The capture uses origin (0, 0, 0), near 0.1, far 100, sigma 0.04 and the default 256 px cube faces. The array is 768 × 1024 RGBA binary16 in little-endian order with WebGL’s bottom row first. The live texture uses linear sRGB, no output tone mapping baked into the capture, `CubeUVReflectionMapping`, clamp-to-edge, linear magnification and minification, no Y flip and no hardware-generated mip chain. Three packs six faces into its CubeUV layout, with levels 256 through 16 and six extra 16 px GGX roughness levels. The WebGL PBR environment lookup in `WebGLEnvironments.getPMREM` only converts equirectangular and ordinary cube mappings, so the supplied CubeUV texture goes directly to sampling. No runtime readback is used. [Bake tooling](scripts/studio-environment/generate.mjs) · [Browser generator](scripts/studio-environment/generate.js) · [Bake metadata](reports/experiment-2-studio/studio-metadata.json)

The pinned RoomEnvironment scene is translated by (0, −3.5, 0). It has a back-facing unit cube transformed to position (−0.757, 13.219, 0.717) and scale (31.713, 28.305, 28.591), and six standard-material box instances. It uses a white point light at local (0.418, 16.199, 0.300), intensity 900, range 28, decay 2. Its six softbox meshes have black base color, white emissive color and no rotation. All coordinates below are local to the translated environment scene.

| Instance | Position | Y rotation (rad) | Scale |
| --- | --- | ---: | --- |
| Box 1 | (−10.906, 2.009, 1.846) | −0.195 | (2.328, 7.905, 4.651) |
| Box 2 | (−5.607, −0.754, −0.758) | 0.994 | (1.970, 1.534, 3.955) |
| Box 3 | (6.167, 0.857, 7.803) | 0.561 | (3.927, 6.285, 3.687) |
| Box 4 | (−2.017, 0.018, 6.124) | 0.333 | (2.002, 4.566, 2.064) |
| Box 5 | (2.291, −0.756, −2.621) | −0.286 | (1.546, 1.552, 1.496) |
| Box 6 | (−2.193, −0.369, −5.547) | 0.516 | (3.875, 3.487, 2.986) |

| Softbox | Emissive intensity | Position | Scale |
| --- | ---: | --- | --- |
| −X right | 50 | (−16.116, 14.37, 8.208) | (0.1, 2.428, 2.739) |
| −X left | 50 | (−16.109, 18.021, −8.207) | (0.1, 2.425, 2.751) |
| +X | 17 | (14.904, 12.198, −1.832) | (0.15, 4.265, 6.331) |
| +Z | 43 | (−0.462, 8.89, 14.520) | (4.38, 5.441, 0.088) |
| −Z | 20 | (3.235, 11.486, −12.541) | (2.5, 2, 0.1) |
| +Y | 100 | (0, 20, 0) | (1, 0.1, 1) |

The per-instrument values remain applied after studio generation. The defaults are Neutral tone mapping, exposure 1 and environment intensity 1. Horn uses Neutral, 0.75 and 1.3. Harp uses Neutral, 1.35 and 1.8. The scene hemisphere, key and rim lights and asset materials are unchanged. [Lighting settings](src/modules/instrument-inspector/scene/instrument-lighting.ts) · [Inspector defaults](src/modules/instrument-inspector/config.ts)

## Fidelity and format decision

Two independent target generations in the same hardware Chrome context produced **zero differing half components** and zero maximum absolute error. ANGLE Metal on Apple M1 Pro exposed half-float readback directly. 46,182 red texels carried finite values above 1. The raw reference is 6,291,456 bytes and its SHA-256 is `f295005d65dfd28600462dd96c98a1e70422787e6f3911b4cabedb56529a3148`. Exact agreement between GPU vendors and shader implementations was outside the bake comparison. [Raw atlas](reports/experiment-2-studio/studio-r186.rgba16f) · [Selected gzip atlas](reports/experiment-2-studio/studio-r186.rgba16f.gz) · [Checksums](reports/experiment-2-studio/studio-metadata.json)

### Storage formats

| Representation | Transfer payload (B) | Chrome median decode (ms) | Explicit application buffers near decode (B) | Precision |
| --- | ---: | ---: | ---: | --- |
| Raw RGBA16F | 6,291,456 | 0.0 | 6,291,456 | Exact typed-array view |
| Gzip RGBA16F | 1,194,600 | 9.1 | 7,486,056 | Zero differing bytes |
| Deflate RGBA16F | 1,194,588 | 9.0 | 7,486,044 | Zero differing bytes |
| Brotli RGBA16F | 751,030 | — | — | Lossless encoding; native JS decode branch unavailable in tested Chrome |

The microbenchmark timed seven in-memory runs and excludes network and GPU upload. Explicit application buffers include encoded input and a fixed output array; Blob backing storage, native decoder chunks and renderer upload copies are outside that estimate. All successful representations upload the same 6 MiB texture and add zero JavaScript decoder dependencies. Raw requires no decode but transfers the full atlas. Deflate saves 12 bytes and changes transport conventions for negligible gain. Gzip used the built-in decoder in hardware Chromium and native Safari. Browser-managed HTTP Brotli delivery is a separate representation path and was not benchmarked. Half-float EXR could carry the required values, but would add loader code and format/orientation handling to recover the same packed atlas. It was left outside this bounded comparison. [Measured format trials](reports/experiment-2-studio/browser-formats.json) · [Format probe](scripts/studio-environment/formats.js)
### Matched Inspector views

Control and offline views used the same production camera, model pose, material settings and 1200 × 800 DPR 1 viewport. Comparing visible and canvas-hidden companion images isolates the model contribution. The shared model mask had identical 8-bit RGB on **100%** of pixels for Flute and Trombone. Violin, Clarinet and Bassoon had mask overlap of at least **99.94%** and at least **99.65%** exact shared RGB. Worst mean absolute difference was **0.014 out of 255 per channel**. The slight differences in wood and dark-material captures do not establish a different highlight or color response. The inspected screenshots showed the same reflection positions and shapes, sheen, visible dark details and framing. Matched rotated, zoomed and Mouthpiece views each had zero full-frame pixels differing by more than three RGB levels. [Image analysis](reports/experiment-2-studio/image-comparison.json) · [Control overview captures](reports/experiment-2-studio/control-visual) · [Offline overview captures](reports/experiment-2-studio/offline-visual) · [Control close-up](reports/experiment-2-studio/control-interaction-mouthpiece.png) · [Offline close-up](reports/experiment-2-studio/offline-interaction-mouthpiece.png)
## Initial Map dependency and payload impact

The manifest closure for initial Map loads still contains five JS requests and one stylesheet. The candidate adds no atlas, loader or Inspector-only module to that closure. The initial raw JS total changed from 1,269,807 to 1,269,838 B, and its summed gzip estimate changed from 353,352 to 353,351 B. Initial CSS remained 66,564 B raw. Deferred Inspector JS was 165,383 versus 167,286 B raw and 50,602 versus 51,307 B gzip, with one deferred JS chunk in both. The deferred CSS was unchanged at 8,136 B raw. The 1,194,600 B compressed texture transfer is a separate after-acceptance dependency. Resource Timing and the observer verify zero prior environment transfers in the valid cold trials. [Control manifest](reports/experiment-2-studio/control-manifest.json) · [Offline manifest](reports/experiment-2-studio/offline-manifest.json) · [Bundle comparison](reports/experiment-2-studio/bundle-comparison.json)

## Controlled timing and throttled transfer

The primary matrix includes five independent repetitions per target, mode and build, totaling **60 valid trials**. Clarinet, Flute and Trombone all used the B1-pinned runtime model URLs, ETags and lengths, with browser cache and request isolation checked on each attempt. The test used Chrome 159 on Apple M1 Pro at 1200 × 800 CSS pixels, DPR 1, normal motion, and paused playback. The sequence alternated build order across cold and warm blocks. A distinct Violin entry warmed evaluated code and, in the offline build, the decoded atlas. Its renderer was disposed before entering the cold target model. Warm offline targets made **zero additional atlas transfers**. Cold offline targets transferred 1,194,600 B of encoded body, or 1,194,900 B including locally observed HTTP overhead. See [individual samples](reports/experiment-2-studio/samples.csv) and [comparative JSON](reports/experiment-2-studio/comparison.json) for all per-target medians, ranges and failed attempts. [Control cold](reports/experiment-2-studio/control-cold/trials.json) · [Offline cold](reports/experiment-2-studio/offline-cold/trials.json) · [Control warm](reports/experiment-2-studio/control-warm/trials.json) · [Offline warm](reports/experiment-2-studio/offline-warm/trials.json)

The tables show median (minimum–maximum). Blank comparisons indicate a phase that only exists in one variant. Acquisition and model intervals overlap, so their medians cannot be added to recover group readiness medians.

### Cold entry

| Interval (ms) | Procedural | Offline | Median difference |
| --- | ---: | ---: | ---: |
| Acceptance → stage start | 309.2 (301.2–320.1) | 308.9 (299.9–317.8) | -0.3 |
| Stage initialization | 39.3 (38.0–40.4) | 6.7 (5.6–7.2) | -32.6 |
| Synchronous studio scope | 32.6 (31.8–34.1) | 0.4 (0.3–0.5) | -32.2 |
| Procedural PMREM | 31.3 (30.6–32.8) | — | — |
| Acceptance → environment acquisition | — | 314.7 (305.6–323.4) | — |
| Environment request → response | — | 8.7 (7.8–10.3) | — |
| Environment request → encoded body | — | 12.0 (10.4–15.8) | — |
| Environment decode | — | 10.6 (9.3–11.9) | — |
| Environment texture construction | — | 0.1 (0.0–0.2) | — |
| CPU-side texture initialization | — | 2.2 (2.0–2.5) | — |
| Environment and GLB acquisition overlap | — | 10.3 (8.6–14.1) | — |
| Acceptance → GLB fetch | 349.5 (340.5–359.1) | 316.6 (307.4–325.2) | -32.9 |
| Acceptance → GLB body | 1192.6 (652.5–3048.0) | 1073.6 (633.5–3951.5) | -119.0 |
| GLB fetch → body | 842.7 (302.4–2698.5) | 757.4 (317.8–3635.1) | -85.3 |
| GLB body → ready | 111.5 (65.8–561.0) | 99.4 (70.9–577.0) | -12.1 |
| Acceptance → public ready | 1750.9 (764.4–3115.3) | 1630.3 (735.2–4036.2) | -120.6 |
| Acceptance → actual reveal start | 1756.5 (771.1–3118.5) | 1635.6 (742.3–4039.4) | -120.9 |
| Acceptance → reveal settled | 2596.5 (1625.0–3969.4) | 2478.0 (1595.7–4886.3) | -118.5 |

### Warm entry

| Interval (ms) | Procedural | Offline | Median difference |
| --- | ---: | ---: | ---: |
| Acceptance → stage start | 4.4 (3.3–4.8) | 4.3 (3.2–4.6) | -0.1 |
| Stage initialization | 33.7 (31.4–39.6) | 7.1 (6.0–10.6) | -26.6 |
| Synchronous studio scope | 26.9 (25.9–31.3) | 0.1 (0.0–0.2) | -26.8 |
| Procedural PMREM | 26.3 (25.4–30.7) | — | — |
| Acceptance → environment acquisition | — | 11.0 (9.1–14.7) | — |
| Environment request → response | — | — | — |
| Environment request → encoded body | — | — | — |
| Environment decode | — | — | — |
| Environment texture construction | — | 0.0 (0.0–0.1) | — |
| CPU-side texture initialization | — | 1.4 (1.2–1.7) | — |
| Environment and GLB acquisition overlap | — | — | — |
| Acceptance → GLB fetch | 38.4 (35.8–44.6) | 11.7 (9.9–15.6) | -26.7 |
| Acceptance → GLB body | 907.0 (403.1–3128.6) | 818.7 (352.1–3561.5) | -88.3 |
| GLB fetch → body | 870.8 (363.8–3090.2) | 807.1 (340.2–3549.7) | -63.7 |
| GLB body → ready | 111.9 (57.7–559.3) | 113.6 (74.6–561.3) | 1.7 |
| Acceptance → public ready | 1382.4 (519.7–3195.2) | 1377.7 (458.1–3645.2) | -4.7 |
| Acceptance → actual reveal start | 1387.0 (525.2–3197.3) | 1383.3 (463.2–3647.8) | -3.7 |
| Acceptance → reveal settled | 2228.2 (1366.4–4037.4) | 2220.7 (1304.9–4486.3) | -7.5 |

### Throttled entry

| Interval (ms) | Procedural | Offline | Median difference |
| --- | ---: | ---: | ---: |
| Acceptance → stage start | 309.0 (307.7–309.8) | 308.8 (308.1–309.7) | -0.2 |
| Stage initialization | 39.0 (37.9–40.0) | 6.7 (6.2–6.9) | -32.3 |
| Synchronous studio scope | 33.0 (32.3–33.9) | 0.5 (0.4–0.5) | -32.5 |
| Procedural PMREM | 31.7 (30.9–32.5) | — | — |
| Acceptance → environment acquisition | — | 314.3 (313.3–315.4) | — |
| Environment request → response | — | 83.9 (83.2–84.8) | — |
| Environment request → encoded body | — | 2850.9 (2805.3–2926.7) | — |
| Environment decode | — | 11.7 (9.7–17.5) | — |
| Environment texture construction | — | 0.0 (0.0–0.1) | — |
| CPU-side texture initialization | — | 2.3 (2.0–2.7) | — |
| Environment and GLB acquisition overlap | — | 2849.0 (2794.5–2924.7) | — |
| Acceptance → GLB fetch | 348.9 (346.6–350.5) | 316.3 (315.2–317.5) | -32.6 |
| Acceptance → GLB body | 3380.7 (2171.7–4602.7) | 4425.5 (3112.0–5614.5) | 1044.9 |
| GLB fetch → body | 3030.9 (1825.1–4252.7) | 4109.2 (2794.5–5299.3) | 1078.3 |
| GLB body → ready | 337.1 (101.6–568.4) | 337.4 (101.2–575.8) | 0.3 |
| Acceptance → public ready | 3714.4 (2283.2–5169.4) | 4756.3 (3229.3–6172.9) | 1041.9 |
| Acceptance → actual reveal start | 3720.3 (2289.2–5173.4) | 4762.1 (3236.7–6177.1) | 1041.8 |
| Acceptance → reveal settled | 4570.5 (3132.5–6025.6) | 5613.5 (4085.1–7029.7) | 1043.0 |

The offline path removes the synchronous PMREM scope. Cold stage duration fell from **39.3 to 6.7 ms** and model fetch moved from **349.5 to 316.6 ms**. Cold public readiness was **1,750.9 versus 1,630.3 ms** in this unthrottled run, with variable GLB transfers in both variants. Warm stage duration fell from **33.7 to 7.1 ms**, and readiness was **1,382.4 versus 1,377.7 ms**. The first atlas transfer on the offline cold path did not block launching the GLB and the model normally did more work while the encoded atlas was acquired. Upload marks measure CPU-side API elapsed time.

Throttled cold entry used 80 ms latency, 1,250,000 B/s download and 312,500 B/s upload, with three trials per instrument and build. Median readiness went from **2,283.2 to 3,249.7 ms** for Clarinet and from **5,165.4 to 6,172.0 ms** for Trombone. Offline atlas acquisition overlapped the GLB transfer by a median **2,849.0 ms** across the six trials. The GLB transfer itself took about one additional second per target under the shared limit, and body-to-ready remained similar. Starting both requests together did not avoid bandwidth contention. Request-to-ready includes the new atlas dependency. [Control throttled](reports/experiment-2-studio/control-throttled/trials.json) · [Offline throttled](reports/experiment-2-studio/offline-throttled/trials.json)

## Responsiveness

Separate cold normal-motion diagnostics covered nine matched-profile trials per build. Each row describes the distribution across trials. rAF p95 uses the per-trial p95 before aggregating. These are elapsed callback intervals and CPU-side observations.

| Trial metric | Procedural median (min–max) | Offline median (min–max) |
| --- | ---: | ---: |
| Median rAF interval (ms) | 8.3 (8.3–8.3) | 8.3 (8.3–8.3) |
| rAF p95 (ms) | 9.2 (8.9–9.3) | 9.1 (8.9–9.3) |
| Longest overall gap (ms) | 42.5 (41.6–58.2) | 17.1 (16.6–33.2) |
| Longest outgoing Map gap (ms) | 42.5 (41.6–58.2) | 16.6 (9.2–17.1) |
| Longest gap before reveal (ms) | 42.5 (41.6–58.2) | 17.1 (16.6–33.2) |
| Longest actual reveal gap (ms) | 9.3 (8.5–16.7) | 9.3 (8.5–17.5) |
| Longest gap overlapping stage (ms) | 42.5 (41.6–58.2) | 16.6 (8.3–17.0) |
| Longest PMREM-overlapping gap (ms) | 42.5 (41.6–58.2) | — |
| Longest decode-overlapping gap (ms) | — | 8.4 (8.3–9.5) |
| Longest upload-overlapping gap (ms) | — | 8.3 (8.2–24.9) |
| Acceptance → reveal (ms) | 1757.4 (807.2–3793.6) | 2039.4 (749.5–3290.2) |

- control: 9 trials, 1 gaps above 50 ms, 0 above 100 ms and 1 Long Tasks. Longest gap overlaps in 9 Map, 9 PMREM, 0 decode, 0 upload and 0 reveal trials.
- offline: 9 trials, 0 gaps above 50 ms, 0 above 100 ms and 0 Long Tasks. Longest gap overlaps in 4 Map, 0 PMREM, 0 decode, 1 upload and 1 reveal trials.

The median longest gap during outgoing Map preparation fell **25.9 ms**, from 42.5 to 16.6 ms. The candidate's longest pending-phase gap in any trial was 33.2 ms. Reveal cadence had the same 9.3 ms median maximum in both builds. Decode and upload did overlap frame intervals, but neither reproduced the control's approximately 42 ms stage hitch in this desktop matrix. The longest upload-overlapping gap was 24.9 ms. This evidence does not partition CPU execution, browser scheduling and asynchronous GPU work. [Procedural frame trials](reports/experiment-2-studio/control-responsiveness/trials.json) · [Offline frame trials](reports/experiment-2-studio/offline-responsiveness/trials.json)

## Functional, browser and regression checks

- Chromium held the atlas while the GLB parsed and verified there was no model render or readiness. Escape disposed the waiting stage, rapid re-entry shared the pending acquisition, and only the active stage assigned the atlas. A subsequent entry reused decoded data with a fresh renderer and no transfer. An injected atlas failure used the procedural fallback and later entry returned to the offline path after eviction. The fallback was separately labelled and excluded from normal offline results. [Offline functional results](reports/experiment-2-studio/offline-functional.json) · [Control functional results](reports/experiment-2-studio/control-functional.json)
- Native Safari 27.3 at 1024 × 664 DPR 2 transferred and decoded the atlas on an application cache miss, rendered a correctly lit model, disposed the renderer on return and reused the decoded atlas on repeated entry. Safari recorded one atlas transfer across both entries and no fallback. Scripted pointer and wheel events changed projected anchors, and Mouthpiece selection succeeded. Chromium also passed reduced-motion interaction and a 390 × 844 DPR 2 portrait visual companion. [Safari record](reports/experiment-2-studio/safari-smoke.json) · [Safari capture](reports/experiment-2-studio/safari-offline-clarinet.png) · [Portrait capture](reports/experiment-2-studio/offline-mobile/A-woodwinds-clarinet-1-visible.png)
- The active-playback Clarinet smoke used the silent fixture because the workspace has no local recording chunks. Playback position advanced through Explore and return, and Pause and Play responded. Audible continuity remains unverified. [Playback trial](reports/experiment-2-studio/offline-playback/trials.json)
- Production build, lint, production isolation, module boundaries, composition, Inspector composition, spatial, model-session, model-preparation and model-resource checks passed. The added session regression checks that cancelling while scene preparation is outstanding cannot reach GPU preparation or readiness. The full suite stopped at the known missing `beethoven-7th-2nd_legacy.json` activity fixture. The default-build scan found no experimental atlas URL in emitted JavaScript. [Default build](reports/experiment-2-studio/regression-default-build.log) · [Full suite](reports/experiment-2-studio/regression-full.log) · [Targeted model tests](reports/experiment-2-studio/regression-model-session.log) · [Lint](reports/experiment-2-studio/regression-lint.log) · [Composition](reports/experiment-2-studio/regression-composition.log) · [Inspector composition](reports/experiment-2-studio/regression-inspector-composition.log) · [Spatial](reports/experiment-2-studio/regression-spatial.log)

## Reproduction

From the repository root, with the project’s existing model media proxy configured:

```sh
sh scripts/studio-environment/bake.sh
sh scripts/studio-environment/bake.sh --formats
VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false npm run build -- --manifest --outDir /tmp/atlas-studio-control
VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false npm run build -- --mode studio-experiment --manifest --outDir /tmp/atlas-studio-offline
mkdir -p /tmp/atlas-studio-offline/__studio-experiment
cp reports/experiment-2-studio/studio-r186.rgba16f.gz /tmp/atlas-studio-offline/__studio-experiment/studio-r186.rgba16f.bin
sh reports/experiment-2-studio/reproduce.sh
node reports/experiment-2-studio/bundles.mjs > reports/experiment-2-studio/bundle-comparison.json
node reports/experiment-2-studio/compare.mjs
sh reports/experiment-2-studio/finish.sh
node reports/experiment-2-studio/compare-images.mjs
sh reports/experiment-2-studio/regressions.sh
```

The measured control was built from the Experiment 1 working tree before changing the generic stage hook. The default-build command above also reproduces the procedural path from the completed experiment. [Control build](reports/experiment-2-studio/control-build.log) · [Offline build](reports/experiment-2-studio/offline-build.log) · [Runner](reports/experiment-2-studio/reproduce.sh) · [Revision](reports/experiment-2-studio/revision.txt)

## Recommendation

**Revise the delivery approach and retain the procedural default.** The prototype preserves the tested studio appearance, improves outgoing Map cadence, and keeps initial Map requests isolated. The roughly one-second first-entry penalty under throttling prevents adoption of this gzip variant as the default. A separate delivery test could use the smaller lossless Brotli atlas with browser-managed HTTP decoding and repeat the same cold comparison. Warm reuse, low-memory-device behavior and native browser compatibility should stay in that comparison. The present candidate, bake and results remain available for independent review.
