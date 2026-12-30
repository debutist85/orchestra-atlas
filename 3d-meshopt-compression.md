# Orchestra Atlas — Experiment 5.1 · Meshopt geometry compression

## Scope and scheduler cleanup

The ordinary production path retains per-texture yielding. Experimental batch policy selection was removed from the runtime. The Experiment 4 and 4.1 reports, raw records and launch scripts remain in the workspace. The exact pre-cleanup source is archived against `19ba374`. Its archive SHA-256 is `ec0e129dfdc2777ccc376d2d9e71fac880bf73392c81c7505266a58e7b82599a`. To replay the texture experiments, extract the archive in a clean checkout of that revision and use the original report commands and local measurements. [Archived source](reports/experiment-4.1-textures/source-at-19ba374.tar.gz) · [Experiment 4](3d-texture-preparation-optimization.md) · [Experiment 4.1](3d-texture-preparation-refinement.md)

## Original and generated candidates

The reference is the existing Basic Flute asset by Tealfox64, listed as CC BY 4.0 with rights review pending in the project record. The original source URL, attribution and provenance are recorded in the manifest. Its read-only local copy matches the published pin, SHA-256 `b9b98b53a6ca4f3330cacded1dd68c624989f6572535c5452abd73cda5c5dfca`. The original contains 26 indexed primitives, 28 nodes, 269,878 stored position vertices, and 1,453,020 indices. Unique and instantiated triangle counts are both 484,340. The original has no glTF extensions. [Pinned manifest and candidate SHA-256s](reports/3d-optimization/derivatives/meshopt-flute/manifest.json) · [Flute attribution](public/licenses/optimized/flute.json) · [Original inventory](reports/3d-optimization/derivatives/meshopt-flute/original-inventory/instrument-models.json)

The generator uses the established glTF Transform toolchain’s Meshoptimizer 1.2.0 encoder directly. The glTF Transform 4.5.1 CLI’s Meshopt command includes quantization, so the generator encodes the original three geometry buffer views to keep vertex and index ordering and constrain the transformations. Both candidates use required `EXT_meshopt_compression` and an unallocated fallback buffer as defined by the extension. The index sequence codec preserves index order. The exact candidate preserves each decoded geometry buffer byte-for-byte. The second candidate rounds the Float32 mantissa to 16 bits for position and UVs and 12 bits for normals. Its accessors retain Float32 storage and have updated extrema. Flute has no tangent accessor. Neither candidate changes primitive assignments, transforms, hierarchy, pivot, texture or image bytes. [Generation script](scripts/3d-toolchain/meshopt-flute.mjs) · [EXT_meshopt_compression specification](https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Vendor/EXT_meshopt_compression/README.md)

| Variant | GLB bytes | Geometry payload | Bytes saved | File reduction | Decoded geometry | Generation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 14,864,312 | 14,448,176 | — | — | 14,448,176 B | — |
| Exact | 7,683,364 | 7,266,765 | 7,180,948 | 48.3% | 14,448,176 B | 166 ms |
| Quantized | 6,498,080 | 6,083,072 | 8,366,232 | 56.3% | 14,448,176 B | 493 ms |

The 393,147 B embedded 1024 × 512 image is unchanged, with the same SHA-256 and texture settings. Triangle count and approximate decoded geometry memory are unchanged. The savings are encoded bytes. Peak decoder heap and GPU execution time were not measured.

The generator independently decoded every emitted buffer and verified a byte-for-byte match against the intended pre-encoding data. Khronos Validator reported zero errors and zero warnings for both packaged and unpacked candidates. It reports the packaged extension as unsupported for internal validation. A separate Three.js GLTFLoader check used the runtime decoder on the packaged files and matched scene triangles, primitive count, texture count and bounds. Raw JSON comparisons verified transforms, structure, materials and image hashes. Exact world-space bounds matched to the recorded precision. The axes span 1.57114 × 1.20793 × 29.45472 model units. Quantized maximum and p95 vector deviations were 0.00009124/0.00006797 for positions, 0.00010410/0.00006656 for normals, and 0.00025120/0.00008399 for UVs. Maximum local position error is about 0.00031% of model length. World bounds shifted by less than 0.0001 model units. [Structural comparisons and validator summaries](reports/3d-optimization/derivatives/meshopt-flute/structural-comparison.json)

## Decoder and isolation

Only the `meshopt-benchmark` build can select a staged Flute URL. The ordinary catalogue and uncompressed loader path continue to work. A shared import promise initializes the Three.js r186 bundled decoder once, with WASM embedded in its JS chunk. The preferred Inspector preparation can start it alongside the atlas after the audio-first gate starts shared work. Model fetch waits for accepted Explore. A failed decoder initialization is handled by the model error path and the startup gate remains usable. Decoder preparation has no model cache of its own. The compressed model shares the existing URL-keyed pending and decoded cache, scene clone and session generation checks. Renderer-local preparation and disposal still belong to each stage.

