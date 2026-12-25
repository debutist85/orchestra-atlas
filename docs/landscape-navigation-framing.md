# Symmetrical landscape navigation framing

## Cause and correction

When the shell supplied the actual playback height, landscape navigation bottom-aligned the cinematic frame at the playback boundary. The aspect-ratio calculation still shortened the cinematic frame, so all of its vertical surplus accumulated at the top. The landscape ensemble did not cause this. Its existing reservation is horizontal, with equal space for its right-hand panel and the matching left-hand strip.

The available landscape rectangle now subtracts the larger device side inset from each side. Above and below, it reserves the largest of the top device inset, bottom device inset, and measured transport height. The measured transport includes its own safe-area padding. The existing cinematic aspect-ratio calculation runs inside this rectangle and divides its surplus equally. The right-hand ensemble and mirrored left reservation still apply within the cinematic frame. The camera, caption, nodes, and illustration all receive the existing virtual-to-viewport transformation. The canvas and interface anchors remain in their normal viewport positions.

## Strings at 1440 × 900

| Measurement | Before | After |
| --- | ---: | ---: |
| Measured playback height | 52.80 px | 52.80 px |
| Effective interface reservation above / below | 0 / 52.80 px | 52.80 / 52.80 px |
| Cinematic margin above / below, inside the available area | 101.66 / 0 px | 47.66 / 47.66 px |
| Total viewport-to-cinematic gap above / below | 101.66 / 52.80 px | 100.46 / 100.46 px |
| Available frame center | 720, 423.60 px | 720, 450 px |
| Cinematic frame center | 720, 474.43 px | 720, 450 px |
| Cinematic frame height | 745.54 px | 699.08 px |
| Matched ensemble reservation per side | 172.80 px | 172.80 px |

Both captures used empty ensembles and the same paused-playback state. Mirroring the actual playback reservation reduces the available height compared with the prior bottom-only budget. No authored scale compensation was applied.

[Before screenshot](assets/landscape-navigation-framing/strings-1440x900-before.webp) · [After screenshot](assets/landscape-navigation-framing/strings-1440x900-after.webp) · [Before geometry](assets/landscape-navigation-framing/before.json) · [After geometry](assets/landscape-navigation-framing/after.json)

## Scope and implementation

- [framing.ts](../src/modules/orchestra-map/composition/framing.ts) centers the landscape available and cinematic frames using the existing reservations and cinematic calculation. Portrait keeps its established calculation.
- [debug-overlay.ts](../src/modules/orchestra-map/diagnostics/debug-overlay.ts) and [ProductionMap.tsx](../src/modules/orchestra-map/ProductionMap.tsx) show the available frame, viewport center, reserved areas, and cinematic margins separately. The guide dataset exposes the available, cinematic and viewport centers. Existing adaptive caption diagnostics remain available.
- [atlas-composition.mjs](../tests/atlas-composition.mjs) and [composition-browser.mjs](../tests/composition-browser.mjs) cover the centered geometry, measured reservations, browser resize behavior, and ensemble cases.

Authored settings and local calibration were untouched. The landscape correction adds no measuring observer or rendering loop and does not change the Inspector.

## Validation

Chromium passed 55 measurements across the seven requested landscape sizes and six compositions, with a stepped resize sweep returning exactly to the original frame. Raising the actual transport height to 78 px increased both interface reservations to 78 px. Empty, four-entry, and nineteen-entry overflowing ensembles produced identical frame geometry. The synthetic geometry suite passed 483 landscape combinations, including unequal device insets and different playback and ensemble reservations, as well as the existing 759 portrait checks.

Strings and Brass at 844 × 390 and 640 × 480 still reported that the fixed active-node footprint and full caption could not be separated inside the protected frame. Their captions remained visible with the existing caption-only fallback. The build, full composition suite, module boundaries, and map rendering tests passed. Desktop Chromium emulation was used for narrow viewports. No device frame-time comparison was performed.
