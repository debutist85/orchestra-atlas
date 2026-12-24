# Safari navigation illustration investigation

These measurements describe the earlier renderer. See the [tint-only follow-up](navigation-illustration-tint.md) for the isolated brightness and contrast removal.

The asset audit found no shared source-image outlier across Horn, Contrabass and Trombone. The landscape geometry measurement found a stronger lead. All three cover larger individual projected rectangles than Trumpet or Cello, and those rectangles remain large at the start of zoom-out while the parent returns. Trombone is the clearest case. Contrabass also stands out in portrait. Horn and Trombone have much smaller bounds in portrait, so the viewport and orientation of the Safari symptom matter.

- [Asset measurements](navigation-illustration-assets.md) cover 42 actual WebPs, with decoded alpha, padding and dimensional reductions.
- [Authored compositions and measured geometry](navigation-illustration-geometry.md) cover every production artwork composition in landscape and portrait, including entry and exit.

## Evidence

| Illustration | Original RGBA estimate | Landscape max layer full / viewport | Landscape max two-layer sum full / viewport | Portrait max layer full |
|---|---:|---:|---:|---:|
| Horn | 4.55 MiB | 6.14 / 4.07 MP | 7.42 / 5.21 MP | 1.40 MP |
| Contrabass | 6.00 MiB | 5.63 / 2.90 MP | 6.64 / 3.70 MP | 4.10 MP |
| Trombone | 6.00 MiB | 10.86 / 4.71 MP | 14.09 / 6.95 MP | 1.20 MP |
| Trumpet | 3.97 MiB | 2.80 / 2.80 MP | 6.72 / 4.99 MP | 1.11 MP |
| Cello | 3.02 MiB | 2.92 / 2.02 MP | 3.92 / 3.01 MP | 2.18 MP |
| Tuba | 6.00 MiB | 6.39 / 3.36 MP | 14.21 / 4.62 MP | 1.95 MP |

Measurements are from Chromium on the same machine at 1512×807 and 393×852 CSS pixels, DPR 2, using production map code in Vite development mode. Geometry capture ran at every scene render during the transitions. The measurements represent transformed DOM rectangles, including transparent areas and the empty corners added by rotation. Viewport intersections clip those rectangles. Actual allocation, layer tiling, raster scale, visible alpha coverage and GPU memory were unavailable. Because the measurement forces a style/layout read, use the separate timing recordings for frame pacing.

Trombone is 91.93% fully transparent, yet the diagonal motif spans a 1000×1208 nontransparent box. Its 134,186-byte original still decodes to about 6 MiB in RGBA. Its deployed small file saves compressed bytes only and is unused by the runtime. Horn and Contrabass have working roughly 50%-per-axis variants and upgraded at the settled frame in the geometry run, as did Cello. Trombone showed the original throughout. A variant upgrade therefore cannot account for all three cases. Compare asset preparation against timing spikes using the event stream.

Trombone and Horn use a rotated linear CSS artwork mask in landscape. Contrabass uses a radial mask in landscape and a linear mask in portrait. All three apply SVG tint to the illustration, as do the controls. Horn additionally applies brightness and contrast. The production map multiplies group-visibility opacity with artwork opacity, flattens the camera and authored transforms onto the masked image, and can composite two illustrations above the WebGL scene during a fade. The two artwork layers each write their transform when the camera moves. One layer is removed at transition end. Production group suppression fades nonselected WebGL nodes by membership. The authored node-suppression ellipses belong to the separate preview renderer, so the production monitor’s **Illustration masks** control isolates the CSS artwork masks.

The landscape peak on exit occurred about 51 ms after starting Horn → Brass, 54 ms after Contrabass → Strings and 66 ms after Trombone → Brass. In each case the departing artwork was still nearly at its authored opacity and the parent had just become visible. Tuba → Brass peaked in the same early window, with Brass accounting for 7.82 MP of its 14.21 MP sum. These sums count an illustration at any nonzero opacity. They describe the geometric workload to investigate rather than the visual contribution of each layer.

The leading hypothesis is Safari’s cost of rasterizing or compositing large, moving, filtered and masked surfaces during overlap. The overlap sum alone is insufficient. Tuba had a slightly larger landscape peak sum than Trombone and less of that sum intersected the viewport. Include Tuba as a high-bounds control. Safari WebDriver timed out creating a session, so actual Safari compositor allocations, a causal attribution to asset or composition, and Safari frame-time deltas remain unverified.

## Timing control

The separate warmed Chromium baseline contained two entries and two exits each for Horn, Contrabass, Trombone, Trumpet, Cello and Violin. Across those 24 transitions, callback p95 was 16.7–16.8 ms, scene and WebGL batch cadence ranged from 59.7 to 61.3 per second, camera pose changes from 56.4 to 57.5 and illustration transform writes from 112.7 to 115.1. Transition median durations for each group and direction were 804–812 ms. Chromium maintained regular callback pacing. The selected small assets for Horn and Contrabass and the Trombone original were decoded at entry. The cache did not retain the Horn and Contrabass originals for every standard run. The separate pinned runs hold the decoded probe constant.

