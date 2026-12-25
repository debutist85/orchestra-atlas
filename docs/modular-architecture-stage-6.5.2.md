# Stage 6.5.2 · Symmetrical Inspector model framing

The original overview frame excluded the measured transport below the model and reserved only the device safe inset above it. At a 900 px viewport with a 52.80 px transport and zero top safe inset, that moved the model fitting center from Y = 450 to Y = 423.60. The prior vertical correction mirrored this reservation. The remaining asymmetry was horizontal. The Cello reproduction with 72 px of left safe space and 16 px on the right placed the fitted model 28 px right of center, even though its vertical center was already correct.

The full-viewport model frame now uses the larger of the two device safe insets on both sides, and the largest of the top device safe inset, bottom device safe inset, and measured transport height on both vertical edges. The measured height already includes transport padding, so the bottom safe inset is not added again. Each inset pair is capped to leave one CSS pixel in constrained hosts. The caption continues to resolve against its separate frame above playback.

The fit still uses visible mesh vertices in the authored orientation, searches for the largest allowed perspective projection, and verifies all sampled geometry with the full vertex set before publishing the fit. The camera view offset centers the projected bounds. No model geometry, orbit pivot, authored orientation, relative scale, caption placement, or Inspector storage changed. The camera is configured before the model renderer reports its first frame. The model’s live edit outline uses exact overview bounds at the opening pose and existing mesh-box projection when the camera moves. A mesh-box outline during orbit can extend beyond the actual instrument silhouette. The screenshots supplied with the brief were not captured in the isolated test profile, and any clipping in that specific local pose was not independently reproduced.

## Captures and measurements

Paired before and after captures use the same local-only 72 px and 16 px side inset fixture. The baseline already had the prior vertical fix. It does not recreate the older vertically asymmetric screenshot.

| View | Before projected center | After projected center | Captures |
| --- | --- | --- | --- |
| Cello, 1440 × 900 | 748, 450 px | 720, 450 px | [Before](assets/stage-6.5.2/cello-1440x900-before.webp) · [After](assets/stage-6.5.2/cello-1440x900-after.webp) |
| Cello, 390 × 844 | 223, 422 px | 195, 422 px | [Before](assets/stage-6.5.2/cello-390x844-before.webp) · [After](assets/stage-6.5.2/cello-390x844-after.webp) |

Cello remained height-limited at authored scale 1. Its landscape projected height was 746.74 px before and after, leaving 76.63 px of space at the top after fitting. Portrait projected height was 694.10 px before and after. The horizontal budget narrows by 56 px in this fixture, so a width-limited model can become smaller. Authored scales were preserved. Additional captures show [Contrabass](assets/stage-6.5.2/contrabass-1440x900-after.webp), [Trombone](assets/stage-6.5.2/trombone-1440x900-after.webp), and [Flute](assets/stage-6.5.2/flute-390x844-after.webp).

[Before measurements](assets/stage-6.5.2/before.json) · [After measurements](assets/stage-6.5.2/after.json)

## Implementation and checks

- The Inspector frame helper owns the symmetric fitting rectangle, and the existing overview fitter consumes it. The model renderer uses the measured playback reservation and includes effective safe insets in its resize key.
- The editor shows the viewport center, top and side reservations, framing margins, and exact opening model bounds and center. Its settled diagnostics show scale, limiting axis and centering error. The live outline uses the existing render callback. No new render loop or per-frame layout measurement was added.
- The production build and Inspector composition tests passed. Chromium measured 44 combinations across 12 instruments, all 13 requested Cello viewport sizes, and a stepped resize sweep. Every sampled final projected center matched the viewport center within 0.01 px. The canvas stayed at full size and the fitted footprint matched the authors’ relative scale within the existing fitting tolerance.
- These checks used desktop Chromium with portrait emulation at DPR 2 for narrow widths. Physical iOS, active playback, the user’s local Cello draft, and comparative GPU frame-time profiling were not tested.
