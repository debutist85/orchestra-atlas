# Orchestra Atlas — Experiment 6.1 · Offline texture consolidation

**Recommend Bassoon for the next local baseline after approval. Reject the current Trombone packing candidate.** Both reduce preparation by 15 calls and meet their size and memory targets. Bassoon showed no perceptible change in the matched views. Trombone passed offline and Chromium byte checks, but native Safari changed packed-channel readback and shows small reflective shading differences. The verified mixed baseline has not been replaced.

## Transformations and independent verification

Both derivatives start with the SHA-256-verified Experiment 5.4 mixed-stage files. The tool rewrites texture-only GLB payloads and references. There is no scene re-export and the same files are served only through isolated local fixtures. The existing per-texture scheduler, model catalogue and decoder are used throughout. [Audit](3d-texture-asset-audit.md) · [Mixed baseline](3d-meshopt-production-adoption.md) · [Transformation](scripts/3d-toolchain/texture-consolidate.mjs)

- **Bassoon.** For source images #1, #3, …, #31, raw R and G values are always 127 or 128, B is 255 and A is 255. The means for R and G are near 128. A single linear **[128, 128, 255, 255]** texel preserves a slight quantized normal bias and removes the dither. All 17 material references to those 16 images now share one normal texture object. Normal bindings, sampler, material factors and the detailed main-body normal #34 are preserved.
- **Trombone.** Fifteen same-size, same-sampler and same-UV pairs now share ORM RGB plus specular intensity A. The straight-alpha PNG writer uses adaptive filtering, which preserves the decoded RGBA values and brought the output within the size gate. Original specular image #37 stays separate. Normal and base-color bytes are unchanged.

The independent verifier checked every retained non-image view, including **64 byte-identical Trombone Meshopt streams** and their decoded bytes, and **72 Bassoon non-image views**. It checked scene and accessor metadata with remapped view references, material factors and slot assignments, unchanged image payloads, and Three.js bounds, draw counts and triangle counts. Both GLBs recorded **zero Khronos Validator errors**. Sharp compared every packed RGBA texel against the baseline ORM RGB and specular A. Chromium decoded all 15 packed images with straight-alpha ImageBitmap, uploaded to WebGL and read back identical RGBA hashes. Native Safari failed all 15 RGBA hashes. A separate within-Safari, per-channel comparison used the original ORM and original specular images as the control. Every packed image differed in each ORM R, G and B channel, while specular A remained exact for all 15. The discrepancy was reproduced with straight-alpha bitmap options and unchanged offline PNG channel data. The test establishes a browser-path difference without isolating the exact WebKit decode or upload step. [Safari RGBA hashes](reports/experiment-6.1-texture-consolidation/safari-packed-channels.json) · [Safari per-channel comparison](reports/experiment-6.1-texture-consolidation/safari-channel-comparison.json) [Verifier](scripts/3d-toolchain/texture-consolidation-verify.mjs) · [SHA-256 and transform parameters](reports/experiment-6.1-texture-consolidation/manifest.json) · [Independent results](reports/experiment-6.1-texture-consolidation/verification.json)

| Metric | Bassoon baseline → candidate | Trombone baseline → candidate |
| --- | ---: | ---: |
| Whole GLB | 2,731,812 → 2,002,324 B | 2,920,780 → 2,913,488 B |
| Whole GLB reduction | 729,488 B (26.70%) | 7,292 B (0.25%) |
| Embedded images | 2,263,346 → 1,536,151 B | 816,277 → 811,285 B |
| Embedded image count | 37 → 22 | 58 → 43 |
| glTF texture definitions | 70 → 54 | 64 → 49 |
| Parsed Three.js texture objects | 37 → 22 | 58 → 43 |
| Estimated RGBA8 upload footprint with mips | 52.00 → 30.67 MiB | 32.33 → 27.33 MiB |
| Texture initialization calls per stage | 37 → 22 | 58 → 43 |

