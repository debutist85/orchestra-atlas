# Orchestra Atlas — Reduced-resolution studio environment

## Executive summary

**Revise before production adoption.** The 128 px atlas is the preferred offline variant. It preserved the tested studio appearance better than the 64 px bake while cutting the original 1.19 MB payload to **237,854 B with Brotli** or **341,983 B with gzip**. The decoded atlas uses an estimated **1.5 MiB** of retained CPU memory and **1.5 MiB** per renderer, down from 6 MiB each.

Median cold stage setup dropped from **38.1 to 6.8 ms**, and the median longest outgoing Map frame gap fell from **41.7 to 9.3 ms**. The Brotli path still added **180 ms for Clarinet** and **214 ms for Trombone** at 10 Mbps. Forced HTTP gzip added **318 ms** and **360 ms**, respectively, in a smaller Chromium companion. The procedural studio remains the production default.

## Bake, sampling and memory

The three atlases were generated directly at 256, 128 and 64 px per face with the pinned Three.js r186 `RoomEnvironment` and `PMREMGenerator.fromScene`. The origin, near and far planes (0.1 and 100), initial sigma (0.04), room geometry, exposures and per-instrument lighting are the same as Experiment 2. Each resolution was baked twice on hardware Chrome with ANGLE Metal on Apple M1 Pro. Each pair matched bit for bit. The 256 px raw hash also matches Experiment 2. The generator reads the linear sRGB RGBA16F render target offline in bottom-up order and retains values above 1. [Bake code](scripts/studio-environment/generate.mjs) · [Room capture](src/modules/instrument-inspector/scene/instrument-lighting.ts) · [Experiment 2](3d-studio-environment-optimization.md) · [Experiment 1](3d-lazy-boundary-optimization.md)

| Cube face | Atlas | Packed GGX levels | Raw bytes | Gzip bytes (% of raw) | Brotli bytes (% of raw) | Retained CPU / per-renderer GPU |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 256 px | 768 × 1024 | 256, 128, 64, 32, 16 + 6 × 16 | 6,291,456 | 1,194,600 (19.0%) | 751,030 (11.9%) | 6.00 MiB / 6.00 MiB |
| 128 px | 384 × 512 | 128, 64, 32, 16 + 6 × 16 | 1,572,864 | 341,983 (21.7%) | 237,854 (15.1%) | 1.50 MiB / 1.50 MiB |
| 64 px | 336 × 256 | 64, 32, 16 + 6 × 16 | 688,128 | 113,160 (16.4%) | 78,641 (11.4%) | 0.656 MiB / 0.656 MiB |

The width is `3 × max(faceSize, 112)` and the height is `4 × faceSize`. The 64 px atlas still needs 336 px of horizontal packing for the minimum-resolution roughness tiles. Three derives `maxMip = log2(image.height) - 2` and the two sampling steps from the CubeUV dimensions. The provided `DataTexture` uses that mapping, half-float RGBA, linear sRGB, clamp-to-edge, linear filtering, no Y flip and no generated hardware mip chain. Three samples the prefiltered atlas directly. One decoded array is retained per document and each stage owns its own texture. Allocations are calculated from the texel count and format. Browser decoder buffers, upload staging and process memory are outside those estimates. [256 metadata and checksums](reports/experiment-2.1-studio/bake-256/studio-metadata.json) · [128 metadata and checksums](reports/experiment-2.1-studio/bake-128/studio-metadata.json) · [64 metadata and checksums](reports/experiment-2.1-studio/bake-64/studio-metadata.json)

## Delivery and runtime integration

The same opt-in loader supports the three experimental modes. The local preview negotiates Brotli or gzip and sends `Content-Type: application/octet-stream`, the selected `Content-Encoding`, its compressed content length and `Vary: Accept-Encoding`. Chromium used Brotli. Native Safari on loopback HTTP used gzip. The browser removes the HTTP encoding before JavaScript reads the stream into its fixed-size half-float buffer. No JavaScript Brotli decoder is needed. The legacy experiment's explicit gzip decoder remains available only under its existing mode. The procedural implementation remains the production default.

