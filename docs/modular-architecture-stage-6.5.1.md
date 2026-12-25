# Stage 6.5.1 · Adaptive map caption framing

## Finding and correction

The Horn screenshots show raw camera calibration. Editing mode bypasses protected fitting so the user can edit and export authored values directly. Its warning correctly identified a caption outside the safe frame. An isolated Chromium profile reproduced the laptop overflow using the screenshot’s camera values and the checked-in Horn caption and illustration. The user’s 45 local edits were unavailable in that profile. The tablet baseline had a different landscape reservation as the assigned panel width fed back into the next frame.

In normal navigation, the previous solver projected the authored nodes and caption, formed their union, then panned or zoomed the camera to fit that union. It only attempted an independent caption translation after overlap had already complicated the fit. On the Horn laptop fixture it corrected the overflow by panning the node formation down 4.76 CSS pixels. A failed runtime fit could also hide the entire caption.

The caption placement pass now starts with the existing camera. It preserves a valid authored position, clamps the complete caption to the safe rectangle when that clears the nodes, then tries the nearest of four available regions around the active node bounds. It uses a 4 px clearance where possible and permits edge contact when space is tighter. If translation cannot separate the two boxes, it keeps the caption visible and minimizes overlap inside the frame where its dimensions allow. A caption larger than the frame keeps its rendered text and controls and aligns to the available edge. The camera, node projection, and illustration receive no caption correction.

## Coordinate spaces and editor behavior

The authored caption attaches to the selected group in world units, with offsets measured relative to the longer of the group’s world-space axes. The planar perspective projection maps the anchor and active node envelope into viewport-local CSS pixels. The measured DOM caption supplies its width and height in that same space, including the breadcrumb and action controls. The safe rectangle is the padded cinematic area after device, ensemble, and playback reservations. Decorative artwork and glow beyond the protected envelope can extend outside it.

The correction is a transient CSS-pixel offset on the runtime frame. The camera adjustment, illustration definitions, and caption offset in the authored composition still use the existing checked-in defaults and development override precedence. In calibration, the editable caption stays raw and the overlay draws the authored rectangle, runtime rectangle, and displacement where a correction is needed. The numerical readout and diagnostic dataset show viewport and frame size, both positions, the displacement, reason, and validity. The runtime camera correction is zero. Dragging works from the raw caption, so the diagnostic translation never feeds back into the authoring calculation. No authored JSON files or personal calibration storage were changed.

The landscape Personal Ensemble width is assigned by the cinematic frame. The observer now feeds back only the portrait panel’s measured natural height. This removes a history-dependent landscape reservation while retaining the existing reservation formula. Resize, orientation, playback and caption size changes continue through the existing frame and measurement lifecycle. The solver adds no observers, DOM reads, render loop, or animation.

## Captures and measurements

The Chromium captures use the same local-only route fixture and default paused playback. The “raw” rows show editor geometry, so the raw position may still overflow while the after overlay previews the correction.

| View | Before | After |
| --- | --- | --- |
| Horn tablet, 1024 × 768 | [Runtime](assets/stage-6.5.1/horn-1024x768-before.webp) · [Raw calibration](assets/stage-6.5.1/horn-raw-1024x768-before.webp) | [Runtime](assets/stage-6.5.1/horn-1024x768-after.webp) · [Raw calibration and adaptive overlay](assets/stage-6.5.1/horn-raw-1024x768-after.webp) |
| Horn laptop, 1440 × 900 | [Runtime](assets/stage-6.5.1/horn-1440x900-before.webp) · [Raw calibration](assets/stage-6.5.1/horn-raw-1440x900-before.webp) | [Runtime](assets/stage-6.5.1/horn-1440x900-after.webp) · [Raw calibration and adaptive overlay](assets/stage-6.5.1/horn-raw-1440x900-after.webp) |
| Contrabass laptop | [Before](assets/stage-6.5.1/contrabass-1440x900-before.webp) | [After](assets/stage-6.5.1/contrabass-1440x900-after.webp) |
| Trombone laptop | [Before](assets/stage-6.5.1/trombone-1440x900-before.webp) | [After](assets/stage-6.5.1/trombone-1440x900-after.webp) |

At 1440 × 900 the Horn’s raw top was 141.64 px against a safe top of 146.40 px. The runtime caption now moves down 4.76 px and the active nodes retain their raw vertical position. At 1024 × 768 the corrected runtime top is 123.59 px, with a 4.02 px caption translation after the history-dependent ensemble width was removed. Contrabass and Trombone are comparison compositions. The runtime matrix’s constrained result was Contrabass at 640 × 480, where the complete measured caption and fixed protected node envelope could not be separated inside the available space. The fallback keeps the caption visible and reports the constraint.

[Before geometry](assets/stage-6.5.1/before.json) · [After geometry](assets/stage-6.5.1/after.json)

## Validation and limitations

