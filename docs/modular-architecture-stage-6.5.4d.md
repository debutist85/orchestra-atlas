# Stage 6.5.4D — Hotspot presentation and Inspector restoration

## Description and Back navigation

The anatomy description groups the shared outline book SVG, a serif heading and subdued serif copy in one left-aligned block. The book is decorative and has no button surface. The text retains the localized shadow and wraps within a responsive 38ch maximum. The existing observer measures the whole block, including its icon and spacing, for safe placement and live editor dragging. Authored anchors and the preferred/resolved distinction are preserved.

The shared breadcrumb grid overlays the family name and Back so the caption can crossfade without changing width. The longer family label sets the grid width, and centered label text can make Back appear farther from the arrow. Both labels now align to the start of the same column. The inline button has an 8 CSS pixel gap and a 44 × 44 CSS pixel minimum target. The circular caption actions retain their existing spacing.

The attachment contained the written visual specification. These screenshots pair that implementation with the previous optimized build, at the same viewport and focus.

| Example | Previous build | Current build |
| --- | --- | --- |
| Violin Bow, 1024 × 768 | [Before](stage-6.5.4d/violin-bow-before.png) | [After](stage-6.5.4d/violin-bow-after.png) |
| Timpani Drumhead, 390 × 844 | [Before](stage-6.5.4d/timpani-head-before.png) | [After](stage-6.5.4d/timpani-head-after.png) |

## Interactive overview restoration

The focus controller already saved the camera eye and orbit target. Dismissal preferred the authored fit over that capture, then reapplied the authored overview again at the end of the return. The focus controller now owns one temporary overview snapshot per mounted Inspector. It copies the current eye, target and projection shift before focus starts, retains them across changes of hotspot and interrupted returns, and releases them on landing or disposal. Further gestures in the overview produce a fresh snapshot on the next entry.

The orbit controller derives camera orientation from the eye, target and fixed up vector. Perspective zoom is orbit distance. Hotspot transitions leave the model's rotation, position and scale intact, so those transforms stay on the existing model instance. The existing timeline animates back to the snapshot and fades the description and spotlight. Its final update reapplies the exact endpoint and synchronizes the orbit controller before enabling input. An authored initial pose is still applied when opening a fresh Inspector.

If the viewport, orientation or safe frame changes while focused, the existing responsive overview fitter evaluates the destination profile against the retained model rotation. The new fit supplies the projection shift and baseline distance. The relative orbit distance, viewing direction and target carry across, and the difference between the captured shift and original fitted shift scales with the viewport. A resize during the return retargets the existing transition from its current values. Returning to the original frame uses the exact capture.

The capture is runtime-only. It creates no editor draft or storage entry. Overview calibration, hotspot calibration and committed compositions continue to resolve independently.

## Verification

- The Chromium Inspector fixture dragged and wheel-zoomed the overview away from its authored pose before opening a hotspot, edited the hotspot camera, then dismissed it through the animated return. The maximum absolute component difference was **0** for camera eye, target, quaternion, orbit distance, projection shift, projection matrix, model world matrix and projected model bounds.
- A subsequent touch orbit and portrait-to-landscape change during hotspot focus produced an orientation difference of **5.55 × 10⁻¹⁷** and a relative zoom difference of **0**. The fixture's model world matrix was unchanged. The fixture also exercises resize, idle drawing, retry, cache reuse, media cleanup and remount.
- The unified editor restored the edited Timpani model outline within 0.1 CSS pixels and preserved the overview draft exactly. The same run dragged the whole description from its book icon, checked separate portrait placement, and passed preview, copy, export, reset, reload and synthetic transport continuity.
- The optimized Chromium build passed the description hierarchy, responsive safe-frame placement, unchanged spotlight sizing and dismissal for Violin Bow, Timpani Pedal, Timpani Drumhead, Horn, Clarinet and Pitched Percussions. The Cello case also verified synthetic playback continuity. Back spacing measured 8 CSS pixels on the tested Inspector captions.
- Native Safari at 1024 × 664 verified Timpani Pedal's decorative book, common left alignment, larger title and Escape return to the overview. The breadcrumb gap measured 8 CSS pixels before and after the return. The Horn Map caption also measured an 8-pixel gap and a 44-pixel target height.
- TypeScript, Vite, the hotspot composition checks and the production isolation check passed. The full suite reached the existing missing `beethoven-7th-2nd_legacy.json` activity fixture. Chromium used desktop software WebGL and emulated touch. Physical mobile devices and published recording playback were not tested.

## Files

- `InstrumentModel.tsx` and `instrument-explore.css` provide the shared description block and connect the live stage to the responsive return fit.
- `scene/part-focus.ts`, `scene/model-framing.ts` and `composition/overview.ts` handle capture, return and responsive distance and projection.
- `instrument-caption.css`, `CompositionContent.tsx` and `content-sizing.ts` consolidate shared breadcrumb spacing.
- `tests/composition-browser.mjs`, `tests/fixtures/instrument-inspector.js` and `tests/hotspot-composition.mjs` exercise live input, pose restoration and presentation.

The work reuses the existing camera, WebGL stage, GSAP timeline and description observer. It adds no drawing loop or per-frame layout measurement. Committed compositions, hotspot attachments and spotlight styling were unchanged.