Chromium verified the decoded SHA-256 against the bake for every offline visual companion in a separate request after that companion's timeline. Resource Timing from the entry itself reported encoded bodies of 751,030 B, 237,854 B and 78,641 B for the three sizes, and 300 B of local HTTP overhead in each measured transfer. The app records the decoded body because its stream is supplied by the browser. Network acquisition to body therefore includes HTTP decoding and stream accumulation. The separate finalization marks cover array interpretation and any endian conversion. [Local delivery harness](scripts/studio-environment/preview-brotli.mjs) · [Existing loader](src/modules/instrument-inspector/scene/precomputed-studio.ts) · [256 Chromium checksums](reports/experiment-2.1-studio/256-visual/trials.json) · [128 Chromium checksums](reports/experiment-2.1-studio/128-visual/trials.json) · [64 Chromium checksums](reports/experiment-2.1-studio/64-visual/trials.json)

The atlas starts during accepted Inspector stage setup and overlaps the existing GLB request. The session still waits before GPU preparation and only publishes readiness after a prepared model frame. Stage generation checks, bounded shared acquisition, fallback and renderer disposal are shared with Experiment 2. The initial Map bundle retains five JS requests and one stylesheet. The manifest closure contains 1,269,838 B of initial raw JS and 66,564 B of initial raw CSS for both control and candidate. Initial JS gzip estimates were 353,350 B and 353,351 B. Deferred Inspector JS increased from 165,590 to 167,436 B raw, with the atlas separate. The default-build JS contains no atlas URL. [Bundle comparison](reports/experiment-2.1-studio/bundle-comparison.json)

## Fidelity screen and selection

We reviewed the matched procedural and three offline overviews at 1200 × 800 DPR 1 under the same authored compositions and lighting. The **128 px Brotli atlas** was the smallest candidate accepted in this screen. The 64 px bake produced visibly softer specular bands on the Flute and Trombone at full size and had larger local changes at narrow highlights. The 128 px bake kept those bands more defined while preserving the apparent reflection layout, material contrast and dark details. Horn's broad bell reflection remained recognizable through the orbit and at both reduced sizes. The matched 128 px Bell close-up had a mean absolute difference of 0.63 RGB levels, versus 1.04 at 64 px. The orbit samples expose highlight changes at several angles. They cannot establish frame-by-frame shimmer.

| Instrument | 256 mean RGB error | 128 mean RGB error | 64 mean RGB error | 128 / 64 p99 max-channel error |
| --- | ---: | ---: | ---: | ---: |
| Flute | 0.00 | 1.48 | 2.84 | 15 / 22 |
| Trombone | 0.00 | 1.84 | 3.63 | 14 / 29 |
| Horn | 0.08 | 1.09 | 1.90 | 10 / 17 |
| Violin | 0.00 | 0.77 | 1.04 | 4 / 7 |
| Clarinet | 0.03 | 2.23 | 3.84 | 15 / 28 |
| Bassoon | 0.02 | 0.86 | 1.69 | 10 / 17 |

Errors use the shared model mask and 8-bit RGB levels against procedural 256. The mask is based on the visible-versus-hidden canvas difference and responds to brightness as well as silhouette. At 128 px, 0.38% of shared Trombone pixels differed by more than 20 levels in any channel, versus 2.41% at 64 px. The 256 px offline control was effectively identical in the overview captures. Some intermediate orbit snapshots were offset slightly even at 256 px, so large differences in those frames cannot be attributed solely to the atlas. The Bell close-up and second orbit snapshot aligned more closely. [Overview contact sheet](reports/experiment-2.1-studio/overview-contact-sheet.png) · [Horn rotation and close-up contact sheet](reports/experiment-2.1-studio/horn-motion-contact-sheet.png) · [Trombone 128 difference](reports/experiment-2.1-studio/differences/brass-trombone-128.png) · [Trombone 64 difference](reports/experiment-2.1-studio/differences/brass-trombone-64.png) · [Image metrics](reports/experiment-2.1-studio/image-comparison.json)

