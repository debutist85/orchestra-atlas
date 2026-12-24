# Safari navigation cadence follow-up

## What the recording showed

The Safari 27.3 export contains 37 transitions and 4,621 browser callback intervals at a 1512 × 807 CSS-pixel viewport and DPR 2. Orchestra → Strings took 857 ms. It had 51 browser callbacks, 25 map render callbacks, and 22 sampled progress changes. The same approximate two-to-one split continued as rendering features were disabled. The original recorder sampled progress from submitted map frames, so an unchanged sample did not prove that GSAP's internal camera had stopped moving.

The 30 Hz scene guard was real. The configured frame rate was 30, and the same guard applied during idle and navigation. GSAP's timeline updated the camera before asking for a separate browser animation callback. That request was coalesced, but the original scene still dropped roughly every other browser tick. No app-wide GSAP ticker-rate override was present.

Production map navigation now submits the scene from the GSAP timeline update that computed the camera pose. It cancels any queued scene callback for that tick and removes the redundant synchronous preflight submission on the production route. Illustrations and captions still draw from the submitted camera state. The original render cap and adaptive-quality sampling continue for ordinary scene callbacks, including idle. The configured travel duration and easing are unchanged.

## Before and after

Hardware Chromium on M1 Pro / ANGLE Metal. Both runs used the Safari recording's viewport and DPR, all features enabled, with the same five opening transitions from Orchestra to Strings onward through the Strings–Cello revisits. The isolated baseline used the original scheduler with the new event counters. The updated build changed scheduling only. Rates are ranges across the five transitions and include boundary submissions.

| Metric | Before | After |
| --- | ---: | ---: |
| Browser animation callbacks/s | 58.9–60.0 | 59.1–61.3 |
| GSAP ticker updates/s | 58.8–59.9 | 59.1–60.7 |
| Actual camera pose changes/s | 55.0–57.7 | 56.4–58.3 |
| Scene renders and WebGL submission batches/s | 31.4–32.5 | 60.0–60.8 |
| Illustration transform writes/s | 28.2–58.0 | 57.0–115.4 |
| Browser interval p50 / p95 / p99 | 16.7 / 16.7–16.8 / 16.8 ms | 16.7 / 16.7–16.8 / 16.8 ms |
| Scene submission interval p50 / p95 / p99 | 33.3–33.4 / 33.8–34.5 / 33.9–35.3 ms | 16.6–16.7 / 18.3–18.5 / 18.5–18.7 ms |
| Transition duration | 801–850 ms | 806–816 ms |

Camera-pose counts are slightly below ticker counts because the timeline includes its unchanged lead-in. Illustration writes count individual images, so two visible illustrations can produce two writes per scene submission. Submission intervals are timestamps on the CPU, not actual GPU completion or display presentation.

## Illustration pacing remains a separate question

Safari p95 values below are medians of the two reciprocal revisits in each direction per configuration. The first Orchestra → Strings transition is excluded because it has no departing illustration and measured 18 ms p95.

| Cumulative controls disabled | Return to Strings p95 | Enter Cello p95 |
| --- | ---: | ---: |
| None | 30 ms | 30 ms |
| Masks | 30 ms | 29.5 ms |
| Masks and crossfade | 18.5 ms | 29 ms |
| Masks, crossfade, camera transform updates | 19 ms | 20 ms |

Subsequent cumulative switches for variant upgrades, bloom, idle, captions, and background preparation remained in roughly the same p95 band. Two visits per cell, sequential testing, and cumulative toggles limit attribution. Disabling the group crossfade also removes the outgoing image earlier, so that comparison jointly changes opacity animation and overlapping surface lifetime. The recording does not isolate a mask-only, alpha-only, or transform-only causal cost.

The DOM renderer already composes the camera and authored transforms on the image itself. The wrapper has no animated transform, and an image rewrite occurs only on camera movement, frame/orientation changes, mounting, or a variant swap. Opacity writes are gated on effective fade state changes. The dedicated artwork group is below the WebGL canvas and holds at most two images. The sampled Cello original was 523 × 1516 pixels, about 3.0 MiB of estimated decoded RGBA. Its measured projected box peaked around 624 × 1170 CSS px, corresponding to an estimated 2.92 million device pixels at DPR 2. Around 2.02 million device pixels intersected the viewport at that sample. These rectangular estimates include transparent pixels and do not show Safari tile allocation. A separate Chromium LayerTree snapshot during the overlap showed two moving masked images with untransformed wrappers; it attributed an accelerated layer directly to the WebGL canvas. Chromium did not directly attribute a layer to either image in that snapshot. Neither the Safari export nor that Chromium snapshot establishes actual Safari raster, tile, or compositing costs.

Both first destinations had a decoded small variant before zooming. The export logged 53 asset events, with no tracked overlap in the 28 original long-interval samples. The scheduler patch keeps preload, variants, image fidelity, crossfades, and the existing Safari artifact mitigation intact. No compositing optimization was applied based on these cumulative tests.

## Measurement changes and next check

The production build, motion unit checks, and Chromium browser regressions for recording, isolation, asset loading and variant upgrades passed. A post-fix Safari run remains unavailable because Safari WebDriver timed out creating a session.

The development monitor now tracks browser callbacks, GSAP ticker advances, camera pose changes, scene renders, WebGL submission batches and draw calls, and illustration transform writes separately. Raw render events are timestamped, GSAP is sampled via its ticker frame counter, and schema version 2 exports rates by transition. The budget counts allow 1 ms of timestamp quantization. Reprocessing the Safari v1 export with that tolerance changes the over-budget count from 2,607 to 1,056 and the over-double-budget count from 28 to 26. This changes classification only.

Use [M-key recording](navigation-performance-recording.md) in Safari with defaults restored. Repeat the same route at the same DPR, then disable only crossfades in one run and only illustration transform updates in a separate run. Keep the warm/cold order controlled. A Safari Web Inspector rendering trace during those comparisons can show repaint and compositing evidence that rAF alone cannot. Do not compare the old and new artwork p95 as an isolated artwork optimization because the new scheduler deliberately submits more camera poses.
