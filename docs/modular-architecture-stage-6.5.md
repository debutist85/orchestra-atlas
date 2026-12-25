# Stage 6.5 · Inspector compositions and calibration

The Inspector fits the authored opening pose to a vertically centered safe-area frame that reserves the playback height at both edges. The canvas fills its host, including behind the controls. The caption, static miniature and information overlay share that canvas area with the model.

## Frame and camera

- The virtual frame is the Inspector host in CSS pixels, inset by the larger of the two device safe insets on each horizontal edge. Both vertical edges reserve the greater of the measured transport height and the top or bottom device safe inset. The caption continues to use its separately authored position in the area above playback. The transport measurement already includes its own safe-area padding. Independently sized hosts can pass dimensions, safe-area insets and playback reservation through `InspectorLayout`. Width below height selects portrait, and square selects landscape. Narrow landscape and tall portrait use the same fitting math at their actual aspect ratios.
- The model keeps its established metadata rotation, normalization, model-space anchors and pivot. The authored pose rotates around that pivot using axes relative to the existing overview camera. The model geometry cache, scene lighting, GPU preparation and renderer stay in service. The pose also carries the model-local markers and the authored focus camera targets and positions. The anatomy editor's legacy framing remains available through its existing debug route.
- The overview caches positions from visible static meshes, including accessories. It rotates those positions into camera space when the pose changes. The fit searches the distance at the existing field of view using perspective depth for each vertex. A bounded sampled search proposes the distance. The complete vertex set verifies the result and tightens the fit if a sampled search missed an extremum. Scale 1 fills up to 94% of each frame dimension. A lower scale uses the equivalent proportion of that usable frame.
- The view offset puts the midpoint of the projected visual bounds exactly at the frame center. Orbit still turns around the instrument's established 3D pivot. The offset and distance stay fixed during rotation. Dolly zoom and rotation can crop the model. The authored frame is recalculated when entering the overview, editing its pose or scale, returning from focus, explicitly resetting, or resizing a settled, unmanipulated overview.
- Same-profile resize preserves a manipulated camera. The authored destination is refreshed at reset. An orientation change selects the new authored profile. An active anatomy close-up keeps camera ownership through resize or rotation, and the correct overview is restored when the return completes. The drag hint remains available in the authored overview. Automatic idle sway stays in the legacy anatomy editor so the authored view holds its pose during normal inspection.

[Frame geometry and fit](../src/modules/instrument-inspector/composition/overview-fit.ts) · [Atlas camera adapter](../src/modules/instrument-inspector/composition/overview.ts)

## Composition definitions

The authoritative [Inspector JSON](../src/modules/instrument-inspector/composition/inspector-compositions.json) is keyed by instrument ID and then by `landscape` or `portrait`. Each profile has:

| Field | Convention |
| --- | --- |
| `model.rotation` | Three right-handed Euler XYZ angles in degrees, in the legacy camera's right/up/toward-viewer basis. Positive Z rolls counterclockwise on screen. Valid range is −360 to 360 degrees per axis. |
| `model.scale` | Fraction of the standard maximum allowed fit, clamped to 0.1–1. |
| `caption.position` | Optional normalized X/Y for the top-left of the complete caption, relative to the virtual frame. X increases rightward and Y increases downward. Both values are in 0–1. |

Zero rotation preserves the model metadata's opening pose. Missing and incomplete profiles fall back field by field to zero relative rotation, maximum scale and the map's navigation caption anchor. Landscape and portrait resolve independently. The ten initial authored pairs cover Violin, Contrabass, Clarinet, Flute, Bassoon, Trombone, Horn, Timpani, Harp and Piano. The remaining instruments use the metadata-preserving default in both profiles.

## Caption and hotspots

Inspection starts loading the model while the ensemble slides away and the illustration fades. The map and caption hold their positions until the Inspector has rendered its first frame. The map pullback and the caption tween to its authored Inspector anchor then start together. The prepared model begins fading and scaling in 200 ms later. Inactive nodes fade into the miniature in the last 200 ms of the pullback. The caption destination comes from the composition profile and measured viewport.

