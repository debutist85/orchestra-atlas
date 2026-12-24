# Stage 1 · Shared domain and application shell

This checkpoint implements the first stage of the [roadmap](modular-refactoring-roadmap.md). The [Stage 0 audit](modular-architecture-audit.md) remains the reference for the target design and historical findings.

## Ownership and entry points

- [Shared domain](../src/domain/orchestra.ts) owns the instrument ID type, family definitions, default display names, canonical membership, semantic selection and viewport rectangle type. The map configuration reads those names and still owns the rendering sections and seat-group definitions. Its legacy catalog enriches the semantic identifiers with rendering data for existing map/editor consumers. Route parsing, navigation validation, Inspector content and audio lookup use the domain catalog. Route aliases, asset paths, model credits and stem identifiers keep their existing representations.
- [App](../src/app/App.tsx) acts as the composition root. It injects the production route connector from [the shell route module](../src/app/navigation-route.ts) into the [production map entry point](../src/features/orchestra-map/production/index.ts). The connector owns URL reads/writes, history direction, popstate, Explore intent and Escape during the handoff. The map still validates canonical selection through the existing navigation store. Its view contract receives selection, a pre-selection hook for calibration and diagnostics, and presentation intent including instant entry and focus restoration. The connector returns its own cleanup. Production still connects after the scene loads, while the preview connector preserves eager URL normalization.
- [Audio entry point](../src/features/listening/index.ts) exposes the existing engine factory and shared instance. The preview uses it to connect listening and to read activity from the authoritative clock. The current connector still uses the playback, load, navigation and lock stores. Audio scheduling and profile semantics are unchanged.
- [Inspector entry point](../src/features/instrument-explorer/inspector.ts) exposes the existing lazy `InstrumentExplore` adapter with instrument content, model-load intent, and readiness/error callbacks. The current anatomy, hotspot, view layout and media coordination stay with existing adapters. The lower-level generic Inspector already exposes an independent API in [model-inspector](../src/lib/model-inspector/README.md).

```mermaid
flowchart TD
  App["App composition root"] --> Route["Shell route connector"]
  App --> Map["Production Map entry"]
  Map -->|"scoped view callbacks"| Route
  Route --> Nav["Canonical navigation and experience stores"]
  Map --> Scene["Map scene, captions, illustrations and transition"]
  Map --> Screen["ExploreScreen compatibility adapter"]
  Screen --> Inspector["Inspector entry"]
  Preview["Composition preview"] --> Route
  Preview --> Audio["Audio entry"]
  Audio -->|"existing selection and lock policy"| Nav
  Nav --> Domain["Data-only orchestra domain"]
  Scene --> Domain
  Inspector --> Domain
  Audio --> Domain
```

## Compatibility and next stage

- Existing store route imports resolve via a compatibility re-export. The authoritative navigation and experience stores remain the same instances. Production route and preview route retain their distinct write/initialization policies, sharing route interpretation and URL helpers. No new state framework is involved.
- The production map still retains the presented Explorer and drives the existing transition and focus restoration. The route connector provides lifecycle callbacks while the view owns timing and DOM. Move cross-module choreography and shared overlay visibility to the shell when Stage 8 adds the coordinated handoff.
- The scene already accepts a nullable frame-pulled activity reader through `setActivitySource`; the preview binds it through `connectMapActivity`. Stages 3–4 should adapt this seam for audible position, excerpt and epoch, status, readiness/fallback, intensity, gates and onsets, and wake notifications. Use reusable sample storage and preserve the existing one-time visual lead. The production map remains disconnected from audio in Stage 1.
- The Inspector experience store and shared layout are compatibility dependencies. Stage 5 should scope these to the viewer session and lift media arbitration to the shell. Stage 6 should handle the persistent caption and overlays.
- Stage 2 should start with the production map mounting and disposal boundary and a single map-owned ensemble controller. Keep protected framing, authored JSON, illustration pipelines, calibration and render scheduling inside the map. Validate geometry/visual parity before moving presentation components.

## Verification

- Before and after checks reproduced the local-versus-generated R2 violin artwork expectation in `tests/listening-state.mjs:80` and the virtual frame/footer assertion in `tests/atlas-composition.mjs:146`. Neither assertion was changed. Listening runtime, map and spatial suites passed. Vite's sandbox websocket warning did not prevent those checks from running.
- Production build and lint passed, with existing warnings. Focused checks passed for semantic catalog parity, path/alias parsing, history direction and Explore URL projection. The additional experience check stopped at the pre-existing expectation that Timpani has no camera preset; the existing preset is still present.
- The targeted Chrome production regression passed Explore entry/return, portrait resize, focus, history Back, reduced motion and a direct Explore link. The broader preview browser suite reached the composition editor and failed while trying to settle Horn at 1024 × 768. Its baseline status is unverified. Device-specific Safari rendering and the remaining dev tool interactions were not exercised in this stage.
- A static relative-import scan found no value-import cycle. Existing type and store compatibility dependencies remain.
