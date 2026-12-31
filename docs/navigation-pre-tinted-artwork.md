# Pre-tinted navigation artwork

## Current treatment

The runtime filter is one SVG `feColorMatrix` with `color-interpolation-filters="sRGB"`. Let `r, g, b` be straight, gamma-encoded sRGB channels in the range [0,1], `cᵢ` one channel of the authored tint color, and `s` the tint strength. For each output color channel:

```text
L = 0.2126 r + 0.7152 g + 0.0722 b
outputᵢ = (1 − s) inputᵢ + s L (0.6 + 0.4 cᵢ)
outputAlpha = inputAlpha
```

The filter has no bias, alpha blend, brightness, contrast or linear-light conversion. Each row has nonnegative coefficients and sums to at most one for the authored parameter range. Opacity, masks and camera transforms remain separate. The composition JSON stores the tint switch, source, optional custom hex color, and strength in the treatment inherited by landscape and portrait. Automatic tint comes from the same instrument/section palette resolver used by the map. `tintCoefficients` supplies both the editor's live SVG preview and the offline generator. Native CSS filter functions do not directly express this independent luminance-to-RGB transform mixed with the original input. No approximate CSS filter was benchmarked.

## Prepare local assets

1. Obtain the neutral runtime originals and the currently used neutral small WebPs. Use the existing asset downloader, or use the `assets` directory printed by `node scripts/audit-navigation-artwork.mjs` to validate against the exact CDN files.
2. Run `node scripts/prepare-tinted-illustrations.mjs --source path/to/neutral/assets`. To supply higher-quality neutral originals for the optimized profile, add `--masters path/to/masters`. Supported master filenames share the runtime stem with PNG, TIFF or WebP extensions.
3. In the Vite app, open **M** and select **Use local pre-tinted artwork**. The manifest is loaded on demand, and the renderer uses the same responsive selection and decoded-asset cache as ordinary artwork. A matching baked asset receives no SVG filter. Untinted art keeps using its neutral source. If a local file or manifest is unavailable, inspect the browser console and the illustration loading monitor before recording.

There are two outputs under `reports/assets/illustrations/tinted-illustrations/`.

- `matched` keeps the exact current original dimensions and only the small variants selected by the current runtime inventory. Each file uses lossless WebP, so the benchmark isolates the tint implementation from changes to compression quality, crop and responsive selection.
- `optimized` derives a large and a small WebP from the normalized neutral master. It also writes an alpha-trimmed copy and records the complete source canvas and crop rectangle. Crops remove only rows and columns containing entirely transparent pixels. Auto-orientation applies EXIF orientation before processing and rejects masters whose normalized aspect ratio differs from the original. The crop is a separate staging output. Reusing the cropped image at the same CSS width would move the original pivot and mask. Any future crop integration must map it back into the stored full canvas.

The generator enumerates both orientations through the map's authored composition resolver. Keys include the neutral filename, resolved tint color and strength, so shared images can produce distinct variants. Output names include the source content, matrix, profile settings and encoder versions. Existing outputs with the same recipe can be reused. Neutral files are read-only and the generator never writes to R2. Run it again after changing a tint, replacing a neutral source, or updating the encoder.

## Stage a production build

After generating the matched profile, run `npm run build:pre-tinted`. The build emits the referenced immutable WebPs under its own `images/instruments/tinted/` directory and embeds the manifest. The ordinary `npm run build` uses published full-frame assets from public R2 under `assets/images/generated/`. The checked-in `illustration-generated.json` records the filenames and dimensions for published variants. Publish the optimized large and small WebPs before updating that inventory. The map selects a size from the viewport projection and effective pixel density, and falls back to the neutral source and SVG tint when the published artwork is unavailable. Preview the staged build locally with:

```sh
npm run preview -- --mode pre-tinted --outDir reports/assets/illustrations/tinted-illustrations/build
```

