# Stage 6.5.4A — Simplified Inspector hotspots

A hotspot opens a 3D close-up with a spotlight, an anatomy title and description, and the shared playback transport. Clicking or tapping the canvas returns to the Inspector overview, even over the model. The canvas gesture handler rejects drags and multi-touch gestures. Escape dismisses the close-up, including when keyboard focus is on the transport. An accessible return button is revealed on keyboard focus, and focus returns to the originating marker when the overview settles.

## Anatomical data and legacy calibration

- `content/hotspots/*.json` holds stable IDs, model-local attachment positions, labels, descriptions, and optional per-orientation camera views. The runtime transforms the existing model-local anchors through the model hierarchy. Legacy GLB anchors and the correction table in `content/instrument-anatomy.ts` still resolve through the same marker path.
- `content/anatomy-camera.ts` holds fallback presets for legacy named anchors. Both sources use `{ position: [x,y,z], target: [x,y,z], duration? }` in the legacy Inspector scene basis. The current overview converts authored poses into its model transform. Portrait falls back to landscape when necessary. Without a preset, the camera retains its approach direction and moves toward the anchor at the existing close-up distance.
- The existing development Inspector opens its legacy debug toolbar with `?debug=true`. **Copy camera preset** exports the current position and target. The hotspot editor offers **Capture view**, **Preview**, and JSON export for per-orientation camera views. `content/hotspot-store.ts` uses `orchestra-atlas:hotspot-draft:<instrumentId>:<modelPath>` for development drafts. The authored data and model assets have no changes in this checkpoint.
- For Stage 6.5.4B, seed the new composition layer from existing presets by stable instrument and hotspot IDs, retain the legacy basis conversion at the runtime boundary, and keep description placement independent. The legacy toolbar reads the live scene vectors. Apply the inverse overview rotation when recording a new pose into a field that will be interpreted in the legacy basis. Preserve portrait and landscape values where authored and retain the runtime fallback for missing values.

## Camera and presentation

`scene/part-focus.ts` retains the GSAP camera and view-shift tween and projects the selected model anchor through the live camera onto the Inspector viewport. The circular CSS gradient has a radius of `0.62 × min(viewport width, viewport height)` in CSS pixels. Its transparent core and soft edge darken the surrounding geometry. The projection is refreshed on render and resize.

The same GSAP progress fades overview controls during the first 40% of entry and reveals the note after 48%. Dismissal reverses the opacity sequence, and overview input stays gated until the return settles. The anatomy note is positioned relative to the viewport and playback reservation. A localized text shadow helps preserve legibility on the Timpani head.

| Files | Role |
| --- | --- |
| `rendering/InstrumentModel.tsx`, `scene/part-focus.ts`, `config.ts`, `instrument-explore.css` | Anchor projection, existing camera timeline, independent anatomy note, and gesture dismissal |
| `InstrumentExplore.tsx`, `InstrumentInspector.tsx`, `anatomy/anatomy-store.ts`, `inspector-session.ts`, `inspector-contract.ts` | Carry focus progress to the shell and retain anatomy selection and performance state |
| `app/ProductionExperience.tsx`, `app/transitions/ExploreScreen.tsx`, `explore-presentation.ts`, `explore-screen.css`, `production-transport.css`, `InstrumentCaption.tsx` | Fade and suspend the caption and miniature while retaining shell ownership of map navigation and playback |
| `media/DemonstrationStage.tsx` | Removed unused technique panel. Historical source is available in Git |
| `tests/composition-browser.mjs`, `tests/anatomy-store.mjs` | Browser and state checks for simplified focus |

The production Inspector no longer imports the radial layout, technique action data or node-audio controller. Technique metadata, recordings and reusable source remain available. The overview performance entry, embed, and shell media intent policy remain in use. The hotspot transition uses the existing animation and render scheduling, with React updates on selection and transition boundaries.

## Visual comparison

| Close-up | Before | After |
| --- | --- | --- |
| Timpani pedal, 1440 × 900 | [Before](assets/stage-6.5.4a/timpani-pedal-before.webp) | [After](assets/stage-6.5.4a/timpani-pedal-after.webp) |
| Timpani head, 390 × 844 | [Before](assets/stage-6.5.4a/timpani-head-before.webp) | [After](assets/stage-6.5.4a/timpani-head-after.webp) |
| Violin bow, 1024 × 768 | [Before](assets/stage-6.5.4a/violin-bow-before.webp) | [After](assets/stage-6.5.4a/violin-bow-after.webp) |

## Verification

- Chromium with the production build and published model assets served through the local media proxy covered Timpani pedal and head, Violin bow, Horn bell, Clarinet keys, Trombone mouthpiece, Cello bridge, and Pitched Percussions tone bars. The three capture pairs use the same viewport dimensions before and after. The tests checked the caption fade, miniature input, note bounds, circular gradient sizing, viewport rotation during focus, mouse, emulated touch, Escape, and return-button dismissal, and recovery from an interrupted repeat focus before using the miniature to return to the map.
- Native desktop Safari opened Timpani Pedal, exposed the anatomy text and return button in the accessibility tree, and restored the overview with Escape.
- Resource timing recorded no new audio-file requests during hotspot selection. Cello playback with synthetic audio verified the same transport and audio context, an uninterrupted orchestra bed, continuous playback position, and persistence of the full-orchestra lock. The standalone Inspector fixture verified overview performance media start and end intents and renderer idling. Its first run recorded one extra settling draw during the idle check, and the rerun passed.
- The production build, Inspector state and composition checks, map composition checks, listening-runtime tests, module boundaries, and lint passed. Lint reported existing warnings. The full listening suite stopped at the missing local `beethoven-7th-2nd_legacy.json` activity fixture. The production chunks contained no technique media intent strings, selected-action state, or sampled technique IDs. The existing hotspot draft-storage key remains bundled. The combined gzip size of the Inspector entry and model chunks went from 53.81 kB at `daf29c6` to 49.57 kB.
- The browser checks did not play a real recording or open a third-party video stream. Touch testing used desktop emulation. Physical devices and comparative CPU and GPU profiling were outside this validation.
