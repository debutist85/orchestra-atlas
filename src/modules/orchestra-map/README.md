# Orchestra Map

[The public entry](index.ts) exports the production React map, the canonical selection interface, and the ensemble controller. The same renderer runs at `/?standalone-map` in development. A host can provide viewport constraints, an Explore adapter and an activity source. The standalone map does not start audio.

- [Navigation](navigation) owns hierarchical selection, hit regions and route path helpers. Browser history is coordinated by the application.
- [Rendering](rendering) owns the Three.js scene, camera motion and render scheduling.
- [Composition](composition) owns production framing and [authored compositions](composition/compositions.json). The map still owns its caption, pin action and ensemble UI.
- [Illustrations](illustrations) owns placement, runtime variant selection and the decoded image cache.
- [Activity visualization](activity-visualization) adapts the audible timeline to the map's brightness response.
- [Diagnostics](diagnostics) contains calibration, hit-region visualization and performance recording.

The editor also uses the [legacy composition preview](legacy/README.md) and its separate [art-direction definitions](art-direction/definitions.json). The [map specification](../../../specs/orchestra-map.md) describes production interactions and development key commands.
