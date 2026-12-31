# Stage 6.6D · Personal Ensemble spatial transformations

## D.1 · Layout and autoscroll

The panel now measures the old DOM in React's before-update snapshot and measures the committed DOM once in its layout lifecycle. The controller, persistence and listening policy operate at their existing synchronous entry points. The existing derived order determines the destination. A consolidated family occupies its earliest constituent slot, unrelated entries keep their order, and expansion uses consecutive members in canonical order.

The coordinator uses one GSAP timeline for survivor FLIP transforms, subtle opacity on new entries and the scroll offset. Clear uses a clipped copy of the outgoing presentation and leaves Tutti in place. Directional removal keeps its existing pointer-following overlay and successful-release fade. The spatial overlay excludes a source already owned by a removal gesture.

Reveal calculates a destination in the committed scroll layout. A visible block stays in place. An offscreen block that fits uses the minimum scroll needed. An oversized block aligns its leading edge, subject to the scroll range. The previous standalone failure occurred in portrait where a roughly 90 px row could not fit in the 80 px viewport. The reveal regression now checks leading-edge alignment in that case as well as complete visibility when the row fits. Pointer, wheel and keyboard input can interrupt the automatic tween. A pointer press holds the moving target in place until the click or removal preview takes over. Layout changes cancel coordinates that are no longer valid.

Chromium passed reveal, Clear, insertion and removal, expansion blocks, and interrupted scrolling in both orientations. The directional gesture regression passed across its ten viewports. D.1 is implemented in EnsembleLayout.tsx, ensemble-layout.ts and ensemble-overlay.ts.

## D.2 · Seat trajectories

The cached geometry already carried the canonical seat ID. Miniature SVG cores now expose that ID and instrument group. The coordinator uses the SVG screen matrix to convert SVG positions and radii to CSS pixels with the same viewBox alignment as the source. It matches seats by ID and subtracts the scroll delta from the destination in the same interval as entry redistribution.

A temporary pointer-inert, accessibility-hidden overlay is clipped to the scroll viewport. The fixed controls sit outside it. Existing musicians move directly from their separate origins. The final instrument appears at its destination. On expansion, removed musicians fade near their origin and the others travel to the individual miniatures. The old labels leave early and destination labels arrive near the end. Destination SVGs stay hidden until handoff. A conservative bounds check can skip paths whose complete swept halo lies outside the viewport.

| Interval | Timing |
|---|---:|
| Outgoing label fade | 0–150 ms |
| Seat movement, surrounding entry transforms and scroll | 50–550 ms |
| Destination labels | 400–600 ms |

Chromium passed non-adjacent consolidation and expansion, DOM order, duplicate-seat prevention, viewport clipping, gradient resolution and cleanup in both orientations. The 8-seat Brass transformation mounted 41 SVG descendants. Browser fixtures and the deterministic seat/reveal tests cover correspondence, projection, clipping and layout. The implementation is in ensemble-family-motion.ts and the ensemble miniature markup.

| Scenario | Before | During | After |
|---|---|---|---|
| Landscape consolidation | [Before](../reports/ensemble-interface/stage-6.6d/landscape-consolidation-before.png) | [During](../reports/ensemble-interface/stage-6.6d/landscape-consolidation-during.png) | [After](../reports/ensemble-interface/stage-6.6d/landscape-consolidation-after.png) |
| Landscape expansion | [Before](../reports/ensemble-interface/stage-6.6d/landscape-expansion-before.png) | [During](../reports/ensemble-interface/stage-6.6d/landscape-expansion-during.png) | [After](../reports/ensemble-interface/stage-6.6d/landscape-expansion-after.png) |
| Portrait consolidation | [Before](../reports/ensemble-interface/stage-6.6d/portrait-consolidation-before.png) | [During](../reports/ensemble-interface/stage-6.6d/portrait-consolidation-during.png) | [After](../reports/ensemble-interface/stage-6.6d/portrait-consolidation-after.png) |
| Portrait expansion | [Before](../reports/ensemble-interface/stage-6.6d/portrait-expansion-before.png) | [During](../reports/ensemble-interface/stage-6.6d/portrait-expansion-during.png) | [After](../reports/ensemble-interface/stage-6.6d/portrait-expansion-after.png) |

## D.3 · Illumination and interruption

The temporary and destination SVGs subscribe to the same scalar envelope for each instrument. The presenter immediately reapplies the last written values on registration, then continues taking the existing Map frame at its existing cadence. Illumination paint keeps its approximately 30 Hz ceiling and shared gradient palette. Temporary motion uses a single GSAP progress value. No animation frame measures DOM layout, rebuilds SVG, reads audio again, or schedules React work.

Transactions supersede earlier timelines. The snapshot takes current survivor positions and reuses in-flight seat positions when their IDs correspond to the next family transformation. If a rapid change has no family trajectory to retarget, the old family presentation settles into the committed layout. Clear freezes the visible layer and fades it with the current entries. Handoff to Inspector cancels a temporary overlay and suspends the presenter. On return the first Map frame resynchronizes visible miniatures. Reduced motion commits layout immediately, including direct reveal when necessary.

Chromium verified illuminated moving Viola seats at the same alpha as the concealed destination and passed pause, seek, resume, completion and Clear. Native Safari verified 33 moving seats in a Strings transition in compact landscape and in portrait. During compact-landscape Inspector entry the layer was disposed while the panel handoff started. The hidden panel recorded zero Map reads in a settled 500 ms window. Returning restored current illumination and left no layer. Clear during the portrait transition left zero entries and zero temporary layers.

### Native Safari measurements

These are single short windows on the synthetic Web Audio fixture. Rect reads are scoped to the entries list. The illumination-write count tracks temporary halo opacity attributes, separate from GSAP position writes. The baseline uses the same SVGs and live transport with stationary layout.

| Window | Browser frames | Map pulls | React commits | Entry rect reads | SVG matrix reads | Temporary halo writes |
|---|---:|---:|---:|---:|---:|---:|
| Stationary, 667 ms | 40 | 19 | 8 | 0 | 0 | 0 |
| Strings expansion, 664 ms | 40 | 17 | 9 | 20 | 4 | 40 |
| Strings consolidation, 650 ms | 39 | 19 | 8 | 20 | 4 | 32 |

Moving Cello halo opacity ranged from 0.30 to 0.72 during expansion and 0.21 to 0.88 during consolidation. Each sampled value matched its hidden destination. Temporary elements were cleaned up after each window. The ProductionExperience chunk increased from 94.13 kB to 97.02 kB gzip. Frame-rate and GPU behavior on lower-powered devices remain unmeasured.

### Verification limits

The focused presenter and seat tests, Map suite, module boundaries, production isolation and production build passed. The full npm test command stops at the pre-existing missing beethoven-7th-2nd_legacy.json fixture. The recording chunks and manifest were unavailable locally. Browser listening checks used synthetic audio and activity. The snapshots use a standalone panel fixture to isolate the spatial movements.

D.3 shares data through miniature-illumination.ts and the existing ProductionMap and mount-production-map handoff. The browser checks are in tests/composition-browser.mjs and the deterministic checks are in tests/ensemble-spatial.mjs and tests/ensemble-illumination.mjs.