## Controlled timing

The fresh control and selected variant used Chrome 159 on Apple M1 Pro, 1200 × 800 DPR 1, normal motion, and paused playback. All **40 primary trials** passed model asset and cache verification, with five independent repeats per instrument, condition and implementation. Cold design used separate browser processes and unprimed targets, alternating build order between ordinary and throttled blocks. The throttled configuration used 80 ms latency, 1,250,000 B/s download and 312,500 B/s upload, as in Experiment 2. Browser verification confirmed the same pinned GLB URL, body length and ETag, a fresh stage and a single network transfer on an Inspector cache miss. The verified offline records had no fallback or runtime PMREM. [Procedural cold](reports/experiment-2.1-studio/control-cold/trials.json) · [128 cold](reports/experiment-2.1-studio/128-cold/trials.json) · [Procedural throttled](reports/experiment-2.1-studio/control-throttled/trials.json) · [128 throttled](reports/experiment-2.1-studio/128-throttled/trials.json) · [All individual samples](reports/experiment-2.1-studio/samples.csv) · [Comparative results](reports/experiment-2.1-studio/comparison.json)

Unthrottled cold median stage setup fell from **38.1 to 6.8 ms**, and median fetch started at **316.3 ms** after Explore versus **347.6 ms** on control. Public readiness was **1,308.6 ms** versus **1,376.2 ms** in the fresh ordinary runs. Proxy transfer variation contributes to that end-to-end difference. The warm companions prime another GLB in the same document, dispose its renderer and then enter cold target GLBs. They verify decoded environment reuse, with zero new atlas transfers.

On the throttled connection, median readiness rose from **2,246.2 to 2,426.5 ms** for Clarinet (+180.3 ms, 8.0%) and **5,136.3 to 5,350.0 ms** for Trombone (+213.7 ms, 4.2%). The two transfers overlapped for a median 747.2 ms. Median GLB fetch-to-body rose 213.9 ms and 242.4 ms respectively, while body-to-ready stayed within 6 ms for each instrument. This points to shared bandwidth rather than an equivalent new preparation stall. The fresh comparisons stand on their own. The approximately 1 s penalty in Experiment 2 is historical context.

### Cold entry

| Interval (ms) | Procedural | Offline | Median difference |
| --- | ---: | ---: | ---: |
| Acceptance → stage start | 308.8 (304.4–320.7) | 308.6 (307.5–310.1) | -0.2 |
| Stage initialization | 38.1 (37.4–39.9) | 6.8 (6.1–7.3) | -31.3 |
| Synchronous studio scope | 31.8 (31.1–33.3) | 0.4 (0.3–0.5) | -31.4 |
| Procedural PMREM | 30.6 (29.8–32.0) | — | — |
| Acceptance → environment acquisition | — | 314.4 (313.1–316.3) | — |
| Environment request → response | — | 7.9 (7.5–8.5) | — |
| Environment request → decoded body | — | 10.9 (10.3–13.0) | — |
| Decoded array finalization | — | 0.0 (0.0–0.2) | — |
| Environment texture construction | — | 0.0 (0.0–0.1) | — |
| CPU-side texture initialization | — | 1.4 (1.3–1.7) | — |
| Environment and GLB acquisition overlap | — | 9.1 (8.4–11.1) | — |
| Acceptance → GLB fetch | 347.6 (342.8–361.1) | 316.3 (315.0–318.3) | -31.4 |
| Acceptance → GLB body | 1036.9 (677.1–1425.8) | 971.8 (729.4–1323.7) | -65.1 |
| GLB fetch → body | 688.7 (334.3–1069.3) | 654.8 (412.7–1008.1) | -33.9 |
| GLB body → ready | 338.9 (96.1–567.5) | 332.1 (99.4–564.9) | -6.8 |
| Acceptance → public ready | 1376.2 (773.2–1993.3) | 1308.6 (828.8–1888.2) | -67.6 |
| Acceptance → actual reveal start | 1382.0 (781.1–1997.3) | 1314.3 (835.4–1892.9) | -67.7 |
| Acceptance → reveal settled | 2230.4 (1630.8–2839.4) | 2164.1 (1690.9–2733.8) | -66.3 |

