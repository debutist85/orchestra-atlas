# Navigation illustration compositions and projected bounds

The composition table resolves the production defaults and per-orientation settings. The position column lists the anchor, group-relative X/Y, then design-space X/Y. Width is the authored `clamp()` expression supplied to the design-space resolver. Scale includes the base figure multiplier. Rotation and pivot describe the production CSS transform. The DOM renderer takes offsets and rotation from the production composition. The production mask is a linear gradient over the image box when authored as custom, or the original image gradient. In the linear case the stops are fractions of the gradient line. Ellipse dimensions and centers are percentages of the artwork box. Original radial stops are listed as percentages of the radial gradient line. Orchestra and Other have no artwork layer. Celesta is the asset used on the Piano route.

| Group | Profile | Base width | Anchor · group X/Y · design X/Y | Scale / rotation / pivot X/Y | Artwork mask geometry | Treatment |
|---|---|---|---|---|---|---|
| Strings | L | `clamp(160px, 26vw, 800px)` | center · -0.03/0.05 · 0/0 | 0.39 / 0° / 0.5/0.5  | ellipse 54% 66% at 46% 38%, stops 0%, 34%, 52%, 70% | 0.3 opacity |
| Strings | P | `clamp(180px, 42vw, 640px)` | center · 0/0 · 0/0 | 1 / 0° / 0.5/0.5  | ellipse 58% 66% at 48% 42%, stops 0%, 30%, 48%, 66% | 0.3 opacity |
| Violin | L | `clamp(230px, 18vw, 450px)` | center · -0.6/-0.13 · 0/0 | 0.76 / -15° / 0.5/0.5  | Linear 99°, stops 0.28–0.74, softness 0.72 | 0.8 opacity, tint 0.3 |
| Violin | P | `clamp(200px, 68vw, 520px)` | center · 0.36/0.19 · 0/0 | 1.16 / 5° / 0.5/0.5  | Linear 127°, stops 0.37–0.72, softness 0.5 | 0.8 opacity, tint 0.3 |
| Viola | L | `clamp(400px, 22vw, 520px)` | center · 0.28/-0.25 · 0/0 | 0.58 / 10° / 0.5/0.5  | Linear 66°, stops 0.2–0.7, softness 0.58 | 0.66 opacity, tint 0.5, brightness 1, contrast 1.3 |
| Viola | P | `clamp(200px, 40vh, 920px)` | center · -0.29/-0.24 · 0/0 | 1.51 / -95° / 0.5/0.5  | Linear -90°, stops 0.25–0.84, softness 0.5, inverted | 0.66 opacity, tint 0.5, brightness 1, contrast 1.3 |
| Cello | L | `clamp(550px, 34vw, 1200px)` | center · -0.51/-0.53 · 0/0 | 0.89 / -13° / 0.5/0.5  | ellipse 60% 90% at 28% 40%, stops 0%, 32%, 52%, 70% | 0.67 opacity, tint 0.33 |
| Cello | P | `clamp(180px, 112vw, 1100px)` | center · -0.56/-0.96 · 0/0 | 1.9 / -10° / 0.5/0.5  | Linear -25°, stops 0.36–0.66, softness 0.69 | 0.67 opacity, tint 0.33 |
| **Contrabass** | L | `clamp(1200px, 50vw, 1400px)` | center · 0.36/-0.63 · 0/0 | 0.74 / 9° / 0.5/0.5  | ellipse 48% 70% at 75% 62%, stops 0%, 34%, 52%, 70% | 0.85 opacity, tint 0.5 |
| **Contrabass** | P | `clamp(200px, 90vh, 900px)` | center · -0.19/-0.74 · 0/0 | 1.5 / 10° / 0.5/0.5  | Linear -45°, stops 0–0.77, softness 0.5 | 0.85 opacity, tint 0.5 |
| Woodwinds | L | `clamp(160px, 26vw, 800px)` | center · -0.04/0.04 · 0/0 | 0.93 / 0° / 0.5/0.5  | ellipse 54% 66% at 46% 38%, stops 0%, 34%, 52%, 70% | 0.3 opacity |
| Woodwinds | P | `clamp(180px, 42vw, 640px)` | center · -0.04/0.04 · 0/0 | 2 / 0° / 0.5/0.5  | ellipse 58% 66% at 48% 42%, stops 0%, 30%, 48%, 66% | 0.3 opacity |
| Flute | L | `clamp(200px, 16vw, 250px)` | center · -0.12/-0.07 · 0/0 | 1.28 / -18° / 0.5/0.5  | Linear -113°, stops 0.59–0.9, softness 0.5 | 0.65 opacity, tint 0.33 |
| Flute | P | `clamp(200px, 40vw, 520px)` | center · 0/0 · 0/0 | 2.38 / -43° / 0.5/0.5  | Linear 14°, stops 0.55–1, softness 0.5 | 0.65 opacity, tint 0.33 |
| Oboe | L | `clamp(200px, 20vw, 350px)` | center · 0.5/-0.14 · 0/0 | 1.2 / 11° / 0.5/0.5  | Linear 89°, stops 0.17–0.61, softness 0.5, inverted | 0.66 opacity, tint 0.33 |
| Oboe | P | `clamp(200px, 50vw, 520px)` | center · 0.49/0.22 · 0/0 | 2.65 / 13° / 0.5/0.5  | Linear -65°, stops 0.66–0.89, softness 0.5 | 0.66 opacity, tint 0.33 |
| Clarinet | L | `clamp(200px, 20vw, 350px)` | left · 0.18/0.53 · 0/0 | 1.4 / -13° / 0.5/0.5  | Linear -87°, stops 0.37–0.54, softness 0, inverted | 0.8 opacity, tint 0.66, brightness 1.63, contrast 1 |
| Clarinet | P | `clamp(200px, 70vw, 520px)` | center · -0.54/0 · 0/0 | 2.85 / -14° / 0.5/0.5  | Linear -46°, stops 0.4–0.9, softness 0.5 | 0.8 opacity, tint 0.66, brightness 1.63, contrast 1 |
| Bassoon | L | `clamp(240px, 40vw, 900px)` | center · 0.05/0.25 · 0/0 | 1.32 / 20° / 0.5/0.5  | Linear -180°, stops 0.25–0.73, softness 0.5 | 0.7 opacity, tint 0.5 |
| Bassoon | P | `clamp(300px, 110vw, 520px)` | center · -0.32/-0.13 · 0/0 | 2.61 / 15° / 0.5/0.5  | Linear 30°, stops 0.66–0.9, softness 0.5 | 0.7 opacity, tint 0.5 |
| Brass | L | `clamp(300px, 50vw, 700px)` | center · -0.05/0.01 · 0/0 | 0.45 / 0° / 0.5/0.5  | ellipse 94% 76% at 66% 38%, stops 0%, 34%, 52%, 70% | 0.3 opacity |
| Brass | P | `clamp(180px, 90vw, 640px)` | center · 0/0 · 0/0 | 1 / 0° / 0.5/0.5  | ellipse 58% 56% at 48% 42%, stops 0%, 30%, 48%, 66% | 0.3 opacity |
| **Horn** | L | `clamp(300px, 66vw, 1500px)` | top-left · 0.16/-0.3 · 0/0 | 1.26 / -25° / 0.5/0.5  | Linear -132°, stops 0.44–0.78, softness 0.11 | 0.66 opacity, tint 0.67, brightness 1.35, contrast 1.78 |
| **Horn** | P | `clamp(300px, 160vw, 820px)` | center · 0.07/-0.47 · 0/0 | 1.31 / -27° / 0.5/0.5  | ellipse 62% 68% at 42% 38%, stops 0%, 32%, 50%, 68% | 0.66 opacity, tint 0.67, brightness 1.35, contrast 1.78 |
| Trumpet | L | `clamp(240px, 70vw, 1300px)` | center · -0.32/0.07 · 0/0 | 1.16 / -19° / 0.5/0.5  | Linear -127°, stops 0.44–0.73, softness 0.28 | 0.66 opacity, tint 0.76 |
| Trumpet | P | `clamp(300px, 180vw, 920px)` | center · -1.15/0.79 · 0/0 | 2.56 / -24° / 0.5/0.5  | ellipse 58% 92% at 78% 35%, stops 0%, 32%, 50%, 68% | 0.66 opacity, tint 0.76 |
| **Trombone** | L | `clamp(240px, 80vw, 1500px)` | center · 0.45/0.48 · 0/0 | 1.35 / -26° / 0.5/0.5  | Linear 140°, stops 0.51–0.86, softness 0.39 | 0.66 opacity, tint 0.8 |
| **Trombone** | P | `clamp(300px, 200vw, 720px)` | center · -0.26/-0.13 · 0/0 | 2.12 / 0° / 0.5/0.5  | Linear -170°, stops 0.25–0.9, softness 0.5 | 0.66 opacity, tint 0.8 |
| Tuba | L | `clamp(240px, 44vw, 1100px)` | center · -1.39/-0.53 · 0/0 | 2.8 / -11° / 0.5/0.5  | Linear -107°, stops 0.37–0.9, softness 0.5 | 0.66 opacity, tint 0.67 |
| Tuba | P | `clamp(300px, 130vw, 1220px)` | center · -1.9/-1.01 · 0/0 | 6.1 / 12° / 0.5/0.5  | ellipse 58% 82% at 58% 65%, stops 0%, 32%, 50%, 68% | 0.66 opacity, tint 0.67 |
| Percussion | L | `clamp(250px, 26vw, 600px)` | center · 0/-0.01 · 0/0 | 0.93 / 0° / 0.5/0.5  | ellipse 64% 86% at 46% 38%, stops 0%, 34%, 52%, 70% | 0.3 opacity |
| Percussion | P | `clamp(180px, 42vw, 640px)` | center · 0/-0.1 · 0/0 | 2.4 / 0° / 0.5/0.5  | ellipse 78% 86% at 38% 32%, stops 0%, 30%, 48%, 66% | 0.3 opacity |
| Pitched Percussion | L | `clamp(240px, 76vw, 1600px)` | center · -1.39/1.13 · 0/0 | 3.16 / -8° / 0.54/0.5  | Linear -171°, stops 0.3–0.73, softness 0.47 | 0.6 opacity, tint 0.6 |
| Pitched Percussion | P | `clamp(300px, 180vw, 1200px)` | center · 1.13/-1.37 · 0/0 | 8 / 2° / 0.5/0.5  | Linear -180°, stops 0.25–0.9, softness 0.5 | 0.6 opacity, tint 0.6 |
| Unpitched Percussion | L | `clamp(240px, 56vw, 900px)` | center · -1.13/-0.24 · 0/0 | 2.91 / 4° / 0.5/0.5  | Linear 90°, stops 0.25–0.9, softness 0.5 | 0.6 opacity, tint 0.6 |
| Unpitched Percussion | P | `clamp(300px, 120vw, 520px)` | center · -0.48/-0.38 · 0/0 | 6.22 / 14° / 0.5/0.5  | ellipse 78% 72% at 38% 35%, stops 0%, 32%, 50%, 68% | 0.6 opacity, tint 0.6 |
| Timpani | L | `clamp(240px, 70vw, 1400px)` | center · -1.75/1.76 · 0/0 | 2.3 / 13° / 0.5/0.5  | Linear -94°, stops 0.32–0.94, softness 0.5 | 0.66 opacity |
| Timpani | P | `clamp(300px, 120vw, 720px)` | center · -1.43/0.9 · 0/0 | 5.66 / 7° / 0.5/0.5  | Linear 144°, stops 0.25–0.67, softness 0.5 | 0.66 opacity |
| Piano | L | `clamp(240px, 42vw, 1200px)` | center · 0.36/-0.37 · 0/0 | 3.36 / 0° / 0.5/0.5  | Linear 92°, stops 0.23–0.78, softness 0.5 | 0.66 opacity, tint 0.33 |
| Piano | P | `clamp(300px, 140vw, 720px)` | center · -0.94/-1.02 · 0/0 | 4.8 / 0° / 0.5/0.5  | Linear 98°, stops 0.25–0.9, softness 0.5 | 0.66 opacity, tint 0.33 |
| Harp | L | `clamp(240px, 42vw, 1200px)` | center · -0.96/0 · 0/0 | 3.04 / 0° / 0.5/0.5  | ellipse 78% 55% at 43% 35%, stops 0%, 32%, 50%, 68% | 0.66 opacity, tint 0.5 |
| Harp | P | `clamp(300px, 140vw, 720px)` | center · -1.53/3 · 0/0 | 6.27 / 6° / 0.5/0.5  | Linear -4°, stops 0.63–0.93, softness 0.5 | 0.66 opacity, tint 0.5 |