| Model | Baseline SHA-256 | Candidate SHA-256 |
| --- | --- | --- |
| Bassoon | `fbcbe8f4f7b89585bf316ccc33ec19d063d4db924ce5bc84fbbc6c9b62647f4f` | `0fa55dd0d5f69158cab5e5c29cbfdb6d79515b536fa928f508565241c529e27a` |
| Trombone | `1e8948565547d998ef97b87bd88129aa3af7ff97e5381b9a3c9d2b59efd791ab` | `740f8e1aa60ad8b363081d652576b04575b76794723a13107e801dbe24ff7534` |

The footprint model is a sum of inferred sampler and color-space configurations. It estimates payload bytes and does not measure renderer allocation, GPU residency or CPU image memory.

## Matched visual comparisons

Chromium captured identical viewport, lighting and renderer settings on the same local build at 1200×800, DPR 1, with reduced motion. The views include opening composition, Bassoon Bocal and Keys, Trombone Bell, Mouthpiece and Slide Braces, a fixed roughly 3× close zoom and the same rotated close zoom. Inspector OrbitControls has no positive minimum camera distance, so there is no discrete maximum zoom position. The fixed close-ups show the finish and highlights without attempting to drive the camera inside the model. The comparisons use baseline on the left, candidate in the middle and an 8× amplified pixel difference on the right.

The Chromium pairs show no perceptible change in instrument surfaces, highlight shape or legible details. Across 1200×800 screenshots, the Bassoon mean absolute difference was at most **0.00224** per 8-bit channel, with at most six pixels changing by over eight levels. Trombone changed at most eight pixels per view, with at most two over eight levels. These are captured-frame comparisons, without continuous video or physical mobile mip cadence measurements. [Chromium comparison directory](reports/experiment-6.1-texture-consolidation/chromium/) · [Bassoon rotated close-up](reports/experiment-6.1-texture-consolidation/chromium/bassoon-comparison-rotated-close-zoom.png) · [Trombone rotated close-up](reports/experiment-6.1-texture-consolidation/chromium/trombone-comparison-rotated-close-zoom.png) · [Pixel summaries](reports/experiment-6.1-texture-consolidation/visual-comparison.json)

Native Safari used 1024×664 CSS px, DPR 2, normal motion, and the same camera gestures and authored views across each pair. The Bassoon Bocal and rotated close-up had no pixels with channel deltas over eight levels. The handful in Keys and larger raw differences in the overview and close zoom were consistent with hotspot indicators, idle pose or the interaction hint. Inspection found no visible change on Bassoon surfaces. Trombone Bell, Mouthpiece, Slide Braces and rotated close views show low-amplitude differences on reflective parts in the amplified panel, beyond UI variation. There was no broad silhouette or UV shift. This matters because the candidate was required to preserve specular and ORM behavior exactly. [Safari comparison directory](reports/experiment-6.1-texture-consolidation/safari/) · [Bassoon Bocal](reports/experiment-6.1-texture-consolidation/safari/bassoon-comparison-bocal.png) · [Trombone Bell](reports/experiment-6.1-texture-consolidation/safari/trombone-comparison-bell.png) · [Trombone rotated close-up](reports/experiment-6.1-texture-consolidation/safari/trombone-comparison-rotated-close-zoom.png)

## Focused performance

The existing Chromium benchmark used three independently launched cold targets per asset and variant, alternating which variant ran first by round. It used the same staged app, 128 px offline studio environment, hardware WebGL, paused transport and local silence. It verified visible readiness, startup without model downloads, network transfer and renderer disposal. A same-document second entry per asset and variant confirmed decoded reuse without fetch or parse. [Chromium baseline example](reports/experiment-6.1-texture-consolidation/baseline-1/trials.json) · [Chromium candidate example](reports/experiment-6.1-texture-consolidation/candidate-1/trials.json) · [Timing samples and ranges](reports/experiment-6.1-texture-consolidation/timing-summary.json)

Cold medians in milliseconds. Largest pending gap is the median of each trial's largest rAF gap from accepted entry to readiness. Texture gaps are computed within the texture phase. These callback measurements do not measure displayed-frame drops.

