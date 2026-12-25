# Stage 6.5.4B — Adaptive hotspot compositions

The Inspector resolves camera pose, projected offset, and anatomy description placement through the existing focus timeline. The WebGL canvas, model pivot, hotspot attachment data, shared playback transport, and spotlight treatment use the Stage 6.5.4A implementation.

## Authored data and resolution

[Hotspot compositions](../src/modules/instrument-inspector/composition/hotspot-compositions.json) are keyed by instrument ID, hotspot ID, and `landscape` or `portrait`. Each orientation can supply these fields independently.

| Field | Authored value |
| --- | --- |
| `camera` | `{ position: [x,y,z], target: [x,y,z], duration? }` in the legacy Inspector scene basis |
| `position` | `[x,y]` in −1 to 1, expressed as fractions of the symmetrical model frame with positive axes pointing right and down |
| `description.position` | `[x,y]` in 0 to 1, measured from the top-left of the safe description frame |

Camera precedence is the matching in-memory override, the authored view for the requested profile, the exact legacy view for that profile, the authored view for the other profile, the original legacy fallback, and finally automatic focus. An opposite-orientation camera never supersedes an exact legacy camera for the requested orientation. Position and description resolve independently for the requested profile, then default to zero displacement and the existing lower-left description placement respectively.

All 40 JSON-defined hotspots across 17 instruments have one migrated landscape camera. Their numeric pose values were copied verbatim, including optional transition durations where supplied. The source definitions contain zero authored portrait views, so no portrait camera was fabricated. The eight named anchor presets retain their existing legacy lookup because their definitions are keyed by the GLB node name. No recognized authored hotspot currently needs the automatic fallback. That path remains available for markers with no camera preset. The existing debug editor can still preview its legacy drafts, while the new file is authoritative for production close-up art direction. No anatomical hotspot JSON, anchor label or correction table, model asset, or Map or overview composition file changed.

## Camera basis and placement

The overview's existing rotation delta converts canonical camera position and target into the currently posed model basis. Its inverse converts runtime vectors back for capture. The conversion preserves duration and leaves scale, translation, and the model pivot out of the rotation operation. A focus session keeps the model's existing basis when the viewport rotates and selects the new profile's camera in that basis. A return to the same viewport and profile therefore restores the same resolved close-up for the same basis.

The model offset reuses the actual symmetrical Inspector model frame and the measured playback reservation. An unshifted projection of the selected anchor at the destination camera determines the permitted displacement. The existing Three.js view offset applies the result, preserving camera angle, distance, target, FOV, and perspective scale. This solves for the attachment point alone. The instrument and spotlight may extend beyond the viewport. An anchor behind the camera or occluded by the authored pose cannot be made visible with translation alone. The current anatomical data describes a point, so it cannot protect an entire detail's extent.

The anatomy block uses the Inspector's safe frame, playback height, and an edge margin. Its proposed top-left anchor is clamped as a whole against its measured width and height. Existing typography and text shadow remain in place. A resize observer updates authored description placement when text wraps or its height changes. The default description stays in its Stage 6.5.4A position. Preferred values remain in authored coordinates and the runtime resolves corrections in CSS pixels.

Within a profile, resize recomputes the reference frame and position correction while retaining the camera pose. The existing timeline consumes the latest shift endpoint during entry. A profile change resolves the new camera and keeps the entry fade when it is still in flight. The spotlight remains centered on the live projected anatomical anchor, with the original circular radius of `0.62 × min(viewport width, viewport height)`. Camera or offset changes never overwrite the authored data.

Dismissal retains the existing restoration policy. A composed Inspector overview restores its authored pose, scale, and position. The legacy view without a composed overview restores the pre-focus camera pose and uses its current frame shift. The caption and miniature fade through the existing shell choreography.

## Stage 6.5.4C runtime handoff

The public Inspector types expose `HotspotComposition`, `InspectorHotspotGeometry`, and the optional `InspectorLayout.hotspotPreview` override keyed by hotspot ID and profile. Supplying camera, offset, or description fields updates them independently. `InspectorHandle.getGeometry().hotspot` reports the active identity and composition, viewport and model frame, canonical and runtime camera vectors, projected anchor, preferred and resolved pixel offset, measured description bounds, authored description placement when applicable, and spotlight center and radius. `overview.ts` provides the forward and inverse camera conversions used by that boundary.

The combined gzip size of the Inspector entry and model chunks is 52.29 kB, compared with 49.57 kB in Stage 6.5.4A. Lifecycle ownership stays with the current renderer, GSAP timeline, and render invalidation. The destination projection uses one reusable camera for geometry calculations, without rendering a second scene. Description measurements run on placement changes or resize. The render loop calculates the spotlight as before and retains its latest coordinates for on-demand diagnostics. There is no new runtime storage or editor integration.