Clicking the empty Inspector canvas, the miniature, or the caption’s Back button returns to the map. On return, the caption tweens back to its map position and inactive miniature nodes fade out. Reduced-motion mode applies the same sequence without motion. Without an authored anchor, the caption keeps its map position and follows the navigation anchor if the viewport changes.

The calibration guides show the live projected model bounds. The map and Inspector caption positions are authored separately. The Inspector caption uses its saved position directly. The Inspector suppresses hotspot interaction under the caption during the tween and at rest. Orbit, zoom and hotspot travel leave the caption in place.

## In-place calibration

On the Vite dev server, open an instrument and press **C**. Use the same shortcuts as the map calibration. The Inspector stays at the browser's actual viewport size.

| Shortcut | Inspector action |
| --- | --- |
| **C** | Enter or leave calibration. Leaving restores normal orbit and zoom. |
| **P** | Toggle a clean, interactive preview of the current draft. |
| **D** | Toggle composition guides. |
| **R** | Restore the checked-in composition for the current instrument and orientation. **Shift+R** confirms a reset of all local Inspector drafts. |
| **E** | Copy the current instrument and orientation as JSON. **Shift+E** downloads the full Inspector JSON. |

Drag the model using the Inspector’s normal orbit controls. The orbit pivots around the center of the actual mesh bounds measured in the base opening pose. The camera pose becomes the authored orientation when you release, and the live camera keeps its position and normal damping. Use native wheel or pinch zoom. The draft records the resulting framing scale within the authored fit limits. The model outline follows orbit and zoom while the caption and framing guides stay put. Drag the caption separately to set its Inspector position. The caption and its outline move together with the pointer. Orbit and caption edits save locally on pointer release to the same Inspector workspace as the numeric editor. Returning to an instrument in the development Inspector restores that browser’s saved pose, scale and caption anchor before calibration is enabled. Enter calibration again to restore the authored overview after exploring in preview.

## Numeric calibration workspace

1. Open `/?composition-editor=inspector` on the Vite dev server, or choose **Inspector** in **Composition mode** from `/?composition-editor`.
2. Select an instrument and choose **Landscape** or **Portrait**. Choose a viewport preset or enter custom CSS-pixel dimensions. The preview runs the production shell, Inspector, measured transport and shared caption.
3. Choose **Edit initial pose** and orbit the model. Release to save the pose while keeping the live camera in place. Use the numeric fields to set any rotation axis or framing scale precisely.
4. Choose **Move caption** and drag the caption. The pink outline shows the actual caption bounds. Numeric anchor edits and caption drags update the Inspector position.
5. Choose **Explore model** for the Inspector's normal orbit, zoom and hotspot controls. **Return to authored overview** restores the edited camera. **D** toggles the guides. They show full viewport, frame, centers, framing margins, model bounds, playback, and one outline each for the miniature and caption.
6. Drafts are stored automatically in this browser. **Save Settings** checkpoints the draft for **Reset to saved**. **Reset to default** removes the current override and restores the legacy starting pose and navigation anchor. **Export JSON** produces `inspector-compositions.json`. To publish a calibration, replace the Inspector JSON with the reviewed export.

Navigation continues using its own workspace, storage key and `definitions.json` export. Inspector browser saves and imports use a separate key. Production reads the checked-in JSON. The editor, preview controls and guides are development-only.

## Visual comparison

These are CSS-pixel captures from Chromium using the published models. The legacy captures use the existing anatomy-debug camera path with its editing panel hidden and reduced motion enabled.

| Instrument and viewport | Legacy fit | Authored fit |
| --- | --- | --- |
| Violin · 1440 × 900 | [Before](assets/stage-6.5/before/violin-1440.png) | [After](assets/stage-6.5/after/violin-1440.png) |
| Violin · 390 × 844 | [Before](assets/stage-6.5/before/violin-390.png) | [After](assets/stage-6.5/after/violin-390.png) |
| Trombone · 1440 × 900 | [Before](assets/stage-6.5/before/trombone-1440.png) | [After](assets/stage-6.5/after/trombone-1440.png) |
| Trombone · 390 × 844 | [Before](assets/stage-6.5/before/trombone-390.png) | [After](assets/stage-6.5/after/trombone-390.png) |

[Inspector editor with diagnostic guides](assets/stage-6.5/editor-trombone.png) · [Native Safari Violin portrait](assets/stage-6.5/safari-violin-390.png)

