# Safari illustration rendering experiments

Open the **M** performance monitor in development and choose **Artwork rendering experiment**. The selector applies one experiment at a time. **Restore defaults** returns to the existing renderer and ordinary isolation settings. Apply changes while the camera is settled. The original HTML image renderer is the production path.

| Experiment | Change under test | What to verify in Safari |
|---|---|---|
| Separate static artwork and animated wrapper | The wrapper takes the camera transform and animated opacity. The image retains authored placement, rotation, tint, mask and base opacity. | Look for tile seams, clipping or stale artwork during fast back navigation. Compare paint and composite activity to see whether Safari reuses the inner surface. |
| Clip at artwork viewport | Clip at the edges of the full artwork host with `overflow: clip`. | Visible art should extend beyond the composition frame and reach the viewport edge as before. Check whether Safari allocates or paints less despite the outer map already clipping. |
| Contain paint at artwork viewport | Apply `contain: paint` to the full artwork host, a separate test of a paint boundary. | Check the same viewport edges and layer order. A paint boundary may change compositor behavior without reducing filter or mask intermediates. |
| Reduce crossfade overlap | The outgoing fade reaches zero at 78% of eased travel progress, while the incoming fade starts at 22%. The outgoing layer detaches at zero. | Check the slightly deeper dip between images and that a reversed or interrupted transition resumes from the visible opacities. Compare time with two painted image layers. |
| Use decoded small variants during travel | Snapshot a ready small source at travel start for each eligible layer. Swap the image atomically, and restore the decoded original on settlement or when it becomes ready. | Check fine detail at the endpoint and any sharpness step on entry or exit. Separate intervals near the swap from intervals during travel. Geometry and mask coordinates stay fixed. |

The resolution experiment uses the runtime’s small variant if available and decoded. Trombone, Trumpet and Tuba have no genuinely smaller runtime variant. For a test with one of those assets, generate or select a proportional small WebP and arm it for that route in **Illustration experiments** while at the parent. Run `node scripts/audit-navigation-artwork.mjs` to produce the local Trombone, Horn and Contrabass variants. In transition-resolution mode the armed file is only a travel candidate and the original returns at settlement. Use a smaller file of the same instrument and proportion. Clear the arm at the parent before each ordinary baseline. During normal navigation the original may already be available or a small fallback may already be mounted, so check the recording to establish which source the experiment actually displayed.

## Safari procedure

1. Use the same Safari version, display, refresh mode, viewport and DPR for all passes. Start with the viewport that stutters. Keep one foreground tab, browser zoom fixed and Web Inspector closed during timing.
2. With the mode selected, warm by navigating once into and out of Horn, Contrabass, Trombone, Trumpet, Cello and Tuba. Allow the artwork to settle. Return to the direct parent between entries and keep unrelated isolation switches at their defaults.
3. Start recording with **M** and hide the panel during timing. Repeat five direct parent → instrument → parent round trips per route, waiting for each leg to settle. Export each mode separately. Restore defaults before selecting another mode and repeat baseline after the last experiment. Compare entry and exit separately using interval median, p95, p99, max, and over-budget counts alongside scene and WebGL batch cadence.
4. For geometry and overlap, run a separate recording with **Capture geometry at every scene render**. Inspect combined bounds, effective opacity and the number of presentable layers. In the separated mode the recorded transform multiplies the wrapper and image matrices and the recorded opacity multiplies their opacities. In the resolution mode look for `transition-resolution` asset events and verify that the intrinsic dimensions change while the projected box tracks the baseline.
5. In a separate Web Inspector capture, compare paint, rasterization, compositing and visible glitches. Include fast enter–exit interruption and portrait orientation. Frame callbacks and scene submissions alone cannot establish surface reuse or GPU allocation. Promote a change only when the Safari timing and visual comparisons agree.

## Automated comparison

Safari WebDriver timed out during session creation. The automated comparison below uses Chromium to check the controls and collect a reference trace. Safari surface reuse, intermediate allocations, rendering artifacts and performance benefits remain unverified.