### Throttled entry

| Interval (ms) | Procedural | Offline | Median difference |
| --- | ---: | ---: | ---: |
| Acceptance → stage start | 308.7 (307.2–309.7) | 308.8 (307.0–309.8) | 0.1 |
| Stage initialization | 40.3 (39.0–41.5) | 6.6 (6.2–7.0) | -33.7 |
| Synchronous studio scope | 33.7 (32.9–34.8) | 0.4 (0.3–0.5) | -33.3 |
| Procedural PMREM | 32.5 (31.7–33.4) | — | — |
| Acceptance → environment acquisition | — | 314.3 (312.5–315.8) | — |
| Environment request → response | — | 84.1 (83.4–84.8) | — |
| Environment request → decoded body | — | 749.2 (727.2–772.4) | — |
| Decoded array finalization | — | 0.0 (0.0–0.1) | — |
| Environment texture construction | — | 0.1 (0.0–0.1) | — |
| CPU-side texture initialization | — | 1.6 (1.5–2.2) | — |
| Environment and GLB acquisition overlap | — | 747.2 (725.2–770.3) | — |
| Acceptance → GLB fetch | 349.1 (347.6–352.2) | 316.1 (314.6–317.8) | -33.0 |
| Acceptance → GLB body | 3386.6 (2127.8–4641.4) | 3582.3 (2305.0–4851.6) | 195.7 |
| GLB fetch → body | 3038.5 (1778.3–4292.4) | 3267.1 (1988.0–4533.8) | 228.6 |
| GLB body → ready | 335.1 (100.2–570.8) | 341.8 (97.7–568.4) | 6.7 |
| Acceptance → public ready | 3720.9 (2228.0–5212.2) | 3924.8 (2402.7–5414.9) | 203.9 |
| Acceptance → actual reveal start | 3726.0 (2234.1–5216.3) | 3930.4 (2408.9–5419.3) | 204.4 |
| Acceptance → reveal settled | 4575.5 (3076.8–6064.8) | 4778.1 (3252.9–6272.5) | 202.6 |

### Warm entry

| Interval (ms) | Procedural | Offline | Median difference |
| --- | ---: | ---: | ---: |
| Acceptance → stage start | — | 4.6 (4.3–4.8) | — |
| Stage initialization | — | 9.3 (8.0–10.7) | — |
| Synchronous studio scope | — | 0.1 (0.1–0.1) | — |
| Procedural PMREM | — | — | — |
| Acceptance → environment acquisition | — | 13.7 (12.0–15.3) | — |
| Environment request → response | — | — | — |
| Environment request → decoded body | — | — | — |
| Decoded array finalization | — | — | — |
| Environment texture construction | — | 0.1 (0.0–0.1) | — |
| CPU-side texture initialization | — | 1.0 (0.9–1.1) | — |
| Environment and GLB acquisition overlap | — | — | — |
| Acceptance → GLB fetch | — | 14.4 (12.8–16.0) | — |
| Acceptance → GLB body | — | 1244.7 (715.8–1773.6) | — |
| GLB fetch → body | — | 1230.3 (703.0–1757.6) | — |
| GLB body → ready | — | 334.6 (107.8–561.4) | — |
| Acceptance → public ready | — | 1579.3 (823.6–2335.0) | — |
| Acceptance → actual reveal start | — | 1584.9 (830.7–2339.2) | — |
| Acceptance → reveal settled | — | 2425.9 (1672.9–3178.9) | — |