The staged map uses the same HTML image, opacity crossfade, CSS mask and camera projection as the control. Safari smoke-tested the six instrument routes and neutral Brass in the staged bundle. All six instrument routes loaded the packaged WebP, retained the CSS mask and had no runtime filter on the illustration. The development monitor is absent from the staged bundle. The development editor was checked separately in Safari. Toggling tint in the Horn preview added and removed the sRGB SVG color matrix. A missing tint key in a manifest falls back to the existing SVG path, so regenerate the output before staging a new authored revision.

## Safari 27.3 benchmark

The native Safari MCP ran on a focused, visible page at 1024 × 664 CSS px and DPR 2, with reduced motion off. The macOS display mode reported 120 Hz. The settled preflight Safari callback median was 17 ms, so the monitor used a fixed 60 Hz reference with its 1 ms timestamp tolerance. All timing conditions kept CSS masks and the original crossfade enabled. Each route was warmed, then entered and exited five times. The two SVG baselines bracketed the experiment. The focus guard accepted all four conditions and 240 instrument legs. The separate geometry recordings include another 72 instrument legs with interruption checks.

| Route | SVG baseline | Tint disabled | Pre-tinted | SVG repeat |
|---|---:|---:|---:|---:|
| Horn | 26 / 26 | 18 / 18 | 18 / 18 | 26 / 25 |
| Contrabass | 70 / 69 | 18 / 18 | 18 / 18 | 71 / 69 |
| Trombone | 60 / 51 | 18 / 18 | 18 / 18 | 51 / 50 |
| Trumpet | 20 / 20 | 18 / 18 | 18 / 18 | 19 / 21 |
| Cello | 27 / 27 | 18 / 18 | 18 / 19 | 27 / 27 |
| Tuba | 23 / 23 | 18 / 18 | 19 / 19 | 23 / 23 |

Each cell is entry / exit p95 in milliseconds. Contrabass pre-tinted entry and exit had p50/p95/p99/max of 17/18/24/25 ms. Its camera cadence rose from about 16 Hz on either leg to 57/56 Hz. Scene and WebGL batch cadence rose from about 20/19 per second to 60/60. The directional CSV contains all percentile, budget and cadence fields. These are animation callbacks and scene submissions. No compositor presentation or GPU completion timing was recorded.

## Visual comparison and delivery decision

The large Horn, Contrabass and Trombone files and the existing small Horn and Contrabass files matched the independently evaluated RGB equation and original alpha exactly after lossless WebP decoding, excluding RGB beneath fully transparent pixels. Isolated Safari checkerboard images showed similar tint and engraving but localized raster differences. The isolated native-pixel Contrabass comparison had a 1/255 p99 absolute channel difference, versus 12/255 when scaled. Native-pixel Horn and Trombone still had 11/255 and 6/255 p99 differences. The remaining browser-side differences include filter-surface sampling and compositing and were not reproduced by decoding the files offline.

Complete landscape and portrait screenshots for all three routes matched computed artwork and mask geometry. Mean absolute differences across the full screenshot ranged from 0.175 to 0.456 per 8-bit RGB channel, with p99 from 4 to 10 and localized maxima up to 64. These are whole-frame comparisons, including background and scene pixels. Continuous Safari-window capture covered the three timing modes and pre-tinted rapid reversals. The reviewed frames showed no visible seams, stale tiles, or unintended clipping.

The matched originals total 9.11 MB, up from 5.07 MB for the corresponding neutral originals. The focused result establishes warmed performance and validates a local production candidate. Default deployment and cleanup remain deferred until a delivery profile confirms acceptable cold-loading costs and visual parity. Trimmed derivatives have not been compared in the renderer. The optimized Trombone crop retains 1000 × 1208 of the 1086 × 1448 full canvas, but the live renderer deliberately keeps the full mask and transform reference. Existing R2 objects, editor tint controls and the previous development comparison modes were preserved.

Local traces and visual artifacts are under `reports/assets/illustrations/tinted-illustrations/`.