Chromium tests used 1512×807 CSS pixels at DPR 2, the same route sequence, and two recorded round trips per route and mode after warming. Timing and full-frame geometry were measured separately. The table pools the 24 instrument legs for each mode and reports median per-leg cadence.

| Mode | p50 / p95 / p99 / max (ms) | > budget / > 2× budget | Browser / camera / scene / WebGL / illustration writes per s | Median duration (ms) |
|---|---:|---:|---:|---:|
| Baseline | 16.7 / 16.7 / 16.8 / 33.4 | 2 / 0 | 59.9 / 57.0 / 60.6 / 60.6 / 114.0 | 807 |
| Separated wrapper | 16.7 / 16.8 / 16.8 / 33.4 | 2 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.9 | 807 |
| Viewport clip | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.6 | 810 |
| Viewport paint containment | 16.7 / 16.7 / 16.8 / 33.4 | 3 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.6 | 808 |
| Reduced overlap | 16.7 / 16.8 / 16.8 / 33.3 | 2 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 71.6 | 810 |
| Transition resolution | 16.7 / 16.8 / 16.8 / 33.3 | 2 / 0 | 60.3 / 56.9 / 60.3 / 60.3 / 113.8 | 809 |

Directional p95 by route, expressed as entry / exit in milliseconds.

| Instrument | Baseline | Separated wrapper | Viewport clip | Viewport paint containment | Reduced overlap | Transition resolution |
|---|---:|---:|---:|---:|---:|---:|
| Horn | 16.7 / 16.7 | 16.7 / 16.8 | 16.7 / 16.7 | 16.7 / 16.7 | 16.8 / 16.7 | 16.8 / 16.7 |
| Contrabass | 16.7 / 16.7 | 16.8 / 16.8 | 16.8 / 16.8 | 16.8 / 16.8 | 16.7 / 16.8 | 16.8 / 16.7 |
| Trombone | 16.7 / 16.7 | 16.8 / 16.8 | 16.8 / 16.8 | 16.7 / 16.8 | 16.8 / 16.7 | 16.7 / 16.8 |
| Trumpet | 16.8 / 16.7 | 16.8 / 16.8 | 16.8 / 16.7 | 16.7 / 16.7 | 16.7 / 16.8 | 16.7 / 16.8 |
| Cello | 16.7 / 16.8 | 16.7 / 16.7 | 16.7 / 16.8 | 16.7 / 16.8 | 16.8 / 16.7 | 16.7 / 16.8 |
| Tuba | 16.8 / 16.7 | 16.7 / 16.7 | 16.8 / 16.7 | 16.8 / 16.8 | 16.8 / 16.8 | 16.8 / 16.8 |

The browser check compared all six settled projected boxes, computed masks and effective opacity for each mode. The settled bounds agreed within 0.05 CSS px. Separate resolution checks saw Horn switch to a decoded smaller source during both legs and restore the original after entry. For Trombone, an armed 543×724 local file produced the order small → original → small across one round trip. Each swap retained the existing image box and used a single image element per artwork layer.

Reduced overlap lowered transform writes from 114.0 to 71.6 per second in the Chromium test. A separate Contrabass geometry recording found that both layers were visible together for about 166–167 ms, down from 732–733 ms at baseline. The baseline, reduced-overlap, and separated modes each settled to one layer after an interrupted return. Frame pacing and scene submissions stayed near the baseline for all modes. The Chromium data supports that the interventions took effect. A production change still requires repeatable Safari measurements and visual review.


## Safari 27.3 benchmark

Apple’s native Safari MCP ran the Vite development app in one dedicated visible tab at 1024 × 664 CSS px and DPR 2, with reduced motion off. The test drove the app’s normal history navigation and used the existing M-key monitor. Each condition began at defaults and warmed all six routes before recording five settled round trips per route with the monitor hidden. The repeat baseline followed the five isolated modes. The seven timing exports contain 420 instrument legs, excluding the intervening parent changes. Full-frame geometry was disabled. The monitor still takes its default periodic geometry samples.

