# Conductor playback introduction

The settled Orchestra overview offers **Play the orchestra** at the conductor. Families, instruments, the Inspector and hotspots remain available before playback. The invitation is hidden and inert in those views and in miniature mode. Returning to the full overview before a successful start brings it back.

## Legacy implementation and projection

The parent of `df8bfff` contains the original invitation in `OrchestraMap.tsx` and `orchestra-map.css`. The current invitation recovers the 56 CSS pixel target, 22 pixel triangle, uppercase navigation type, projected-radius label spacing, and two 3.6 s ease-out ripples staggered by 1.8 s. The overall fade runs for 420 ms. Reduced motion removes the ripple animation and fade.

The Map projects the existing `conductor` seating entry at the configured origin `[0, 0, 0]` with the live scene camera and viewport. The button and its ring and label use that projection, including during camera calibration and resize. The disc behind the icon is the invitation's DOM treatment of the projected node. The world seating, camera-fit inputs and interaction regions retain their previous configuration. The label is bounded by the viewport's safe edges.

## Playback and framing

The shell derives the presentation phase from the existing transport and load state. Play uses the same engine and browser activation path as the footer. While the recording is being prepared, the button announces loading and blocks repeated activation. A failed load or scheduling attempt returns the conductor to a retry state. The first successfully scheduled full-orchestra chunk latches completion in the transport session. Subsequent pauses leave the footer visible for that session.

The existing footer remains mounted and measured before, during and after playback starts. Initially its opacity is zero, its subtree is inert and hidden from assistive technology, and its controls ignore pointer input. The first successful schedule fades the invitation out and the same footer in. Keyboard activation transfers focus to the transport button when focus is still in the initiating context. The same measured reservation continues through the Map and Inspector.

The invitation uses the existing scene draw lifecycle for projection, performs no per-frame DOM measurement, and stops requesting its projection after playback starts. CSS animates the ripples independently and pauses them whenever the invitation is hidden. There is no additional WebGL context, audio clock, renderer loop, or playback storage.

## Validation

- Chromium with synthetic transport passed initial load error, Retry, delayed preparation, repeated activation, navigation before and during preparation, and the first reveal. The footer reservation was identical before and after the reveal at 640 × 480. The same run exercised pause, resume, seek, audible focus and orchestra lock, activity sampling, ensemble pinning, history and Inspector playback continuity. Its final scheduler sample recorded zero late schedules. This fixture run did not measure hardware frame rates.
- The Chromium unified editor check verified that dragging the live Orchestra overview moved the projected conductor before playback. The same session started playback through the conductor and passed Map, Inspector and hotspot editing, profile separation, export and reload.
- Native Safari with the optimized build and a local silent recording fixture passed a native conductor click, reveal and pause. At 1440 × 755 the conductor projected to approximately (720, 552), with a 52.8 CSS pixel footer reservation. At 390 × 740 the label fit inside the viewport above the reserved footer. A fresh portrait Timpani deep link and Pedal hotspot kept both the conductor and footer inert before playback.
- The production build, dependency boundaries, artifact isolation and listening runtime checks passed. Chromium also passed the optimized-build browser check for route isolation, disabled editor shortcuts and unchanged drafts. The full suite still stops at the known missing local `beethoven-7th-2nd_legacy.json` activity fixture. Chromium used desktop software WebGL. Published recording playback and physical mobile devices were not tested.

[Before playback](assets/conductor-introduction/before-playback.png) · [After playback](assets/conductor-introduction/after-playback.png)

The screenshots are local ignored artifacts from native Safari at 1440 × 755. The attachment supplied the written brief, and the historical code supplied the visual details.

## Files

- `ProductionMap.tsx`, `contracts.ts`, `OrchestraScene.ts` and `conductor-invitation.css` provide the invitation, projection and navigation visibility.
- `ProductionExperience.tsx` and `production-transport.css` coordinate the first-play phase, retry, focus transfer and footer reveal.
- `listening-engine.ts` and `playback-state.ts` confirm first scheduling through the existing transport and request audio activation before asynchronous loading.
- `composition-browser.mjs` and `listening-runtime.mjs` cover pending versus scheduled playback and the browser workflow.

Authored Map, Inspector and hotspot compositions remain unchanged.