The decoder chunk was 26,486 B raw, 7,248 B gzip and 6,391 B Brotli. It is dynamically reachable in the experiment build and absent from the ordinary production manifest. The entry JS stayed at 222,861 B raw across the measured builds. The exact Inspector chunk grew by 157 B raw over the benchmark control and its shell by 435 B. The local preview served JS without HTTP encoding. Startup initialization includes fetching the decoder chunk and waiting for WASM; the separate WASM wait mark starts after import resolves and therefore does not isolate native compilation. [Bundle graph and sizes](reports/experiment-5.1-meshopt/bundle.json) · [Decoder](src/lib/model-inspector/experimental-meshopt.ts) · [Cache integration](src/lib/model-inspector/model-resource.ts)

## Chromium screening and controlled comparison

Each screen variant had three cold independent Chromium repetitions. Median Explore-to-ready was 139.6 ms for original, 128.9 ms for exact and 134.3 ms for quantized. Exact offers substantial compression without altering geometry values, so it was selected for the primary matrix. All staged model responses used byte-verified local files, a shared loopback origin, the same no-store policy and no HTTP content encoding. The primary matrix alternated variant order across rounds, with five independent cold repetitions per policy and condition. It used hardware Chromium with ordinary motion, paused synthetic audio, a 1200 × 800 CSS viewport and DPR 1. The shared atlas was verified before Explore. The throttled profile used 10 Mbps and 80 ms latency. [Local fixture and SHA verification](scripts/3d-toolchain/meshopt-fixture.mjs) · [Trial samples](reports/experiment-5.1-meshopt/samples.csv) · [All metric ranges](reports/experiment-5.1-meshopt/summary.json) · [Invalid attempts](reports/experiment-5.1-meshopt/invalid-attempts.csv)

| Metric, ms | Ordinary original → exact | Throttled original → exact |
| --- | ---: | ---: |
| GLB transfer | 32.8 → 20.6 | 12,232.7 → 6,402.1 |
| GLTFLoader parse | 17.6 → 27.3 | 17.2 → 32.1 |
| Meshopt decode window | — → 14.7 | — → 16.3 |
| Post-download preparation | 84.6 → 88.9 | 79.1 → 94.6 |
| Explore → ready | 132.6 → 129.5 | 12,333.6 → 6,521.4 |
| Navigation → ready | 848.9 → 837.2 | 14,653.8 → 8,837.7 |

Throttled Explore-to-ready saved **5.81 s median**. The original ranged from 12,179.1 to 12,389.1 ms and exact from 6,510.7 to 6,548.4 ms. Ordinary latency was close, with ranges of 127.9–138.0 and 126.3–130.9 ms. Chrome reported **14,864,587 → 7,683,638 encoded transfer bytes** including response overhead, with the expected GLB lengths in the response bodies. The CSV separates acceptance-to-stage, acceptance-to-fetch, transfer, decode window, parse, attach, configure, texture work, shader, first render, readiness, reveal and settlement. The decode window spans the three codec promises and includes their scheduling. The whole GLTFLoader parse also includes work outside the codec.

The prepared decoder import-to-ready was 7.1 ms ordinary and 111.0 ms throttled. In a separate decoder-cold trial, initialization after the GLB body took 9.0 ms, with 0.4 ms from module import resolution to WASM readiness. Decoded-cache companions verified a new stage on each repeat and no new matching GLB request, parse or Meshopt decode. [Decoder-cold trial](reports/experiment-5.1-meshopt/exact-cold-decoder-cold/trials.json) · [Decoded-cache trial](reports/experiment-5.1-meshopt/exact-decoded/trials.json)

### Responsiveness

In the three separate unthrottled Chromium diagnostic trials per variant, median rAF intervals were 8.3 ms for both and median p95 intervals were 9.3 → 9.1 ms. The median of each trial’s longest overall gap stayed at 25.0 ms. The median worst gap overlapping parse increased from 15.8 to 24.9 ms, also the median worst overlap with exact decode. Pending and reveal medians were 8.6 → 8.4 and 9.3 → 9.3 ms. No diagnostic trial recorded a Long Task or gap above 33, 50 or 100 ms. In the single 2× CPU trial per policy, parse-overlapping gaps were 24.9 → 41.7 ms and total worst gaps were 50.4 → 50.6 ms. Original and exact each recorded one Long Task, with one and two gaps above 50 ms respectively. Physical low-end mobile speed remains unmeasured. [Original frames](reports/experiment-5.1-meshopt/original-responsiveness/trials.json) · [Exact frames](reports/experiment-5.1-meshopt/exact-responsiveness/trials.json) · [CPU original](reports/experiment-5.1-meshopt/original-cpu/trials.json) · [CPU exact](reports/experiment-5.1-meshopt/exact-cpu/trials.json)

## Native Safari and recovery