The reciprocal and resolution matrix completed 36 decoded-probe entries and 36 matching exits in Chromium. Each recipient retained identical settled CSS bounds across every donor and resolution to 0.01 CSS px. No recipient variant upgraded during a probe entry. Directional p95 remained 16.7–16.8 ms throughout. A few isolated 33 ms intervals occurred with full-size Horn, half-size Horn and Contrabass on Cello, with no repeatable resolution trend. Chromium therefore validates the isolation setup and supplies no causal result for the Safari symptom.

The one-switch Chromium controls left p95 within 16.7–16.8 ms for the five matched groups in both directions. The masks-off trace did contain one 216.7 ms Horn entry interval and one 116.7 ms interval on the preceding move to Brass. Neither overlapped tracked asset events. This isolated interruption lowered Horn’s measured submission cadence in that condition and did not recur across the other Horn runs. Crossfade isolation brought illustration transform writes down to about 58/s from about 114/s. Camera-transform isolation brought them to about 1.2/s, from the one initial write per layer. Camera pose change and scene submission cadence generally stayed near the baseline. The no-box condition continued transform writes by design and removed artwork from the render tree. See the [complete timing matrix](navigation-illustration-timing.md) for per-direction distributions and submission cadence.

## Safari procedure

1. Run `node scripts/audit-navigation-artwork.mjs` to download comparison sources and generate the nine experimental WebPs in the printed temporary directory. The script keeps production files and R2 untouched. Run the Vite development server and use actual Safari with one tab frontmost, consistent power and refresh settings, window size and DPR. Record the viewport and Safari version. Start with the problem viewport, then run a separate portrait pass if useful.
2. Warm Horn, Trombone, Contrabass, Trumpet, Cello and Tuba by visiting each and waiting for the illustration to settle. Return to the direct parent. In the **M** monitor select **Restore defaults**, start a recording and hide the panel with **M** for timed navigation. For each condition run at least five parent → instrument → parent cycles, waiting after each settle. Capture baseline, crossfades off only, illustration camera updates off only, illustration masks off only, and illustration presentation **No rendered box**. Restore defaults between captures. **Hidden, geometry retained** can be tested separately if the two presentation modes differ. Keep caption, bloom, idle animation and background preparation enabled.
3. For reciprocal substitutions, expand **Illustration experiments** while at the parent. Enter the instrument route and select a WebP from the temporary `assets` directory. **Decode and arm** waits for image decode. Once armed, run the same cycles in both directions. Pair Horn and Trombone with Trumpet and Contrabass with Cello, testing both directions of substitution. For example, arm `trumpet.webp` for `/brass/horn`, then `horn.webp` for `/brass/trumpet`. The recipient box, transform, tint, opacity and CSS mask are preserved. The donor is fitted inside the recipient box without stretching, so donor aspect ratio and coverage can affect results. Use **Clear replacement** before returning to baseline. Clear or replace while at the parent. The choice applies to the next visit.
4. For resolution isolation, keep the same recipient and first arm its full-size original as a pinned baseline. Repeat with its `-75.webp`, `-50.webp` and `-25.webp` from the temporary `variants` directory. They are lossless WebPs with alpha and proportional dimensions rounded to whole pixels. The probe bypasses the selected layer’s responsive upgrades. To pin the parent layer during these comparisons too, turn off **Mounted illustration variant upgrades** for every pinned resolution, including the original. Run the same warmed round trips with identical display geometry.
5. Export JSON after each run. Compare entry and exit separately using interval median/p95/p99/max, over-budget counts, camera pose and scene/WebGL submission cadence, and artwork transform writes. Perform a separate geometry capture by checking **Capture geometry at every scene render**. Use its transform matrices, CSS boxes and combined/intersected bounds to locate peak overlap. If available, record the same navigation in Web Inspector’s Timelines with rendering frames and layout/rendering instrumented. Compare paint and composite stages with the default, one-switch and probe runs. Keep Inspector overhead out of the main timing captures.

A repeatable benefit from smaller pinned sources at the same projected size would support evaluating a transition-only resolution policy while restoring full source detail at rest. A benefit that follows recipient geometry even with a smooth donor would instead support testing whether offscreen masked/filter work can be bounded without changing pixels. Change production only after the controlled Safari result establishes which cost dominates.


## Contrabass crop feasibility

I projected each sampled viewport back into the original 847×1857 image and clipped the resulting polygon to the source rectangle. The union’s bounding rectangle estimates the smallest rectangular source crop that could cover all sampled frames before CSS masking. Both directions were included.

| Viewport at DPR 2 | Source rows intersecting the viewport across all sampled poses | Source rows at the settled instrument |
|---|---:|---:|
| 1512×807 landscape | 445–1856 | 488–1648 |
| 393×852 portrait | 0–1856 | 238–1593 |

Both transition unions span the full source width. A crop of about 445 rows from the top would remove approximately 24% of the decoded pixel area at the measured landscape size. That crop would clip potentially visible artwork in portrait. Other viewport dimensions, resize during navigation, and navigation from outside the Strings family can change the bounds.

Contrabass’s nontransparent rectangle is 667×1793. Trimming its fully transparent margins would remove about 24% of the original decoded pixels regardless of viewport. A controlled Safari test would need to retain the original coordinate space for the image offset, transform pivot and mask. Decoded area is only one part of the cost. Safari could still allocate a surface sized to the original mask, so a plain CSS clip or the M monitor’s aspect-fit swap cannot establish that cropping reduces raster work. Test a crop that preserves the original composition before changing the production asset.
