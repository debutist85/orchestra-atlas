# Stage 6.5.4C — Unified live calibration

C activates one session on the development build of the actual Orchestra Atlas experience. The session follows the production route from the Map to the Inspector and into an anatomy hotspot. It uses the same scene, camera, playback transport, and transition lifecycle. No separate interface was added.

## Existing workflow and session

The Map already had a window hotkey listener and a frame-bound calibration adapter for camera pan, zoom, and caption dragging. It persisted normalized values in `orchestra-atlas.camera-calibration.v1`. The Inspector had a second C-key listener, orbit and wheel calibration, Shift-drag model positioning, caption dragging, and a small Move/Center button group. It persisted overview compositions in `atlas.inspector-composition-editor.v1`. The legacy debug hotspot toolbar captured camera vectors in the original Inspector scene basis and stored mixed anatomy and camera drafts by instrument and model path.

`App.tsx` now attaches a single development-only editor to `ProductionExperience`. It owns activation, preview, guide visibility, and command dispatch. The Map adapter registers its control surface with that session. The Inspector adapter receives the same flags and continues to use the original overview calibration behavior. The shell reports the actual presented mode, selected hotspot, and Inspector readiness. Map camera and caption drafts retain their prior key and schema. The existing Map illustration position, scale, and treatment tools and their `atlas.composition-editor.v1` workspace remain available through the pre-existing illustration authoring workflow. The live Map adapter has camera and caption gestures.

Geometry editing waits for the relevant frame or focus transition. Leaving an identity or orientation drops its pointer ownership. Custom hotspot moves are held in memory during the drag. Release commits the draft for the captured instrument, hotspot, and profile. Interrupted gestures discard the working override. Orbit and pinch use the existing OrbitControls. The canvas tap threshold still distinguishes dragging from dismissal. Escape and the accessible return button dismiss the close-up without leaving calibration.

## Shortcuts and gestures

| Key | Action |
| --- | --- |
| C | Activate or deactivate the session in any spatial context |
| P | Clean preview with drafts applied and editing suspended |
| D | Toggle calibration guides |
| R | Reset the current Map, Inspector, or hotspot profile |
| Shift + R | Existing confirmed Map or Inspector reset-all. Hotspot reset is scoped to R |
| E | Copy the current composition fragment |
| Shift + E | Download the active layer's complete composition file |
| M / Shift + M | Inspector overview only. Toggle plain-drag model positioning, or center the model. This replaces the earlier Move and Center buttons |
| Escape | Existing navigation and hotspot dismissal |

| Context | Gestures |
| --- | --- |
| Map | Drag the canvas to calibrate the camera, wheel to zoom, and drag the caption by its text. Action buttons stay available |
| Inspector overview | Orbit drag, wheel or pinch for relative scale, Shift-drag for two-dimensional positioning, and drag the caption by its text. M enables plain-drag positioning on keyboard-equipped touch setups |
| Hotspot | Orbit drag at fixed distance, wheel or pinch to dolly, Alt-drag to move the focus target, Shift-drag to translate the projected close-up, and drag the whole anatomy description |

Alt-drag translates the target along the camera's right and up directions while leaving the eye fixed. It changes what the camera looks at. Shift-drag changes only its off-axis projection. Both use the existing anchor protection and follow the same spotlight projection. The modifier is fixed at pointer-down. Text and projected offset drags start at the resolved visual position, then convert the pointer displacement into a preferred normalized value. The runtime still clamps that value. A resize never writes the resulting correction to storage.

## Drafts, capture, and export

Hotspot drafts use `atlas.hotspot-composition-editor.v1` and the schema `{ version: 1, draft: { [instrumentId]: { [hotspotId]: { [profile]: composition } } } }`. Optional fields use the production schema. Merely activating, entering, or rotating the viewport creates no draft. Editing only a portrait description leaves its camera inherited. Edits are saved on completion with coalesced writes, and pending saves flush on navigation or page hide.

Native camera capture reads the live eye and target and applies the inverse Inspector overview rotation. It preserves any authored transition duration and does not include screen-space displacement. The existing hotspot camera fallback remains in effect when a draft lacks a camera. R removes the current hotspot profile draft and restores committed or inherited behavior.

The old development toolbar no longer offers hotspot authoring or camera capture. Its model and lighting diagnostics remain in the lab. For a known legacy draft on the expected model path, the workspace imports changed, validated exact-profile camera values for existing hotspot IDs. It leaves original storage in place and ignores legacy model-local anchor edits, renamed or unknown IDs, and invalid camera values. Once a version-1 workspace exists, discarded legacy entries are not imported again. A newer unknown storage version stays intact.