The preflight median callback interval on Brass was 33 ms, so the monitor was fixed at a 30 Hz budget. Trumpet travel reached about 60 callbacks per second in the same viewport. Physical display refresh and presentation cadence could not be verified. The exports retain the monitor’s raw counts. The directional CSV also recalculates both budgets against a fixed 60 Hz reference with the monitor’s 1 ms tolerance. Cadence values are medians of the five leg rates. The percentile table pools callbacks within each route and direction.

| Instrument | Baseline | Separated wrapper | Viewport clip | Paint containment | Reduced overlap | Travel resolution | Repeat baseline |
|---|---:|---:|---:|---:|---:|---:|---:|
| Horn | 24 / 24 | 25 / 25 | 25 / 24 | 24 / 23 | 29 / 30 | 25 / 25 | 26 / 25 |
| Contrabass | 67 / 66 | 67 / 66 | 67 / 66 | 67 / 65 | 69 / 65 | 66 / 66 | 67 / 66 |
| Trombone | 47 / 47 | 48 / 48 | 47 / 47 | 47 / 46 | 49 / 46 | 49 / 52 | 48 / 47 |
| Trumpet | 19 / 19 | 20 / 19 | 19 / 19 | 19 / 19 | 18 / 18 | 22 / 21 | 19 / 19 |
| Cello | 26 / 26 | 31 / 26 | 25 / 25 | 26 / 25 | 33 / 33 | 30 / 29 | 26 / 25 |
| Tuba | 22 / 22 | 23 / 23 | 22 / 22 | 23 / 22 | 29 / 30 | 24 / 23 | 23 / 23 |

Each cell reports entry / exit p95 in milliseconds.

| Contrabass mode | Leg | p50 / p95 / p99 / max (ms) | >1× / >2× 60 Hz budget / samples | Camera / scene / WebGL / illustration writes per s |
|---|---|---:|---:|---:|
|---|---|---:|---:|---:|

|---|---|---:|---:|---:|
| baseline | entry | 61 / 67 / 72 / 72 | 65 / 60 / 86 | 16.9 / 20.5 / 20.5 / 33.8 |
| baseline | exit | 61 / 66 / 68 / 68 | 68 / 65 / 80 | 16.8 / 19.2 / 19.2 / 33.6 |
| separated | entry | 63 / 67 / 70 / 70 | 65 / 61 / 84 | 16.8 / 20.3 / 20.3 / 33.5 |
| separated | exit | 62 / 66 / 67 / 67 | 70 / 65 / 81 | 16.9 / 19.3 / 19.3 / 33.9 |
| viewport-clip | entry | 61 / 67 / 70 / 70 | 67 / 60 / 85 | 16.8 / 20.4 / 20.4 / 33.7 |
| viewport-clip | exit | 60 / 66 / 68 / 68 | 70 / 65 / 80 | 17.1 / 19.5 / 19.5 / 34.1 |
| viewport-contain | entry | 61 / 67 / 72 / 72 | 72 / 61 / 84 | 17.3 / 20.9 / 20.9 / 34.5 |
| viewport-contain | exit | 60 / 65 / 66 / 66 | 68 / 65 / 81 | 17.0 / 19.4 / 19.4 / 34.0 |
| reduced-overlap | entry | 17 / 69 / 78 / 80 | 56 / 35 / 155 | 31.7 / 35.3 / 35.3 / 36.4 |
| reduced-overlap | exit | 20 / 65 / 68 / 71 | 69 / 45 / 119 | 27.4 / 28.6 / 28.6 / 32.3 |
| transition-resolution | entry | 61 / 66 / 68 / 68 | 67 / 60 / 85 | 17.0 / 20.6 / 20.6 / 34.0 |
| transition-resolution | exit | 61 / 66 / 68 / 68 | 70 / 65 / 81 | 16.9 / 19.3 / 19.3 / 33.8 |
| baseline-repeat | entry | 61 / 67 / 73 / 73 | 67 / 60 / 87 | 16.9 / 20.4 / 20.4 / 33.7 |
| baseline-repeat | exit | 59 / 66 / 67 / 67 | 70 / 65 / 81 | 16.8 / 19.2 / 19.2 / 33.7 |

