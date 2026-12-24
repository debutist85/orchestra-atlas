# Tint-only illustration rendering

The map and composition preview use HTML images with optional SVG color-matrix tint. Removing brightness and contrast leaves one SVG filter reference when tint is enabled and no inline filter when tint is disabled. The editor shares its treatment field list with the composition validator. Imported JSON and saved local drafts silently discard the two retired fields, and exports serialize the validated draft. Existing tint source, color, strength and opacity remain editable.

The production data previously adjusted Horn (brightness 1.35, contrast 1.78), Viola (contrast 1.3), and Clarinet (brightness 1.63). These three show the intended tonal change. Contrabass and Trombone already used tint alone, so both serve as controls for background variability alongside Cello and Trumpet. Asset files, masks, display geometry, crossfades, and responsive variant selection were held constant.

## Matched Chromium recordings

The development performance recorder captured three warmed entries and three exits per instrument on the same machine at 1512×807 CSS px, DPR 2, and a 60 Hz frame budget. Both runs used the same route sequence, with the monitor hidden during timing and full-frame geometry sampling disabled. Frame interval statistics pool callbacks by route and direction. Cadence is the median of the three per-transition rates. WebGL batch cadence measures CPU submissions, and browser callbacks measure rAF intervals. Display timing and Safari compositor costs require separate measurement.

| Version | Group | Direction | p50 / p95 / p99 / max (ms) | > budget / > 2× budget | Browser / pose / scene / WebGL / illustration writes per s | Median duration (ms) |
|---|---|---|---:|---:|---:|---:|
| Before | Horn | In | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.7 / 60.3 / 60.3 / 113.3 | 812 |
| Before | Horn | Out | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.0 / 56.4 / 60.0 / 60.0 / 112.7 | 816 |
| Before | Contrabass | In | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.9 / 60.9 / 114.4 | 804 |
| Before | Contrabass | Out | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.5 | 810 |
| Before | Trombone | In | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.0 / 60.7 / 60.7 / 114.0 | 807 |
| Before | Trombone | Out | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 61.1 / 57.3 / 61.1 / 61.1 / 114.7 | 802 |
| Before | Trumpet | In | 16.7 / 16.7 / 16.8 / 33.3 | 1 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 113.2 | 813 |
| Before | Trumpet | Out | 16.7 / 16.8 / 16.8 / 33.3 | 1 / 0 | 60.1 / 56.4 / 60.1 / 60.1 / 112.8 | 813 |
| Before | Cello | In | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.4 / 56.7 / 60.4 / 60.4 / 113.3 | 812 |
| Before | Cello | Out | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.2 / 56.5 / 60.2 / 60.2 / 113.1 | 814 |
| After | Horn | In | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.4 / 56.7 / 60.4 / 60.4 / 113.4 | 811 |
| After | Horn | Out | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.1 / 56.4 / 60.1 / 60.1 / 112.8 | 815 |
| After | Contrabass | In | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.7 | 809 |
| After | Contrabass | Out | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.2 / 56.5 / 60.2 / 60.2 / 113.1 | 814 |
| After | Trombone | In | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.8 / 57.1 / 60.8 / 60.8 / 114.2 | 805 |
| After | Trombone | Out | 16.7 / 16.8 / 16.8 / 33.4 | 1 / 0 | 60.5 / 57.3 / 60.5 / 60.5 / 114.7 | 802 |
| After | Trumpet | In | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.7 / 56.9 / 60.7 / 60.7 / 113.9 | 808 |
| After | Trumpet | Out | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 113.1 | 813 |
| After | Cello | In | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.8 / 60.6 / 60.6 / 113.7 | 809 |
| After | Cello | Out | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.6 | 810 |

Grouped p95 was 16.7–16.8 ms in both versions. Horn had zero over-budget intervals in both directions in both runs. Chromium computed the same masks, opacity and settled bounds for all five tested instruments. The recorded pacing gives no measurable Chromium benefit at this viewport. The user’s manual Safari observation reports smoother navigation after the change, with Contrabass stutter remaining.

## Manual Safari comparison

Safari WebDriver timed out during session creation. The automated comparison covers Chromium.

1. Serve the pre-change and tint-only versions from separate local workspaces with the development monitor enabled. Use the same Safari window size, display and refresh mode, DPR, zoom, and power settings. Run one version at a time with the test tab frontmost and Web Inspector closed.
2. Visit Horn, Contrabass, Trombone, Trumpet and Cello once in each version. Allow each illustration to settle and return to its direct parent. Confirm warmed readiness and examine any variant upgrades in the exported trace.
3. Press **M**, restore defaults, and start recording. Leave full-frame geometry capture off and hide the panel with **M** during timing. Repeat each parent → instrument → parent round trip five times, allowing each leg to settle. Use the same order in both versions and export each JSON with the version and viewport in its filename. Repeat in reverse version order to check for thermal or background effects.
4. Compare entry and exit separately using interval median, p95, p99, max, the over-budget counts and scene/WebGL submission cadence. Inspect long intervals alongside asset events and use Horn as the direct test of the removed filters. Keep Contrabass and Trombone as controls. If measuring compositor behavior in Web Inspector, capture a separate run and compare paint, raster and compositing activity.