## 1512×807 CSS px at DPR 2

Entry comes from the direct parent and exit returns to it. Width and height are independent maxima over scene-render samples of the named illustration. Full and viewport figures are in millions of device pixels and use axis-aligned DOM bounds. The crossfade column sums the two layer rectangles at each sample before taking the maximum. Overlap is deliberately counted twice. Full and viewport maxima can occur at different moments. The variant column describes what was observed in the sampled window, with any tracked upgrade offset relative to transition end.

| Group | Direction | Max CSS width×height | Layer full / viewport (MP) | Layer sum full / viewport (MP) | Variant | Render samples |
|---|---|---:|---:|---:|---|---:|
| Strings | in | 258×345 | 0.36 / 0.36 | 0.36 / 0.36 | small | 50 |
| Strings | out | 258×345 | 0.36 / 0.36 | 0.36 / 0.36 | small | 50 |
| Violin | in | 382×657 | 1.01 / 1.01 | 1.91 / 1.91 | small→original @ +0.0 ms | 31 |
| Violin | out | 382×657 | 1.01 / 1.01 | 1.91 / 1.90 | original | 50 |
| Viola | in | 408×734 | 1.20 / 1.14 | 2.72 / 2.26 | small→original @ -0.1 ms | 25 |
| Viola | out | 408×734 | 1.20 / 1.14 | 2.72 / 2.26 | original | 50 |
| Cello | in | 624×1170 | 2.92 / 2.02 | 3.92 / 3.01 | small→original @ +0.0 ms | 50 |
| Cello | out | 624×1170 | 2.92 / 2.02 | 3.92 / 3.01 | original | 50 |
| **Contrabass** | in | 898×1566 | 5.63 / 2.90 | 6.64 / 3.70 | small→original @ -0.1 ms | 50 |
| **Contrabass** | out | 898×1566 | 5.63 / 2.90 | 6.64 / 3.70 | original | 50 |
| Woodwinds | in | 381×507 | 0.77 / 0.77 | 0.77 / 0.77 | small→original @ +0.0 ms | 50 |
| Woodwinds | out | 381×507 | 0.77 / 0.77 | 0.77 / 0.77 | original | 50 |
| Flute | in | 708×1594 | 4.52 / 2.29 | 7.44 / 4.68 | original | 50 |
| Flute | out | 708×1594 | 4.52 / 2.29 | 7.44 / 4.68 | original | 50 |
| Oboe | in | 602×1807 | 4.35 / 1.94 | 7.56 / 4.13 | original | 49 |
| Oboe | out | 602×1807 | 4.35 / 1.94 | 7.55 / 4.13 | original | 50 |
| Clarinet | in | 777×1917 | 5.96 / 2.51 | 8.88 / 4.80 | original | 50 |
| Clarinet | out | 777×1917 | 5.96 / 2.51 | 8.88 / 4.80 | original | 50 |
| Bassoon | in | 1588×2875 | 18.26 / 4.80 | 21.21 / 6.66 | original | 50 |
| Bassoon | out | 1588×2875 | 18.26 / 4.80 | 21.21 / 6.66 | original | 50 |
| Brass | in | 540×389 | 0.84 / 0.84 | 0.84 / 0.84 | small→original @ +0.0 ms | 50 |
| Brass | out | 540×389 | 0.84 / 0.84 | 0.84 / 0.84 | original | 50 |
| **Horn** | in | 1261×1216 | 6.14 / 4.07 | 7.42 / 5.21 | small→original @ -0.1 ms | 25 |
| **Horn** | out | 1261×1216 | 6.14 / 4.07 | 7.42 / 5.21 | original | 49 |
| Trumpet | in | 1075×652 | 2.80 / 2.80 | 6.72 / 4.99 | original | 50 |
| Trumpet | out | 1075×652 | 2.80 / 2.80 | 6.72 / 4.99 | original | 50 |
| **Trombone** | in | 1568×1731 | 10.86 / 4.71 | 14.09 / 6.95 | original | 50 |
| **Trombone** | out | 1568×1731 | 10.86 / 4.71 | 14.09 / 6.95 | original | 50 |
| Tuba | in | 1041×1533 | 6.39 / 3.36 | 14.21 / 4.62 | original | 50 |
| Tuba | out | 1041×1533 | 6.39 / 3.36 | 14.21 / 4.62 | original | 40 |
| Percussion | in | 497×662 | 1.32 / 1.30 | 1.32 / 1.30 | small→original @ +0.0 ms | 50 |
| Percussion | out | 497×662 | 1.32 / 1.30 | 1.32 / 1.30 | original | 49 |
| Pitched Percussion | in | 907×614 | 2.23 / 2.03 | 3.89 / 3.68 | original | 50 |
| Pitched Percussion | out | 907×614 | 2.23 / 2.03 | 3.89 / 3.68 | original | 50 |
| Unpitched Percussion | in | 686×707 | 1.94 / 1.94 | 3.27 / 3.27 | original | 50 |
| Unpitched Percussion | out | 686×707 | 1.94 / 1.94 | 3.27 / 3.27 | original | 50 |
| Timpani | in | 1046×1247 | 5.22 / 2.92 | 7.45 / 4.82 | original | 39 |
| Timpani | out | 1046×1247 | 5.22 / 2.92 | 7.45 / 4.82 | original | 50 |
| Piano | in | 679×700 | 1.90 / 1.90 | 1.90 / 1.90 | original | 38 |
| Piano | out | 679×700 | 1.90 / 1.90 | 1.90 / 1.90 | original | 50 |
| Harp | in | 690×1346 | 3.72 / 2.23 | 3.72 / 2.23 | original | 50 |
| Harp | out | 690×1346 | 3.72 / 2.23 | 3.72 / 2.23 | original | 50 |


