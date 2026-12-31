# Stage 10B.1 · Musical illumination refinement

See the [extended dynamic range calibration](musical-illumination-extended.md) for the current appearance parameters and palette comparisons.

## Legacy reference and diagnosis

The previous hover kept the instrument palette and opacity, raised the linear HDR disc luminance, and multiplied the same colored source in the bloom extraction pass. It did not increase the blur radius or scale the geometry. At orchestra depth, full hover raised the core from 0.60 to 1.80 and the bloom source to 3.24. At instrument depth, the selected Cello core reached approximately 2.76 before tone mapping. ACES rolled those bright values toward a lighter tint. The white activity corona was a separate effect.

The initial Stage 10B.1 mapping moved only the bloom source. In the fixed Cello comparison, the core had the same displayed RGB at rest and maximum activity. The source operates in linear HDR, with display tone mapping after bloom compositing. Existing navigation attenuation is applied before the bloom source, so subdued groups stay subdued.

## Input measurement

I sampled the local Beethoven 7 II revised visual runtime profile at 60 Hz using the Map's existing gates, 20 ms lead, onset accents, and attack and release envelope. Percentiles use frames with a positive gated target. Values are rounded to three decimals.

| Track | Gated input P10 / P95 / max | Renderer signal P10 / P95 / max |
| --- | --- | --- |
| Violin | .173 / .827 / .961 | .273 / .875 / 1.000 |
| Cello | .201 / .836 / .956 | .298 / .880 / 1.000 |
| Flute | .282 / .819 / .988 | .410 / .909 / 1.000 |
| Horn | .371 / .863 / .957 | .470 / .902 / .963 |
| Timpani | .089 / .911 / .947 | .176 / .974 / 1.000 |

Cello reached full visual intensity around 235.28 s and had 731 sampled frames above .9. Gates and smoothing shaped the timing and rests, while the combined signal retained near-full or full peaks. The muted core response was a rendering choice. Profile data and timing stay as authored. Recording audio was unavailable locally, so the visual profile analysis and synthetic captures were the available checks.

## Final appearance and calibration

| Parameter | Value |
| --- | ---: |
| Resting bloom | .096 |
| Maximum musical bloom contribution | .25 |
| Bloom response exponent | .84 |
| Maximum core luminosity contribution | 1.75× above the base |
| Core response exponent | .86 |
| Focused core lift scale | .67 |
| Neutral core tint | .045 per unit of lift, capped at .10 |
| Bloom radius / threshold | .20 / .80 |

The core and surrounding bloom use separate curves over the same signal. The core retains the pre-existing navigation brightness and gains a small neutral component as it becomes more luminous. The HDR bloom source uses the instrument color and its own response. The hover outline remains a separate attribute, so its pixels stay out of both illumination signals. Node diameter, seating, hit geometry, and camera framing use the same transforms.

The dev Orb study at `/dev/liquid-orb` provides independent core and bloom controls. Set either maximum to zero to inspect the other. **Maximum musical intensity** sets the manual input to 100%. **Legacy overview hover** shows the earlier 1.80 core and 3.24 bloom source at the same size and framing.

The response adds two curve evaluations per sampled instrument and one float per rendered instance for the core tint. The same meshes, timers, geometry, bloom passes, and targets are reused. The GPU fixture reported 16 draws at rest and 19 in the foreground case, including music plus hover.

## Matched captures

Chromium captured the same camera and Cello group at rest, .15, .50, and 1.00 input, plus 1.00 with mouse hover. The historical screenshots use the previous hover with the recording activity idle. At orchestra depth, legacy hover illuminates the whole Strings target. The activity comparison drives Cello alone and compares the same disc. Assets live under the ignored `reports/` directory.

| View | State | Prior bloom | Refined illumination |
| --- | --- | --- | --- |
| Orchestra | Rest | [Before](../reports/map-illumination/stage-10b.1-refinement/before/orchestra-rest.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/orchestra-rest.png) |
| Orchestra | Low | [Before](../reports/map-illumination/stage-10b.1-refinement/before/orchestra-low.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/orchestra-low.png) |
| Orchestra | Medium | [Before](../reports/map-illumination/stage-10b.1-refinement/before/orchestra-medium.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/orchestra-medium.png) |
| Orchestra | Maximum | [Before](../reports/map-illumination/stage-10b.1-refinement/before/orchestra-maximum.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/orchestra-maximum.png) |
| Orchestra | Maximum with hover | [Before](../reports/map-illumination/stage-10b.1-refinement/before/orchestra-maximum-hover.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/orchestra-maximum-hover.png) |
| Strings | Rest | [Before](../reports/map-illumination/stage-10b.1-refinement/before/strings-rest.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/strings-rest.png) |
| Strings | Low | [Before](../reports/map-illumination/stage-10b.1-refinement/before/strings-low.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/strings-low.png) |
| Strings | Medium | [Before](../reports/map-illumination/stage-10b.1-refinement/before/strings-medium.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/strings-medium.png) |
| Strings | Maximum | [Before](../reports/map-illumination/stage-10b.1-refinement/before/strings-maximum.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/strings-maximum.png) |
| Strings | Maximum with hover | [Before](../reports/map-illumination/stage-10b.1-refinement/before/strings-maximum-hover.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/strings-maximum-hover.png) |
| Cello | Rest | [Before](../reports/map-illumination/stage-10b.1-refinement/before/cello-rest.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/cello-rest.png) |
| Cello | Low | [Before](../reports/map-illumination/stage-10b.1-refinement/before/cello-low.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/cello-low.png) |
| Cello | Medium | [Before](../reports/map-illumination/stage-10b.1-refinement/before/cello-medium.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/cello-medium.png) |
| Cello | Maximum | [Before](../reports/map-illumination/stage-10b.1-refinement/before/cello-maximum.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/cello-maximum.png) |
| Cello | Maximum with hover | [Before](../reports/map-illumination/stage-10b.1-refinement/before/cello-maximum-hover.png) | [After](../reports/map-illumination/stage-10b.1-refinement/after/cello-maximum-hover.png) |

Legacy hover references · [Orchestra](../reports/map-illumination/stage-10b.1-refinement/legacy/orchestra-legacy-hover.png) · [Strings](../reports/map-illumination/stage-10b.1-refinement/legacy/strings-legacy-hover.png) · [Cello](../reports/map-illumination/stage-10b.1-refinement/legacy/cello-legacy-hover.png).

At the same Cello disc center, the prior shader produced RGB `255, 51, 150` at both rest and maximum. The refined shader measured `255, 51, 150` at rest, `255, 94, 173` at low, `255, 134, 195` at medium, and `255, 165, 210` at maximum. Legacy hover measured `255, 130, 204` in that view. Hover over the refined maximum left the center pixel unchanged. These are display-referred screenshot samples.

The build, Map material and activity tests, Chromium GPU and browser regressions, module boundaries, and production isolation checks passed. Chromium also verified the maximum-intensity and legacy-hover presets, hover during activity and pause, and outline cleanup on pointer exit and touch. The full suite still stops at the existing missing `beethoven-7th-2nd_legacy.json` activity fixture.