## Responsiveness

Six independent cold normal-motion diagnostics per build cover three repetitions per instrument. Values are per-trial elapsed callback intervals, summarized as median (min–max).

| Trial metric | Procedural median (min–max) | Offline median (min–max) |
| --- | ---: | ---: |
| Median rAF interval (ms) | 8.3 (8.3–8.3) | 8.3 (8.3–8.3) |
| rAF p95 (ms) | 9.1 (8.9–9.2) | 9.3 (9.0–9.3) |
| Longest overall gap (ms) | 41.7 (41.6–50.0) | 16.7 (9.3–17.4) |
| Longest outgoing Map gap (ms) | 41.7 (41.6–50.0) | 9.3 (9.3–16.7) |
| Longest gap before reveal (ms) | 41.7 (41.6–50.0) | 16.7 (9.3–17.4) |
| Longest actual reveal gap (ms) | 9.2 (8.5–9.4) | 9.4 (8.7–9.4) |
| Longest gap overlapping stage (ms) | 41.7 (41.6–50.0) | 8.7 (8.1–16.7) |
| Longest PMREM-overlapping gap (ms) | 41.7 (41.6–50.0) | — |
| Longest finalization-overlapping gap (ms) | — | 8.2 (8.2–8.2) |
| Longest gap overlapping HTTP body delivery/decode (ms) | — | 8.3 (8.1–9.3) |
| Longest upload-overlapping gap (ms) | — | 12.6 (8.4–17.4) |
| Acceptance → reveal (ms) | 1359.5 (803.0–2613.4) | 1458.7 (845.7–3090.3) |

- control: 6 trials, 0 gaps above 50 ms, 0 above 100 ms and 0 Long Tasks. Longest gap overlaps in 6 Map, 6 PMREM, 0 finalization, 0 body delivery, 0 upload and 0 reveal trials.
- 128: 6 trials, 0 gaps above 50 ms, 0 above 100 ms and 0 Long Tasks. Longest gap overlaps in 1 Map, 0 PMREM, 0 finalization, 0 body delivery, 3 upload and 0 reveal trials.

The offline path reduced the median longest outgoing Map gap by **32.4 ms**. Its longest pending gap was 17.4 ms across all six trials. The longest upload-overlapping gap was 17.4 ms, and the HTTP body delivery span, which includes browser decoding, overlapped gaps up to 9.3 ms. Reveal cadence stayed close across builds. These intervals locate overlap and cannot assign GPU execution time or isolate native Brotli decoding CPU cost. [Procedural frame trials](reports/experiment-2.1-studio/control-responsiveness/trials.json) · [128 frame trials](reports/experiment-2.1-studio/128-responsiveness/trials.json) · [Decoded-cache companions](reports/experiment-2.1-studio/128-warm/trials.json)

## Compatibility and gzip delivery

Native Safari 27.3 at 1024 × 664 DPR 2 did not advertise Brotli on the initial loopback HTTP request. The Brotli-only pilot returned 406 and rendered through the procedural fallback. The compatible preview now negotiates HTTP gzip when the browser advertises it and omits Brotli. Safari rendered the 128 px atlas with no runtime PMREM, recorded a 341,983 B encoded body and a 1,572,864 B decoded body, and verified the decoded SHA-256 against the baked reference. Returning disposed the renderer. Repeated entry acquired the decoded cache with no second environment transfer. A separate injected fetch failure triggered procedural PMREM, produced a ready frame and completed the reveal. [Native Safari records](reports/experiment-2.1-studio/safari-smoke.json) · [Native Safari capture](reports/experiment-2.1-studio/safari-128-gzip.png)