## Stage 8 interface

`InspectorHandle.getGeometry()` reports the resolved destination in `overview`, the settled initial marker and interaction rectangles in `overviewHotspots`, and the corresponding `overviewReady` and `firstFrame` flags. The host can read these through `onOverviewSettled` and `onFirstFrame` while it holds its own reveal. Destination rectangles use Inspector-local CSS pixels. `stageOrigin` maps them to client coordinates. The existing `hotspots` and `modelBounds` continue to serve live reads. `resetOverview()` restores the authored view. The production map uses `onFirstFrame` to release the coordinated map, caption and Inspector handoff.

## Verification and performance

Chromium rendered all ten representative published GLBs in both 1440 × 900 and 390 × 844. For Trombone, the resize regression also exercises 1024 × 768, 844 × 390, 390 × 740 and 320 × 568. Desktop and narrow landscape use device pixel ratio 1. The responsive portrait resize cases use ratio 2. The virtual frame follows CSS pixels throughout. The fitted portrait Trombone occupies 72% of frame width and 94% of frame height. In landscape it occupies 93% of width and 40% of height. The portrait Violin and bow together occupy 92% of frame width and 86% of its height. [All twenty compositions](assets/stage-6.5/representative-compositions.webp)

Native Safari rendered the published Violin and Trombone at device pixel ratio 2. The observed CSS viewports included 390 × 740 portrait and 1024 × 755 landscape. The Violin exposed Fingerboard, Bridge and Bow, and the Trombone reported three interactive hotspot targets in landscape. The information panel opened with the same canvas, caption rectangle and transport. Safe insets with a physical cutout and physical-device touch feel remain for device review.

Across the twenty Chromium model/profile samples, CPU vertex preparation took 0.6–5.6 ms and the fit took 2.6–15.9 ms. The median fit took about 4.7 ms. The Violin fits took 5.9 and 7.4 ms, and the Trombone fits took 6.1 ms in both profiles. The heaviest measured first setup was portrait Flute, at 21.5 ms including vertex preparation. These are isolated CPU timings on this Mac. Network, GLB decode, texture upload, GPU frame time and slower devices can affect end-to-end readiness. The five Trombone resize fits took 2.1–2.8 ms and reused the vertex cache. [Chromium measurements](assets/stage-6.5/chromium-measurements.json) Orbit and zoom use the existing on-demand renderer and perform zero fits.

A separate warm-HTTP-cache Chromium comparison timed canvas attachment to visible model readiness in 390 × 844 portrait. Across three runs per condition, the median for Violin was 1,434 ms with the legacy camera path and 1,437 ms with the authored camera path. For Trombone it was 2,350 ms legacy and 2,313 ms authored. The legacy path used the existing anatomy-debug route to select the old fit. These small samples showed comparable readiness within run-to-run variation. [First-frame samples](assets/stage-6.5/chromium-first-frame.json)

Run the new checks with `node tests/inspector-composition.mjs` and `node tests/composition-browser.mjs --stage-65-inspector`. For the browser regression, run Vite with `VITE_LOCAL_MODELS=false` and the consolidated `VITE_MEDIA_URL`, then point `ATLAS_PREVIEW_URL` at that server if it differs from port 4174. Set `ATLAS_INSPECTOR_CAPTURES` to a directory to record the screenshots and measurements. The synthetic checks cover the missing-profile fallback, validation, storage separation, perspective fit including a missed outlier, stable pivot, allowed overflow, profile changes and reset. The browser check uses published meshes for framing, viewport changes, caption stability, preview editing and draft reload.

Production build, lint, module boundaries, map tests, spatial tests and isolated listening runtime tests passed. The reusable model-inspector example also built independently. The standalone Inspector browser lifecycle and the existing Explore transition regression also passed. The lifecycle check confirms that an inert, scaled Inspector can publish unscaled destination hotspot bounds before reveal. Two Navigation failures reproduced on the committed baseline. The unit suite stops at the virtual-frame/footer alignment assertion. The browser suite stops at the Horn composition at 1024 × 768. The broad listening suite still requires the missing local legacy activity fixture. The build and lint retain their existing bundle-size and lint warnings.