E copies authored fields for the current identity and profile. Shift+E merges local values into `hotspot-compositions.json`, preserving all committed instruments, hotspots, orientations, and fields. It exports neither anatomical coordinates nor resolved pixels. This illustrative fragment authors a portrait description alone.

```json
{
  "timpani": {
    "hotspot-1": {
      "portrait": {
        "description": { "position": [0.12, 0.68] }
      }
    }
  }
}
```

## Implementation and production boundary

| Files | Role |
| --- | --- |
| `App.tsx`, `ProductionExperience.tsx`, `ExploreScreen.tsx`, `explore-presentation.ts` | Development attachment and neutral navigation, Inspector, and preview contracts |
| `CalibrationExperience.tsx`, `InspectorCalibration.tsx`, `hotspot-gestures.ts`, `hotspot-workspace.ts`, `inspector-calibration.css` | Session, in-place editing, workspace storage, and read-only guides |
| `ProductionMap.tsx`, `contracts.ts`, `mount-production-map.ts`, `camera-calibration.ts` and its stylesheet | Register the existing Map adapter, suspend input in preview, and keep navigation actions available |
| `InstrumentModel.tsx`, `InstrumentInspector.tsx`, `part-focus.ts`, `inspector-session.ts`, `inspector-contract.ts` | Reuse the live orbit controller, preview a draft and describe its geometry through the existing camera and focus paths |
| `InstrumentDebugPanel.tsx` | Disconnect the old camera and hotspot authoring UI while retaining lab diagnostics |
| `tests/composition-browser.mjs`, `tests/hotspot-workspace.mjs` | Browser and workspace coverage |

The new editor is reached only through a statically gated Vite development import. Its workspace key, gesture binding, and guide styling are absent from production chunks. The production Inspector continues to consume committed definitions. Existing legacy hotspot draft support still resides in the generic hotspot store for the Stage 6.5.5 audit, although the active runtime no longer loads those drafts. No authored Map or Inspector values, anatomical files, correction tables, hotspot composition definitions, or model assets were changed by calibration tests.

## Calibration views

- [Map calibration](assets/stage-6.5.4c/map-calibration.webp)
- [Inspector overview calibration](assets/stage-6.5.4c/inspector-calibration.webp)
- [Landscape hotspot calibration](assets/stage-6.5.4c/hotspot-landscape-calibration.webp)
- [Portrait hotspot calibration](assets/stage-6.5.4c/hotspot-portrait-calibration.webp)

## Verification

- Chromium completed the Map → family → instrument → Inspector overview → hotspot → Map flow with a single activation. Tests exercised overview model and caption changes, hotspot orbit, zoom, focus target, projected offset, anatomy description dragging, preview, scoped reset, export, and reload. The portrait description-only edit preserved the landscape camera and left the portrait camera inherited.
- The published-model editor matrix covered Timpani head and pedal, Violin and Viola bow, Horn bell, Clarinet keys, Trombone mouthpiece, Cello bridge, and Pitched Percussions tone bars. Violin and Viola reference the same GLB path and retained separate drafts. The browser exercised cancellation without persistence. A standalone Inspector fixture exercised canonical capture on a legacy named anchor because the current published Violin GLB exposes its Bow through JSON.
- Camera basis regression tests retain the Stage 6.5.4B maximum repeated round-trip error of `3.55 × 10⁻¹⁵`. The workspace tests cover camera-only legacy migration, malformed values, unknown identities and profiles, independent instruments, export loading, and scoped reset. The browser reload test uses a nonzero authored overview rotation.
- Playback validation used a synthetic orchestra audio clock. Editing, previewing, reset, and export kept one audio context, the same running orchestra bed and transport, advancing position, and the full-orchestra lock. The standalone Inspector fixture also checked performance-video media intents. Tests used published instrument models through the repository's media proxy. Real orchestra listening and third-party video streaming were outside this validation.
- The overview model-position test passed mouse and emulated touch drag, fixed caption and model scale, save and reload, and the new center shortcut. The actual production bundle passed Timpani pedal and head, Cello, and Pitched Percussions close-up checks, including Escape, touch, miniature return, and synthetic playback. Pressing C in those production views did not activate an editor.
- Native Safari activated C in the Inspector, followed the selected Timpani pedal into hotspot calibration, suspended its guides and gestures with P, and restored Inspector calibration after Escape. The Safari UI check blocked recording requests.
- Production build, module boundaries, hotspot and Inspector composition tests, Map composition tests, and listening runtime tests passed. Lint reports existing warnings. The full listening suite still stops at the missing local `beethoven-7th-2nd_legacy.json` activity fixture. Physical touch devices and comparative GPU profiling were outside this validation.
