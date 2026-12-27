# Stage 6.6C · Directional Ensemble gestures

## Manual checks

| Layout | Add | Remove |
|---|---|---|
| Landscape | Start on an eligible group in the Map canvas and drag right. Release after the side panel brightens. | Start on an ensemble miniature and drag left. Release once the miniature shifts and dims. |
| Portrait | Start on an eligible group in the Map canvas and drag up. Release after the top panel brightens. | Start on an ensemble miniature and drag down. Release once the miniature shifts and dims. |

Start from an empty ensemble to check the first addition. Enter a family view to add that family, or an instrument view to add that instrument. Start the drag on the viewed group’s lights. Repeat an addition to check that it stays pinned. Drag a consolidated family toward the Map to remove all its instruments. Try reversing back to the start, stopping short, and swiping diagonally. These movements leave membership and the route unchanged. Tap a group or miniature to check regular navigation. Scroll vertically on the landscape panel and horizontally on the portrait panel. Press **C** to check that calibration owns the canvas, then press **P** to check gestures in preview.

On a trackpad, press and hold (or use click-and-drag), move the pointer toward the Map, then release. Two-finger scrolling continues to scroll the list.

## Input and ownership

The production and standalone Maps reuse the existing canvas pointer lifecycle and projected group regions. They capture the source at pointer down and use the panel's resolved orientation. The canvas click gate already tracks drags. The panel tracks movement only for the active pointer sequence and suppresses its corresponding pointer click. Keyboard activation stays available. Legacy illustration authoring previews retain their existing controls.

The existing 8 px tap limit creates a small dead band before the 10 px intent threshold. Movement must be at least 1.5 times stronger along the intended axis. Intent locks on the first movement of 10 px or more. A gesture qualifies on release at 42 px, provided the release displacement is still aligned. A slow drag uses the same criteria as a fast swipe.

Mouse tracking follows the active pointer through the document. Touch retains the browser's implicit capture and native perpendicular panning and pinch behavior. Pointer cancellation, lost capture, blur, a competing pointer, camera travel, Inspector handoffs, or an orientation change cancel temporary interaction. Map calibration owns pointer input while its handles are active. The live editor's preview restores normal gestures. Conductor, caption, playback, Inspector, and miniature Map controls keep their own activation paths. The current production Map has no experimental canvas magnifier with a separate gesture recognizer.

Addition uses a temporary edge tint. Removal translates the rendered miniature and label together in a fixed overlay outside the list’s scroll clipping. The original button keeps its footprint and pointer ownership. The preview tracks the pointer one-to-one along the removal axis. A short drag returns the preview to its original position over 140 ms. A successful release removes membership immediately and fades the preview at its release position over 180 ms. Both animations ease out and complete immediately with reduced motion. Interruptions clear the preview. The controller handles each commit through one explicit add or remove call. It owns consolidation, ordering, persistence, and subscriptions. Neither gesture issues an audio or navigation command.

## Validation

- The recognizer test covers the tap dead band, direction locking, diagonal rejection, incomplete gestures, release, reversal and both inward removal directions. The ensemble controller tests cover atomic family operations and storage.
- Chromium exercises the gestures with mouse and emulated touch, including native perpendicular scrolling, and checks all ten requested viewport sizes with `node tests/composition-browser.mjs --ensemble-gestures`. The app uses synthetic media during browser automation.
- The production build, isolation, composition, Map and listening runtime checks passed. Chromium also passed group hit regions, standalone Map, compact ensemble geometry, Inspector entry and return, synthetic conductor playback, live calibration and Export All through anatomy. The Inspector readiness check was intermittent and passed on retry. Native Safari passed scripted addition and removal in both orientations. Safari touch momentum and physical devices were outside the browser runs.
- The full suite stops at the known missing local `public/audio/beethoven-7th-2nd/activity/beethoven-7th-2nd_legacy.json` fixture.
- A focused performance review checked listener lifetimes, reuse of hit regions and absence of work in the animation loop. The panel allocates temporary document listeners only during a press. Feedback writes styles or attributes from input events. No gesture library, WebGL buffer or rendering loop was added. The isolated production builds measured an increase of 4,562 JavaScript bytes and 1,484 CSS bytes, or 1,501 and 233 bytes with gzip. Raw initial JavaScript stayed at 222,279 bytes. Physical mobile feel and momentum should be checked before adjusting the thresholds.