The repeat baseline reproduced the Contrabass p95 at 67 ms entering and 66 ms exiting. Separating the wrapper, clipping the viewport and containing paint kept Contrabass camera, scene and WebGL cadence close to baseline. Reduced overlap increased Contrabass scene cadence and shortened the typical gap, while p95 stayed at 69 ms entering and 65 ms exiting. Entry p99 and max increased, and Horn, Cello and Tuba had higher p95s in both directions. The timing results do not support promoting any mode.

The resolution trace confirmed small and original source swaps for Horn and Contrabass, and the armed 543 × 724 Trombone file swapped with its 1086 × 1448 original. Trumpet and Tuba served as controls without their own smaller source, though the Brass parent still switched. For Contrabass entry, the callback intervals overlapping recorded swaps had a 58 ms p95 (17 intervals), versus 66 ms for the other travel intervals (72 intervals). Exit was 65 ms around swaps (19 intervals) and 66 ms elsewhere (67 intervals). This timestamp split includes swaps on both the parent and instrument layers and shows coincidence only. Trombone p95 rose from 47/47 ms to 49/52 ms with the local source armed.

### Geometry and visual review

Six separate full-frame geometry recordings covered the same routes. The settled artwork boxes, computed masks and effective opacities matched the baseline checks for all six routes. Each mode also included one rapid enter–reverse test for Horn, Contrabass and Trombone. All 18 reversals settled with a single image belonging to the parent. For one normal Contrabass round trip in each geometry recording, the sampled span from the first to last frame with two visible layers was 678/668 ms at baseline and 157/125 ms with reduced overlap on entry/exit. Peak combined projected boxes fell from about 4.35/4.36 million device pixels to 3.69 million in each direction. These are geometric estimates that include transparent pixels.

Safari screenshots sampled travel, reversal and settlement in the landscape viewport. Separate 664 × 755 CSS px portrait screenshots compared baseline, viewport clipping and paint containment during Contrabass travel and reversal. The reviewed frames showed no visible tile seams, stale image tiles or unintended clipping. Reduced overlap showed a deeper dip in artwork visibility as intended. The Trombone endpoint screenshot used the restored 1086 × 1448 original. These spot checks leave single-frame tile artifacts and the perceptibility of the sharpness swap in continuous motion unverified.

The Safari MCP session exposed screenshots, JavaScript and network inspection. A Web Inspector rendering timeline capture was unavailable through the connected tools. Callback timing, scene submissions and projected artwork bounds cannot establish paint or raster cost, GPU completion, or surface reuse.

The timing tab reported visible throughout the runs. Document focus was false in the initial check and at all 20 leg endpoints in a separate post-resize baseline/reduced-overlap repeat at the same measured viewport and DPR. Foreground keyboard focus was therefore unconfirmed. In that repeat, reduced overlap again shortened the Contrabass p50 (64/65 ms to 17/18 ms) without a clear p95 gain in both directions (79/71 ms to 75/71 ms). Keep the existing HTML artwork renderer. The most useful follow-up would be continuous visual playback and a separate rendering timeline with a verified focused Safari window and a known display refresh setting.

The local export bundle is under `reports/assets/illustrations/safari-illustration-2026-12-23/`. It includes the raw monitor JSON, the directional CSV with all six routes and both budget references, the geometry and asset-swap summaries, and Safari visual checkpoints.

## Sequential fade and tint follow-up