## Files

| Files | Purpose |
| --- | --- |
| `composition/hotspot-compositions.json`, `composition/hotspot-compositions.ts` | Migrated poses, schema validation, and orientation and compatibility precedence |
| `composition/hotspot-placement.ts`, `composition/overview.ts` | Reversible camera conversion and bounded point and description placement |
| `content/anatomy-camera.ts` | Separate exact-profile lookup from legacy fallback lookup while keeping the preset values intact |
| `scene/part-focus.ts`, `rendering/InstrumentModel.tsx`, `instrument-explore.css` | Apply the resolved destination, maintain resize and spotlight behavior, and place the anatomy block |
| `inspector-contract.ts`, `index.ts` | In-memory preview and read-only geometry for the next stage |
| `tests/hotspot-composition.mjs`, `tests/composition-browser.mjs`, `tests/fixtures/instrument-inspector.js` | Migration, round trip, independence, resize, interaction, playback, and idle regression checks |

## Before and after

| Published model and viewport | Stage 6.5.4A | Stage 6.5.4B |
| --- | --- | --- |
| Timpani pedal, 1440 × 900 | [Before](assets/stage-6.5.4b/timpani-pedal-before.webp) | [After](assets/stage-6.5.4b/timpani-pedal-after.webp) |
| Timpani drumhead, 390 × 844 | [Before](assets/stage-6.5.4b/timpani-head-before.webp) | [After](assets/stage-6.5.4b/timpani-head-after.webp) |
| Violin bow, 1024 × 768 | [Before](assets/stage-6.5.4b/violin-bow-before.webp) | [After](assets/stage-6.5.4b/violin-bow-after.webp) |

A regional RGB comparison of the PNG captures covered the upper 72% of each viewport. Timpani pedal and Violin bow matched exactly. The Timpani drumhead's mean absolute channel difference was 0.000013 on the 0–255 scale, with a maximum difference of one channel level. The saved canonical cameras matched the legacy presets exactly. Stage 6.5.4A did not expose a live camera snapshot, so the baseline comparison combines the original preset and basis conversion with the captured raster.

## Temporary composition examples

These overrides ran through the public Inspector layout input on the published Timpani model. They were kept in the browser fixture.

- The landscape example translates the projected composition by `[0.10, -0.08]` of the symmetrical frame while retaining the authored camera. Its note uses `[0.56, 0.64]`. [Landscape offset](assets/stage-6.5.4b/temporary-landscape-offset.webp)
- Moving only the description to `[0.08, 0.10]` left the model bounds and spotlight unchanged. [Landscape description](assets/stage-6.5.4b/temporary-landscape-description.webp)
- A temporary portrait override increases the camera-to-target distance by 15%, applies the offset `[-0.06, 0.12]`, and anchors the description at `[0.07, 0.83]` before safe clamping. [Portrait composition](assets/stage-6.5.4b/temporary-portrait.webp)

## Verification

- The camera tests compared all 40 migrated entries with the original orientation lookup and exercised the exact legacy fallback and automatic focus. Across three overview rotations, different scales and offsets, and 100 repeated round trips per case, the maximum camera-coordinate error was `3.55 × 10⁻¹⁵`.
- The published Timpani fixture tested orbit angle at constant distance, zoom at constant angle, focus target, horizontal and vertical offsets, independent description placement, profile switching, and overview restoration. It recorded zero additional WebGL draws during a 300 ms idle sample after settling, and the same model instance stayed mounted. The standalone Inspector regression fixture passed performance media intents and teardown checks.
- The production Chromium matrix exercised all 13 requested viewport sizes, including Contrabass and Pitched Percussions. It covered both transition directions, orientation changes during focus, emulated touch, Escape, accessible return, an interrupted repeat entry, and return to the Orchestra Map.
- Native Safari opened the published Timpani pedal, applied independent model and note offsets with the same camera pose, tracked the projected anchor, and restored the overview on dismissal.
- No technique audio requests appeared during focus. The Cello scenario used a synthetic audio clock and verified one audio context, the same running orchestra bed and transport, advancing position, and the preserved full-orchestra lock. The published models were served through the local media proxy. Real orchestra listening, video streaming, physical mobile devices, and comparative GPU frame-time profiling were outside this validation.
- Production build, migration tests, Inspector and Map composition checks, listening runtime, module boundary checks, and lint passed. Lint reported existing warnings. The full listening suite still stops at the missing local `beethoven-7th-2nd_legacy.json` activity fixture.
