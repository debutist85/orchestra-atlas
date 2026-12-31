# Stage 10B.1 · Musical Bloom and Hover Feedback

See the [illumination refinement](musical-illumination.md) for the current core and bloom settings, and the [hover corona checkpoint](map-hover-corona.md) for the refined white hover treatment.

## Rendering audit and implementation

The Map already draws instanced colored discs, extracts an HDR source into an existing target, and composites cached bloom behind the discs. The former activity shader added an expanding white corona to both the visible disc pass and the HDR source. Hover shared brightness and bloom controls with the decorative idle highlight. This made the activity ring and hover visually compete.

Musical activity now changes the colored HDR emission around the core. Resting nodes keep a compact halo. Navigation continues to set base brightness and opacity, so dimmed groups attenuate bloom as well as the core. Hover uses its own instanced attribute and visible-pass outline. Its width is derived in screen space, and the renderer accounts for the active pixel ratio. The outline stays out of the HDR source and its cache keys. Decorative idle and loading feedback use their existing paths. The implementation uses the same meshes, render targets, bloom passes, camera transforms, hit regions, and activity clock.

The visual response reuses the gate-aware intensity, onset accents, and existing attack and release envelope. The curve exponent is 0.8, and the maximum musical bloom contribution is 0.14 above the resting setting of 0.10. The outline starts at 1 CSS px, 48% opacity, and an 85 ms transition. Reduced motion retains the existing suppression of musical animation and switches hover feedback immediately. The committed-mix eligibility work remains scheduled for Stage 10B.2.

## Calibration

The existing development Orb study at `/dev/liquid-orb` exposes resting bloom, maximum musical contribution, blur radius and threshold, the response curve, and outline opacity, width, and timing. Manual intensity and the existing recording-profile input support rest, quiet, medium, and loud comparisons. The hover toggle also works with Playing, Selected, and Dimmed. Production reads the settled defaults from the shared configuration. Production isolation checks cover the development study.

## Visual and interaction checks

The comparison uses identical synthetic instrument activity, framing, and viewports. Chromium verified distinguishable blooms at Orchestra and Strings depth, solid Cello cores at landscape and portrait sizes, and additive hover feedback during playback and pause. Pointer exit and touch cleared the outline. Native Safari reproduced the colored Cello halo, showed a thin outline over it, and recovered the portrait layout after rotation.

| View | Before | After |
| --- | --- | --- |
| Orchestra | [Before](../reports/map-illumination/stage-10b.1/before/orchestra.png) | [After](../reports/map-illumination/stage-10b.1/after/orchestra.png) |
| Strings | [Before](../reports/map-illumination/stage-10b.1/before/strings.png) | [After](../reports/map-illumination/stage-10b.1/after/strings.png) |
| Cello | [Before](../reports/map-illumination/stage-10b.1/before/cello.png) | [After](../reports/map-illumination/stage-10b.1/after/cello.png) |
| Cello in portrait | [Before](../reports/map-illumination/stage-10b.1/before/cello-portrait.png) | [After](../reports/map-illumination/stage-10b.1/after/cello-portrait.png) |

[Chromium hover during activity](../reports/map-illumination/stage-10b.1/after/cello-hover-playing.png) · [Chromium hover while paused](../reports/map-illumination/stage-10b.1/after/cello-hover-paused.png) · [Safari hover](../reports/map-illumination/stage-10b.1/after/safari-cello-hover.png). Screenshot files are generated locally under the ignored `reports/` directory.

## Performance and validation

The GPU regression measured 16 draw calls in the fixture overview and 19 for the selected foreground case both before and after the change. Musical activity and hover together still took 19. Hover-only updates left the bloom input buffer version unchanged. The cache therefore reuses the blurred source while its other inputs are stable.

The software-rendered Chromium runs sampled activity in approximately 650 ms navigation windows and 600 ms settled windows. Counts were low and varied by view, so these runs establish continued sampling and rendering behavior rather than a hardware frame-rate improvement. Both paused runs recorded zero samples over 400 ms with decorative motion held. The code reuses the existing RAF and adds no timers, frame-rate React state, or render targets. [Baseline counts](../reports/map-illumination/stage-10b.1/before/measurements.json) · [Updated counts](../reports/map-illumination/stage-10b.1/after/measurements.json).

| View | Navigation-window samples, before → after | Settled-window samples, before → after |
| --- | ---: | ---: |
| Orchestra | 5 → 6 | 4 → 4 |
| Strings | 3 → 3 | 5 → 5 |
| Cello | 3 → 4 | 3 → 1 |
| Cello portrait | 3 → 2 | 12 → 12 |

The built Map scene chunk was 140.39 kB before and 140.72 kB after. Gzip output was 43.46 kB before and 43.40 kB after.

The build, Map material and activity tests, composition checks, module boundaries, production isolation, and Chromium GPU and calibration checks passed. Chromium synthetic playback also passed navigation, Tutti and ensemble changes, Inspector return, pause, seek, resume, playback end, and teardown. The standard suite still stops at the existing missing `beethoven-7th-2nd_legacy.json` activity fixture. Lint reports existing warnings.

Browser recordings used synthetic activity and silent or mocked playback. Published-recording listening, hardware frame-time profiling, and physical mobile devices remain unverified.

## Main files

- [Instanced node material](../src/modules/orchestra-map/rendering/liquid-node-material.ts), [shader](../src/modules/orchestra-map/activity-visualization/shader.ts), [appearance defaults](../src/modules/orchestra-map/activity-visualization/config.ts), and [Map scene](../src/modules/orchestra-map/rendering/OrchestraScene.ts)
- [Dev controls](../src/dev/liquid-orb-study/LiquidOrb.tsx), [Orb preview](../src/dev/liquid-orb-study/OrbPreview.tsx), and [Map specification](../specs/orchestra-map.md)
- [Material regression](../tests/liquid-constellation.mjs), [GPU pixel regression](../tests/node-layering-browser.mjs), and [browser checks](../tests/composition-browser.mjs)