The compatibility build accepts HTTP gzip as well as Brotli on the same streaming loader. The 40 primary Chromium trials above used the Brotli response. An additional six throttled Chromium trials forced the negotiated gzip response with the same atlas and byte checks, three per target. Median readiness was **2,563.8 ms** for Clarinet and **5,496.7 ms** for Trombone, up **317.6 ms** and **360.4 ms** from the fresh procedural medians. These supplemental samples quantify the delivery alternative and are kept separate from the primary comparison. [Gzip companion records](reports/experiment-2.1-studio/128-compatible-gzip-throttled/trials.json)

The 390 × 844 DPR 2 reduced-motion Chromium companion rendered the selected atlas without fallback. TypeScript/Vite builds, lint, production isolation, module boundaries, composition, Inspector composition, spatial, model-session, model-preparation and model-resource checks passed. The full suite stopped at the known missing legacy audio activity fixture. The default-build scan found no experimental atlas URL. [Mobile companion](reports/experiment-2.1-studio/128-mobile/trials.json) · [Mobile screenshot](reports/experiment-2.1-studio/128-mobile/A-woodwinds-clarinet-1-visible.png) · [Model regressions](reports/experiment-2.1-studio/regression-model-session.log) · [Full suite](reports/experiment-2.1-studio/regression-full.log) · [Default build](reports/experiment-2.1-studio/regression-default-build.log)
## Recommendation

**Keep the procedural production default and retain 128 px as the preferred offline variant.** The smaller atlas preserves the tested reflection quality and removes the outgoing Map hitch. Its remaining first-entry cost is concentrated in shared network bandwidth, especially for the relatively small Clarinet model. A deferred background transfer could remove that contention on visits where it finishes before Explore, as the decoded-cache companions demonstrate. Immediate cold entries would still pay the transfer, and background acquisition would need its own bandwidth and startup isolation validation.

## Reproduction

From the repository root with the usual public model media proxy configured:

```sh
out=reports/experiment-2.1-studio
mkdir -p "$out"
for size in 256 128 64; do
  sh scripts/studio-environment/bake.sh "$out/bake-$size" "--size=$size"
done
for variant in control 256 128 64; do
  mode=production
  if [ "$variant" != control ]; then mode="studio-$variant-br"; fi
  VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false npm run build -- \
    --mode "$mode" --manifest --outDir "/tmp/atlas-resolution-$variant"
  cp "/tmp/atlas-resolution-$variant/.vite/manifest.json" "$out/$variant-manifest.json"
done
sh "$out/reproduce.sh" visual
sh "$out/reproduce.sh" gestures
node "$out/compare-images.mjs"
sh "$out/reproduce.sh" matrix 128
node "$out/compare.mjs" 128
node "$out/format-results.mjs" 128
node "$out/bundles.mjs" > "$out/bundle-comparison.json"
VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false npm run build -- \
  --mode studio-128-br --manifest --outDir /tmp/atlas-resolution-128-compatible
ATLAS_STUDIO_ENCODING=gzip sh "$out/reproduce.sh" single 128-compatible gzip-throttled \
  --scenarios=A --latency=80 --download=1250000 --upload=312500 --repetitions=3
sh "$out/finish.sh" 128
```

For the native smoke, serve the selected compatibility build with `node scripts/studio-environment/preview-brotli.mjs /tmp/atlas-resolution-128-compatible reports/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br 128` and open `http://127.0.0.1:4176/woodwinds/clarinet` in Safari. Collect the first and repeated Inspector marks with the opt-in observer, then verify the decoded response in a separate request. Use a fresh document for the injected atlas failure.

[Runner](reports/experiment-2.1-studio/reproduce.sh) · [Control production build](reports/experiment-2.1-studio/control-build.log) · [Selected production build](reports/experiment-2.1-studio/128-build.log) · [Benchmark revision](reports/experiment-2.1-studio/revision.txt)