## 393×852 CSS px at DPR 2

Entry comes from the direct parent and exit returns to it. Width and height are independent maxima over scene-render samples of the named illustration. Full and viewport figures are in millions of device pixels and use axis-aligned DOM bounds. The crossfade column sums the two layer rectangles at each sample before taking the maximum. Overlap is deliberately counted twice. Full and viewport maxima can occur at different moments. The variant column describes what was observed in the sampled window, with any tracked upgrade offset relative to transition end.

| Group | Direction | Max CSS width×height | Layer full / viewport (MP) | Layer sum full / viewport (MP) | Variant | Render samples |
|---|---|---:|---:|---:|---|---:|
| Strings | in | 147×196 | 0.12 / 0.12 | 0.12 / 0.12 | small | 50 |
| Strings | out | 147×196 | 0.12 / 0.12 | 0.12 / 0.12 | small | 50 |
| Violin | in | 241×542 | 0.52 / 0.49 | 0.93 / 0.72 | small→original @ -0.1 ms | 50 |
| Violin | out | 241×542 | 0.52 / 0.49 | 0.93 / 0.72 | original | 50 |
| Viola | in | 833×408 | 1.36 / 0.64 | 2.01 / 1.12 | small→original @ -0.1 ms | 50 |
| Viola | out | 833×408 | 1.36 / 0.64 | 2.01 / 1.12 | original | 50 |
| Cello | in | 517×1052 | 2.18 / 1.23 | 2.61 / 1.49 | small→original @ -0.1 ms | 39 |
| Cello | out | 517×1052 | 2.18 / 1.23 | 2.61 / 1.49 | original | 50 |
| **Contrabass** | in | 775×1324 | 4.10 / 1.34 | 4.10 / 1.51 | small→original @ +0.0 ms | 38 |
| **Contrabass** | out | 775×1324 | 4.10 / 1.34 | 4.77 / 1.50 | original | 50 |
| Woodwinds | in | 238×318 | 0.30 / 0.30 | 0.30 / 0.30 | small→original @ +0.0 ms | 50 |
| Woodwinds | out | 238×318 | 0.30 / 0.30 | 0.30 / 0.30 | original | 50 |
| Flute | in | 670×706 | 1.89 / 1.11 | 2.23 / 1.45 | original | 50 |
| Flute | out | 670×706 | 1.89 / 1.11 | 2.23 / 1.45 | original | 50 |
| Oboe | in | 395×1078 | 1.71 / 1.22 | 2.23 / 1.63 | original | 50 |
| Oboe | out | 395×1078 | 1.71 / 1.22 | 2.23 / 1.63 | original | 50 |
| Clarinet | in | 515×1222 | 2.52 / 1.34 | 2.86 / 1.67 | original | 50 |
| Clarinet | out | 515×1222 | 2.52 / 1.34 | 2.86 / 1.67 | original | 50 |
| Bassoon | in | 664×1401 | 3.72 / 1.34 | 4.06 / 1.67 | original | 50 |
| Bassoon | out | 664×1401 | 3.72 / 1.34 | 4.06 / 1.67 | original | 50 |
| Brass | in | 287×207 | 0.24 / 0.24 | 0.24 / 0.24 | small→original @ -0.1 ms | 50 |
| Brass | out | 287×207 | 0.24 / 0.24 | 0.24 / 0.24 | original | 50 |
| **Horn** | in | 601×581 | 1.40 / 0.91 | 2.16 / 1.32 | small→original @ -0.1 ms | 50 |
| **Horn** | out | 601×581 | 1.40 / 0.91 | 2.16 / 1.32 | original | 50 |
| Trumpet | in | 639×432 | 1.11 / 0.68 | 1.84 / 1.24 | original | 50 |
| Trumpet | out | 639×432 | 1.11 / 0.68 | 1.84 / 1.24 | original | 50 |
| **Trombone** | in | 474×632 | 1.20 / 0.93 | 1.77 / 1.38 | original | 38 |
| **Trombone** | out | 448×597 | 1.07 / 0.94 | 1.82 / 1.40 | original | 37 |
| Tuba | in | 580×842 | 1.95 / 1.32 | 2.91 / 1.68 | original | 50 |
| Tuba | out | 580×842 | 1.95 / 1.32 | 2.91 / 1.68 | original | 50 |
| Percussion | in | 282×376 | 0.42 / 0.42 | 0.42 / 0.42 | small→original @ -0.1 ms | 50 |
| Percussion | out | 282×376 | 0.42 / 0.42 | 0.42 / 0.42 | original | 50 |
| Pitched Percussion | in | 626×385 | 0.96 / 0.61 | 1.48 / 1.09 | original | 49 |
| Pitched Percussion | out | 626×385 | 0.96 / 0.61 | 1.48 / 1.09 | original | 49 |
| Unpitched Percussion | in | 465×475 | 0.89 / 0.75 | 1.36 / 1.22 | original | 50 |
| Unpitched Percussion | out | 465×475 | 0.89 / 0.75 | 1.36 / 1.22 | original | 50 |
| Timpani | in | 502×625 | 1.26 / 0.93 | 1.99 / 1.46 | original | 50 |
| Timpani | out | 502×625 | 1.26 / 0.93 | 1.99 / 1.46 | original | 49 |
| Piano | in | 355×366 | 0.52 / 0.52 | 0.52 / 0.52 | original | 50 |
| Piano | out | 355×366 | 0.52 / 0.52 | 0.52 / 0.52 | original | 50 |
| Harp | in | 556×948 | 2.11 / 1.25 | 2.11 / 1.25 | original | 50 |
| Harp | out | 556×948 | 2.11 / 1.25 | 2.11 / 1.25 | original | 50 |