Native Safari 27.3 initialized the embedded WASM, decoded exact Flute and rendered the existing offline studio. Both the original and exact variants passed rotation, zoom and hotspot smoke checks, returned to the Map with renderer disposal, and used a decoded model on repeat entry. The native interaction probe used scripted pointer and wheel events. The Chromium probe used trusted CDP input. In the desktop Safari pair at 1024 × 664, parse took 22 → 55 ms and the longest gap overlapping parse was 49 → 66 ms. Exact’s decode window was 22 ms. The exact narrow-viewport smoke at 390 × 740 reached ready, with a 74 ms parse-overlapping gap. Safari HTTP-cache isolation was unavailable. The verified native misses refer to application cache state. The narrow Safari run used normal motion, and the Chromium portrait comparison used emulated reduced motion. [Native observations](reports/experiment-5.1-meshopt/safari.json) · [Safari exact](reports/experiment-5.1-meshopt/safari-exact.png) · [Safari narrow viewport](reports/experiment-5.1-meshopt/safari-exact-mobile.png)

Browser fault probes recovered from a staged GLB HTTP 503 with re-entry and from a simulated WASM initialization failure with Map return. A close while decoder initialization was held disposed the old stage. The new stage reused the pending model without issuing another GLB request. No measured trial started a model at startup. Production build, isolation, lint, composition, spatial, focused model preparation, session and resource tests passed. The full suite stopped at the pre-existing missing legacy activity fixture. Browser startup used synthetic silent audio. [Fault probe](reports/experiment-5.1-meshopt/exact-cold-functional.json) · [Focused regressions](reports/experiment-5.1-meshopt/regression-preparation.log) · [Full suite](reports/experiment-5.1-meshopt/regression-test.log)

## Matched visual evidence

The original and exact Chromium images were pixel-identical in seven matched captures, including authored landscape and reduced-motion portrait views, rotated and zoomed poses, and the Embouchure hole and Keys close-ups. The deterministic screenshot probe used the same scripted orbit and zoom inputs from a fresh camera pose. Separate trusted input verified the interactive gestures. Initial gesture-only screenshots taken after different final poses were retained separately and are excluded from image-equivalence claims. The matched close-ups show the metallic response and key mechanisms with the same lighting and geometry. [Pixel comparisons](reports/experiment-5.1-meshopt/visual-comparison.json) · [Exact landscape](reports/experiment-5.1-meshopt/exact-landscape.png) · [Exact rotated](reports/experiment-5.1-meshopt/exact-rotated.png) · [Exact zoomed](reports/experiment-5.1-meshopt/exact-zoomed.png) · [Exact Keys close-up](reports/experiment-5.1-meshopt/exact-keys.png) · [Exact portrait](reports/experiment-5.1-meshopt/exact-portrait/A-woodwinds-flute-1-visible.png)

## Reproduction

```sh
# Generate into a new workspace from the SHA-verified, read-only Flute baseline.
staged=reports/3d-optimization/derivatives/meshopt-flute
node scripts/3d-toolchain/meshopt-flute.mjs "$staged"
for variant in exact quantized; do
  node scripts/3d-toolchain/validate-glb.mjs "$staged/$variant.glb" "$staged/$variant-validator.json"
  node scripts/3d-toolchain/validate-glb.mjs \
    "$staged/$variant-decoded/flute.glb" "$staged/$variant-decoded-validator.json"
done
node scripts/3d-toolchain/meshopt-verify.mjs "$staged"
sh scripts/3d-toolchain/meshopt-benchmark.sh screen
sh scripts/3d-toolchain/meshopt-benchmark.sh primary exact
sh scripts/3d-toolchain/meshopt-benchmark.sh companion exact
for policy in original exact exact-cold; do sh scripts/3d-toolchain/meshopt-smoke.sh "$policy"; done
node scripts/3d-toolchain/meshopt-results.mjs
node scripts/3d-toolchain/meshopt-visual-results.mjs
```

For native Safari, start the instrumented preview with the selected build and navigate to `/woodwinds/flute`. Install [the native entry probe](scripts/3d-toolchain/meshopt-safari-probe.js) from the console, run `await runMeshoptSafariEntry()`, return, and run it again in the same document. The small native sample does not certify fresh HTTP cache state.

```sh
ATLAS_STARTUP_AUDIO=silent-http ATLAS_STARTUP_NATIVE_OBSERVER=1 ATLAS_MESHOPT_LOCAL=1 \
  node scripts/studio-environment/preview-brotli.mjs /tmp/atlas-meshopt-exact \
  reports/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br 128
```

## Recommendation

Exact Meshopt is the recommended compression configuration for a Flute pilot. The substantial throttled benefit, numerically identical geometry, image identity, continued uncompressed support and cache checks support that choice. Keep the staged assets and decoder benchmark-only for now. I recommend deferring production adoption until follow-up testing characterizes the Safari parse stalls on representative mobile hardware. A narrow desktop viewport and one CPU-throttled Chromium sample provide limited evidence for that decision. Extend the approach to other geometry-heavy instruments only after the Flute review, with individual numerical and visual checks. No assets were published and the application was not deployed.