The development monitor adds **Fade illustrations sequentially**. The departure fades over the first half of eased camera travel. The renderer detaches it before the arrival fades over the second half, including a frame that skips the midpoint. Reversing while the destination is already visible resumes from that artwork's current opacity. Camera duration and easing use the existing navigation motion. **SVG illustration tint** independently bypasses the image's SVG filter. **Illustration masks** controls the CSS mask separately. Both switches default to enabled and leave authored settings intact.

Compare baseline, reduced overlap and sequential fade with tint and masks enabled. Use baseline crossfade for the four tint/mask combinations and repeat baseline after the final timing condition. Record five warmed entry and exit legs per route for Horn, Contrabass and Trombone and for the Trumpet, Cello and Tuba controls. Full-frame geometry belongs in a separate pass. The exported `renderedArtworkLayers` field counts presentable image boxes, which can verify sequential handoff without inferring Safari compositor allocation.

Use the 1024 × 664 CSS px, DPR 2 viewport that reproduced the issue. Verify Safari is visible and the document has focus before recording. Record focus, visibility, viewport and DPR throughout the run, capture Safari's version and any verified display refresh information, and stop if focus or visibility changes. Collect continuous playback and screenshots separately so the capture does not affect timing. No composition-preserving margin-trimmed or reoriented Trombone asset was found in the current implementation.

A Safari 27.3 functional check verified the four tint/mask combinations via computed CSS and sampled 467 animation callbacks during sequential navigation, including early and late reversals. It observed at most one rendered artwork layer, and reversals settled to the correct parent artwork. The tab was visible at 1024 × 664 CSS px and DPR 2 but reported `document.hasFocus() === false`. These checks establish behavior only. The timing runs below started after manual Safari activation and renewed focus verification.

### Focused Safari 27.3 results

The native Safari MCP ran the complete timing matrix with the tab focused and visible at 1024 × 664 CSS px, DPR 2, and reduced motion off. CoreGraphics reported a 120 Hz display mode. Preflight Safari callbacks had a 17 ms median, so the monitor used a fixed 60 Hz comparison budget plus its 1 ms tolerance. All seven accepted timings had five warmed round trips per route, for 420 settled instrument legs. A focus interruption invalidated the first masks-only attempt. That condition was rewarmed and recorded again. Full-frame geometry was recorded separately.

Directional p95 is reported as entry / exit in milliseconds.

| Instrument | Baseline | Reduced overlap | Sequential fade | Tint off | Masks off | Both off | Repeat baseline |
|---|---:|---:|---:|---:|---:|---:|---:|
| Horn | 27 / 26 | 29 / 33 | 30 / 30 | 18 / 18 | 25 / 25 | 17 / 17 | 26 / 26 |
| Contrabass | 71 / 70 | 73 / 70 | 70 / 69 | 18 / 19 | 69 / 69 | 17 / 17 | 72 / 70 |
| Trombone | 51 / 50 | 51 / 50 | 50 / 48 | 18 / 18 | 50 / 49 | 17 / 17 | 51 / 50 |
| Trumpet | 22 / 20 | 20 / 20 | 19 / 19 | 18 / 18 | 18 / 19 | 18 / 17 | 20 / 20 |
| Cello | 28 / 26 | 31 / 33 | 28 / 29 | 18 / 19 | 27 / 26 | 17 / 17 | 28 / 28 |
| Tuba | 24 / 24 | 28 / 26 | 30 / 32 | 19 / 18 | 22 / 23 | 18 / 18 | 24 / 23 |

