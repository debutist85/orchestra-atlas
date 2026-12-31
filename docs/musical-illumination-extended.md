# Stage 10B.1 · Extended dynamic range

This pass calibrates the existing HDR core and colored bloom response. I compared the prior settings, the upper ends of the proposed range, and the final values at inputs of 0, .15, .50, .75, and 1.00. Every instrument group received the same test level. The Orchestra view covers the full palette. Strings, Cello, and Timpani show the effect at closer camera distances.

| Parameter | Prior | Upper-bound trial | Final |
| --- | ---: | ---: | ---: |
| Resting bloom | .096 | .060 | .075 |
| Maximum musical bloom contribution | .25 | .50 | .43 |
| Maximum core luminosity contribution | 1.75 | 3.00 | 2.70 |
| Bloom response exponent | .84 | 1.20 | 1.15 |
| Core response exponent | .86 | 1.20 | 1.15 |

I chose the lower bloom contribution after comparing adjacent lights at maximum. Compared with the trial, the final core retains a little more color and the surrounding light is more localized. At rest the disc still uses its original fill, and the halo falls close to the existing bloom threshold. The steeper curves concentrate the extra lift toward strong and maximum activity. The focused lift scale stays .67, the neutral tint stays .045 per unit of lift with a .10 cap, and the bloom radius and threshold stay .20 and .80.

The final maximum takes the overview core to 2.22 in linear HDR, compared with 1.65 in the baseline and 1.80 in the legacy overview hover. ACES yields bright tinted cores. The bloom source remains in the instrument color. In the full-palette stress case, the cyan core was RGB `218, 243, 243`, the yellow core `245, 240, 202`, and the magenta core `255, 175, 209`. A sampled gap between adjacent blue and cyan lights stayed much darker at `46, 93, 121`. Halos overlap at maximum and individual cores remain distinguishable.

The dev Orb study at `/dev/liquid-orb` provides the existing manual intensity control, independent maxima and curves, and the legacy hover reference. Activity profiles, the activity clock, navigation, geometry, hover outlines, and audio use their existing implementation. The runtime refinement changes five numeric defaults and adds no rendering resources.

## Matched screenshots

Chromium captured identical camera framing and activity inputs. The historical hover reference illuminates the hover target. The test captures use synthetic activity across the visible palette. The 60 comparison images and the earlier legacy captures are local artifacts under the ignored `reports/` directory.

| View | Input | Baseline | Calibrated |
| --- | ---: | --- | --- |
| Orchestra | 0.00 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/orchestra-rest.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/orchestra-rest.png) |
| Orchestra | 0.50 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/orchestra-medium.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/orchestra-medium.png) |
| Orchestra | 1.00 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/orchestra-maximum.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/orchestra-maximum.png) |
| Strings | 0.00 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/strings-rest.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/strings-rest.png) |
| Strings | 0.50 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/strings-medium.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/strings-medium.png) |
| Strings | 1.00 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/strings-maximum.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/strings-maximum.png) |
| Cello | 0.00 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/cello-rest.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/cello-rest.png) |
| Cello | 0.50 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/cello-medium.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/cello-medium.png) |
| Cello | 1.00 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/cello-maximum.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/cello-maximum.png) |
| Timpani | 0.00 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/timpani-rest.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/timpani-rest.png) |
| Timpani | 0.50 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/timpani-medium.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/timpani-medium.png) |
| Timpani | 1.00 | [Baseline](../reports/map-illumination/stage-10b.1-extended/baseline/timpani-maximum.png) | [Calibrated](../reports/map-illumination/stage-10b.1-extended/calibrated/timpani-maximum.png) |

For the complete five-level matrix, each capture directory also contains `-low` and `-strong` frames at .15 and .75. [Upper-bound Strings trial](../reports/map-illumination/stage-10b.1-extended/upper-bound/strings-maximum.png) · [Legacy Orchestra hover](../reports/map-illumination/stage-10b.1-refinement/legacy/orchestra-legacy-hover.png) · [Legacy Strings hover](../reports/map-illumination/stage-10b.1-refinement/legacy/strings-legacy-hover.png) · [Legacy Cello hover](../reports/map-illumination/stage-10b.1-refinement/legacy/cello-legacy-hover.png).

The Cello center measured the same RGB at rest, `255, 51, 150`, before and after. At .15 it differed by one green-channel step. At .50 it rose from `255, 134, 195` to `255, 151, 203`. At maximum it went from `255, 165, 210` to `255, 195, 223`. The peak retains its pink tint and the lower-level response stays closer to the prior calibration.

## Verification

The build, focused Map tests, production isolation, and Chromium GPU, hover, and Orb study checks passed. GPU draw counts stayed at 16 for the overview case and 19 for the foreground case, including hover. No recording chunks were present locally. Validation used synthetic activity and the legacy visual reference.