- Chromium tested Horn, Contrabass, and Trombone against all 13 requested viewport sizes, including DPR 2 for narrow portrait sizes. A 16-step Horn landscape sweep returned to the starting dimensions with matching caption geometry. These were desktop emulations.
- An automated geometry matrix checked 968 combinations across all 22 selectable family and instrument targets, including a dense resize sweep. It found 109 translations and four constrained cases with representative synthetic caption sizes. It checked preservation of valid positions, idempotence, and invariant node and camera geometry. Existing geometry coverage exercises the orchestra overview, which has no adaptive instrument caption.
- Native desktop Safari reported valid checked-in Horn framing at actual content viewport sizes 1024 × 664 and 1440 × 755, DPR 2. Safari used a separate localhost origin. Physical mobile Safari, active-playback visual framing, and a per-composition manual browser review were not performed.
- The focused performance review found that correction only runs in the existing frame-resolution path. Diagnostics reuse the guide pass and are development-only. The map performance tests exercise frame invalidation and cached GPU resources. No before-and-after frame-time profile was taken.
- A separate Chromium run checked one pinned group, several pinned groups, and an overflowing ensemble after rotation to portrait. It verified that the raw calibration export retained the Horn fixture’s zoom, X, and Y values and that resizing left the stored draft byte-for-byte unchanged. Direct manipulation and Shift+E download were inspected in code and were not separately exercised in this run.
- Production build, lint with existing warnings, module boundaries, spatial geometry, map performance checks, and listening runtime passed. Navigation motion, path parsing, and route projection passed in the listening-state suite before that suite stopped on a missing local activity fixture. The new caption matrix passed in `test:composition` before an older virtual-frame alignment assertion failed. The same assertion failed when running the checked-in test body without the new matrix.

## Addendum · Vertically centered portrait frame

With a measured transport height, portrait framing placed the bottom of the cinematic frame directly on the playback boundary. The fallback without a measured transport already used the midpoint of the reserved area. Production normally takes the measured path, so additional height accumulated above a width-limited frame. Portrait now uses the midpoint calculation for both paths. The offset is half the difference between the available height and the fitted cinematic height, measured from the bottom edge of the ensemble reservation. Safe insets and playback still determine the available area. The existing camera projection carries the frame’s translation through to the authored caption, nodes, and illustration. Height-constrained frames fill the available height without adding a gap. Landscape uses the same calculation it used before this addendum.

The framing overlay now draws the available area and marks both surplus spaces beside the cinematic frame. Its readout shows the available and cinematic heights, the gaps, and which dimension constrained the fit. The offset from the upper boundary is also available in the diagnostic dataset. The existing protected bounds and caption-correction overlay remain in place. Calibration and production use the same frame calculation.

| Chromium sample | Before above / below | After above / below | Captures |
| --- | ---: | ---: | --- |
| Orchestra, 390 × 650 | 0 / 0 px | 0 / 0 px | [Before](assets/stage-6.5.1/portrait-orchestra-390x650-before.webp) · [After](assets/stage-6.5.1/portrait-orchestra-390x650-after.webp) |
| Orchestra, 390 × 1000 | 276.40 / 0 px | 138.20 / 138.20 px | [Before](assets/stage-6.5.1/portrait-orchestra-390x1000-before.webp) · [After](assets/stage-6.5.1/portrait-orchestra-390x1000-after.webp) |
| Horn, 390 × 650 | 0 / 0 px | 0 / 0 px | [Before](assets/stage-6.5.1/portrait-horn-390x650-before.webp) · [After](assets/stage-6.5.1/portrait-horn-390x650-after.webp) |
| Horn, 390 × 1000 | 276.40 / 0 px | 138.20 / 138.20 px | [Before](assets/stage-6.5.1/portrait-horn-390x1000-before.webp) · [After](assets/stage-6.5.1/portrait-horn-390x1000-after.webp) |

At 390 px wide, the post-fix gaps were also 23.80 px at 740 px tall, 69.56 px at 844 px, and 108.28 px at 932 px, on each side. In both tall captures the node bounds moved up by exactly the same 138.20 px as the frame and their projected width and height were unchanged. The short captures had no frame or node displacement.

Chromium checked 77 route and viewport combinations across orchestra, Strings, Brass, Horn, Violin, Contrabass and Trombone. No framing warnings were reported in those samples. A 25 px increment sweep at constant width returned to the original frame exactly. A second run covered one, several, and overflowing ensemble entries, orientation changes, and unchanged stored calibration and export. The visual tests used desktop Chromium with portrait emulation at DPR 2 for phone widths. The synthetic geometry sweep passed 759 combinations covering all authored navigation targets, different playback heights, device insets, and ensemble reservations. The full composition suite and production build passed. The previous composition-suite failure is superseded by orientation-aware frame assertions and a corrected test import for the existing caption projection helper.

No authored definitions or user calibration storage were edited. Physical mobile behavior, active-playback visual framing, and personal calibration overrides outside the isolated browser fixture were not verified in this addendum. The frame change adds no layout measurements or animation work.

[Before geometry](assets/stage-6.5.1/portrait-before.json) · [After geometry](assets/stage-6.5.1/portrait-after.json)