| Contrabass mode | Leg | p50 / p95 / p99 / max (ms) | >1× / >2× budget / samples | Camera / scene / WebGL batches per s |
|---|---|---:|---:|---:|
| baseline | entry | 64 / 71 / 87 / 87 | 64 / 55 / 80 | 16.3 / 20.1 / 20.1 |
| baseline | exit | 63 / 70 / 72 / 72 | 68 / 62 / 77 | 16.3 / 18.4 / 18.4 |
| reduced-overlap | entry | 17 / 73 / 82 / 83 | 56 / 35 / 146 | 31.6 / 35.3 / 35.3 |
| reduced-overlap | exit | 17.5 / 70 / 74 / 75 | 61 / 45 / 122 | 28.4 / 29.6 / 29.6 |
| sequential-fade | entry | 17 / 70 / 85 / 85 | 45 / 29 / 167 | 36.1 / 39.7 / 39.7 |
| sequential-fade | exit | 17 / 69 / 76 / 77 | 55 / 37 / 137 | 32.2 / 33.5 / 33.5 |
| tint-off | entry | 17 / 18 / 21 / 24 | 27 / 0 / 245 | 56.7 / 60.3 / 60.3 |
| tint-off | exit | 17 / 19 / 23 / 25 | 34 / 0 / 250 | 57.0 / 60.7 / 60.7 |
| masks-off | entry | 64 / 69 / 75 / 75 | 66 / 58 / 84 | 16.3 / 19.9 / 19.9 |
| masks-off | exit | 62 / 69 / 70 / 70 | 67 / 62 / 79 | 16.2 / 18.7 / 18.7 |
| tint-and-masks-off | entry | 17 / 17 / 23 / 33 | 10 / 0 / 244 | 57.0 / 60.6 / 60.6 |
| tint-and-masks-off | exit | 17 / 17 / 18 / 26 | 6 / 0 / 248 | 56.4 / 60.0 / 60.0 |
| baseline-repeat | entry | 64 / 72 / 81 / 81 | 64 / 57 / 84 | 16.1 / 19.8 / 19.8 |
| baseline-repeat | exit | 64 / 70 / 72 / 72 | 67 / 62 / 79 | 16.0 / 18.2 / 18.2 |

Tint was the dominant measured contributor at this viewport. Disabling SVG tint while retaining CSS masks brought all three affected instruments to 18–19 ms p95 on both legs. Disabling masks alone kept Contrabass near 69 ms and Trombone at 50/49 ms. With tint already off, also removing masks gave a small further p95 change to 17 ms and reduced counts above the 60 Hz budget. The factorial comparison does not show a large tint–mask interaction of the kind that would make masks removal substitute for removing the SVG filter. The isolation applies to both the family and instrument artwork, so the trace cannot apportion the cost between those surfaces.

Sequential fade improved median intervals and submission cadence beyond the original crossfade. It left Contrabass p95 at 70/69 ms against the original 71/70 ms and reduced overlap at 73/70 ms. Contrabass entry p99 was 85 ms with sequential fade. Horn, Cello and Tuba had higher p95s in at least one direction with sequential fade. Keep the existing production renderer. The next candidate is an equivalent tint implementation that preserves the authored appearance and CSS masks. Its visual equivalence and performance would require a separate comparison. These traces establish callback and CPU submission effects. They do not measure paint, rasterization, compositor surface reuse, or GPU completion.

The geometry pass recorded 144 instrument legs across all six conditions, including early and late reversals. In normal Contrabass entry/exit, the sampled multiple-layer span was 690/701 ms at baseline, 154/65 ms with reduced overlap, and zero with sequential fade. The 864 sequential scene samples across the six routes and interruption cases captured at most one presentable artwork box per sample. All reversal checks settled to the direct parent.

A separate continuous Safari window recording covered normal entry and exit, early and late reversals, and the tint/mask matrix. The sequential Contrabass segment (approximately 14–19.5 seconds) showed the expected dip in illustration visibility while the camera continued to move. The early reversal retained the Strings artwork, and the late reversal returned to Strings without visible stale tiles, seams, or unintended clipping in the reviewed frames. The native Trombone screenshots show that bypassing tint changes the warm metal color, and bypassing the mask reveals more of the slide near the viewport edge. This rules out treating either bypass as a visually equivalent production change.

Local artifacts under `reports/assets/illustrations/safari-illustration-follow-up/` include the raw monitor traces, environment logs, directional tables, Safari window video, and screenshots. Production tint settings, CSS masks, camera motion, illustration assets and HTML artwork architecture were preserved.