| Browser / model | Texture preparation | Body complete → ready | Explore → ready | Largest pending gap | Largest texture-phase gap |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chromium Bassoon | 288.0 → 169.3 | 380.4 → 248.9 | 410.1 → 279.0 | 16.7 → 16.8 | 9.2 → 9.2 |
| Chromium Trombone | 467.3 → 338.6 | 567.8 → 430.6 | 598.1 → 460.7 | 17.6 → 16.7 | 9.3 → 9.2 |
| Safari Bassoon | 591 → 345 | 742 → 471 | 767 → 495 | 39 → 41 | 18 → 18 |
| Safari Trombone | 940 → 687 | 1,088 → 819 | 1,113 → 844 | 37 → 47 | 22 → 19 |

Both texture-preparation improvements exceeded the repeat spread in each browser. Safari completed three foreground cold entries per asset and variant with unique documents, a decoded lookup miss, a verified network transfer and matching body size. Preparation ranges were 584–595 → 339–349 ms for Bassoon and 934–941 → 679–692 ms for Trombone. Median intra-entry rAF spacing stayed near 8.3 ms in Chromium and 17 ms in Safari. The Safari Trombone largest-gap ranges were 35–40 ms at baseline and 34–47 ms on the candidate. That overlap and the small sample leave the cadence change inconclusive. The Chromium decoded repeats reached readiness in **360.4 → 231.6 ms** on Bassoon and **529.6 → 407.6 ms** on Trombone. Those repeat samples still include renderer-local texture preparation after cached parse reuse. Safari repeats reached readiness in **670 → 422 ms** on Bassoon and **1,033 → 772 ms** on Trombone. All four repeated Safari cases used a decoded hit and recorded no model fetch or parse. [Safari Bassoon trace](reports/experiment-6.1-texture-consolidation/safari-bassoon-candidate-2.json) · [Safari Trombone trace](reports/experiment-6.1-texture-consolidation/safari-trombone-candidate-2.json)

## Acceptance and reuse

- **Bassoon technical gates pass.** Savings exceed 600,000 B and the call reduction is 15. Preserve the staged baseline until explicitly adopting the candidate.
- **Trombone fails the cross-browser channel and appearance gate.** Fifteen calls and approximately 5.00 MiB are removed, and the GLB is 7,292 B smaller. The offline verifier and Chromium preserved the decoded bytes. Native Safari did not. Keep baseline Trombone unchanged.
- **Follow-up.** The Bassoon technique is suitable for a separate, bounded Tuba check on the four near-neutral normal maps. The Snare Drum base normal spans two levels and is a single map. Test the same method for transfer and memory only, with no meaningful expected call reduction from sharing. Both require their own close-up and physical mobile visual checks. No extra instrument was processed here.

Build, lint with existing warnings, production isolation, and composition checks passed. Physical mobile Safari, real playback continuity, longer filtering or rotation video, and full GPU allocation measurements remain unverified. No assets, Worker or application were published or deployed.

## Reproduction

```sh
node scripts/3d-toolchain/texture-consolidate.mjs
node scripts/3d-toolchain/texture-consolidation-verify.mjs
VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=true npm run build -- --manifest --outDir /tmp/atlas-texture-consolidation
```

Serve the build with the existing studio preview and 128 px baked atlas. Set `ATLAS_TEXTURE_CONSOLIDATION=baseline` on port 4176 and `candidate` on 4177, with `ATLAS_STARTUP_AUDIO=silent-http` and `ATLAS_STARTUP_NATIVE_OBSERVER=1`. The fixture serves both variants with no-store GLBs and validates their SHA-256 values before listening. Use scenario A diagnostic and scenario D timing in the [existing model benchmark](tests/model-performance-browser.mjs), targeting `woodwinds/bassoon,brass/trombone`, with three A repetitions per variant and one D repetition.

```sh
node scripts/3d-toolchain/texture-consolidation-visual.mjs
node scripts/3d-toolchain/texture-consolidation-results.mjs
```

For native Safari, use the same local origins and the [browser probe](scripts/3d-toolchain/texture-consolidation-browser.js) in the foreground tab. Navigate to a fresh document for each cold entry, then test a same-document decoded repeat. Sample frames alongside entry and capture each settled pose using the same zoom and pointer steps as the Chromium visual runner. Use `packedHashes(url, indices, true)` to compare per-channel browser hashes against the original ORM and specular images using the manifest indices.
