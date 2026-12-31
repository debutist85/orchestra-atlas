# Stage 6.6D.4 · Ensemble scroll overflow indicators

The entries viewport has two stationary fades. Portrait uses the left and right edges. Landscape uses the top and bottom. Each fade runs linearly from transparent to 85% black over 40 CSS px. Visibility uses a 150 ms linear opacity transition, with immediate updates under reduced motion.

A passive scroll listener reads the list's actual scroll position, client extent and total scroll extent. It clamps elastic overscroll and uses a 1 CSS px tolerance. A resize observer and the existing membership, transition and visibility lifecycle refresh viewport geometry as needed. This also accounts for native scrolling, coordinated reveal, family replacement and Clear. Scroll updates write only the attributes whose overflow flags changed and perform no entry or SVG measurements.

The indicators and ensemble transformation overlay share the panel's stacking context. The fades sit above list content and moving seats and are clipped to the entries viewport. Tutti and Clear are outside that rectangle. The body-level removal preview retains its existing positioning and appears above the panel. The indicator layer is inert and accessibility-hidden. The existing GSAP timeline drives redistribution and reveal. The CSS opacity transition handles the fades.

## Production calibration

The matched Chromium captures use the production Map at 83 px vertical scroll in landscape and 49 px horizontal scroll in portrait. The 85% fade visibly softens the clipped nodes and labels while retaining a faint edge cue. At 95% and 100%, edge content disappears sooner against the dark background. The retained setting is 85%.

| Orientation | Previous 20% at 24 px | 85% at 40 px | 95% at 40 px | 100% at 40 px |
|---|---|---|---|---|
| Landscape | [Before](../reports/ensemble-interface/stage-6.6d.4-calibration/landscape-before.png) | [Selected](../reports/ensemble-interface/stage-6.6d.4-calibration/landscape-85.png) | [95%](../reports/ensemble-interface/stage-6.6d.4-calibration/landscape-95.png) | [100%](../reports/ensemble-interface/stage-6.6d.4-calibration/landscape-100.png) |
| Portrait | [Before](../reports/ensemble-interface/stage-6.6d.4-calibration/portrait-before.png) | [Selected](../reports/ensemble-interface/stage-6.6d.4-calibration/portrait-85.png) | [95%](../reports/ensemble-interface/stage-6.6d.4-calibration/portrait-95.png) | [100%](../reports/ensemble-interface/stage-6.6d.4-calibration/portrait-100.png) |

The gradient spans the full cross-axis dimension of the production entries viewport, including nodes and labels. The controls did not darken in the matched comparisons. A frozen production consolidation verified that the fade composites above the temporary family layer. [Unshaded diagnostic](../reports/ensemble-interface/stage-6.6d.4-calibration/production-family-unshaded.png) · [85% fade](../reports/ensemble-interface/stage-6.6d.4-calibration/production-family-85.png).

## Original edge-state captures

| Orientation | Beginning | Middle | End |
|---|---|---|---|
| Landscape | [Beginning](../reports/ensemble-interface/stage-6.6d.4/landscape-beginning.png) | [Middle](../reports/ensemble-interface/stage-6.6d.4/landscape-middle.png) | [End](../reports/ensemble-interface/stage-6.6d.4/landscape-end.png) |
| Portrait | [Beginning](../reports/ensemble-interface/stage-6.6d.4/portrait-beginning.png) | [Middle](../reports/ensemble-interface/stage-6.6d.4/portrait-middle.png) | [End](../reports/ensemble-interface/stage-6.6d.4/portrait-end.png) |

The standalone panel fixture captures the edges against the dark Map background. The fade is easiest to see where a light or label crosses its edge.

## Verification

- Chromium checked empty and fitting lists, leading and trailing states, automatic reveal, orientation, positioning, controls and layer ordering. Spatial and reveal tests exercised family consolidation, expansion and Clear. The gesture suite covered native-axis scrolling, tap and directional removal.
- The Map tests, module boundaries, production isolation and production build passed.
- Native Safari confirmed empty and fitting lists, all three scroll positions, and resolved opacity in both orientations. In the production panel fixture, the trailing fade returned after Inspector exit at the same scroll position. Unmount left zero indicator layers.
- The full npm test command stopped at the pre-existing missing beethoven-7th-2nd_legacy.json fixture.
