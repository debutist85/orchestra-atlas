# Stage 2 · Standalone Orchestra Map

This checkpoint builds on the approved [Stage 1 implementation](modular-architecture-stage-1.md) and the [architecture audit](modular-architecture-audit.md). The production entry now mounts the same map with or without the application shell.

## Checkpoint A · Map lifecycle and public boundary

The [production map entry point](../src/features/orchestra-map/production/index.ts) exports the React mount, selection interface, layout and activity contracts, and the ensemble controller. [mount-production-map.ts](../src/features/orchestra-map/production/mount-production-map.ts) binds the existing scene, artwork, caption, diagnostic tools and route view to the mount. It releases acquired resources in reverse order, including on partial initialization failure. Cancelled async initialization cannot attach a scene after unmount.

| Contract | Consumer use |
| --- | --- |
| `ProductionMap` | Mount in React and unmount to release the scene, listeners, observer and child roots. The map fills the viewport by default. Use `embedded` for a sized parent and `safeInsets` for externally reserved edges. The existing playback reservation remains in the layout. |
| `mapSelection` | Navigate by semantic selection, read the current accepted selection and subscribe to semantic changes. The existing canonical navigation store still validates and resolves instrument family membership. The shell's route connector now uses this interface. |
| `connectRoute`, `exploration` | Optionally connect the existing shell route view and supply availability, request and an explorer render slot. The production composition root supplies the Atlas adapter. Without the adapter the map has no Inspector dependency. The existing miniature transition and focus restoration run through these callbacks. |
| `onLayout` | Receive viewport, safe area, reserved ensemble and playback boxes, selection, and the preferred caption anchor in map-local CSS pixels when the composition changes. The existing caption binder supplies measured dimensions to protected framing. |
| `activitySource`, `ProductionMapHandle.refreshActivity` | Supply the existing optional frame-pulled reader and wake the map when playback or profile readiness changes. The renderer samples the reader in its own frame loop. No production transport is connected. |
| `createEnsembleController`, `ensemble`, `ensembleVisible` | A host can supply a session controller and observe its immutable snapshots. A map otherwise creates its own. Explicit commands update pins. Panel visibility is independent of membership and measured reservation. |

The independent development entry is `/?standalone-map`. It includes the standard map, calibration, artwork and hit-region tools without an Explore renderer or transport. The [browser fixture](../tests/fixtures/production-map.html) independently mounts the same export in a sized container, supplies a simulated activity sample and insets, and verifies disposal under Strict Mode. Shared action chrome and the pure miniature layout calculations have compatibility re-exports for the Inspector. The transition binding still owns the same playback-independent choreography.

## Checkpoint B · Unified ensemble ownership

[The map-owned ensemble controller](../src/features/orchestra-map/ensemble/ensemble.ts) restores the existing `orchestra-atlas.personal-ensemble` records. It applies canonical family and instrument validation, deduplicates entries and persists meaningful changes. The caption and `PersonalEnsemble` consume the same snapshot in production. The preview creates its own session controller and uses it for the same two consumers. External subscribers receive the same snapshot, and subscriptions are scoped to their mounts. Sharing a controller is explicit. No listening policy reads this state in production.

The focused [contract test](../tests/production-map-ensemble.mjs) verifies invalid groups, restored muted flags, no-op identity, deduplication, atomic notification, persistence and unsubscribe. The settled pre-panel Chrome comparison also ran after this checkpoint.

## Checkpoint C · Production ensemble presentation

The [existing ensemble component](../src/features/orchestra-map/ensemble/PersonalEnsemble.tsx) overlays the full canvas. It uses the framed right-hand zone in landscape and the top zone in portrait. The keyboard-accessible Remove action updates the caption's pressed state immediately. The panel retains the existing miniature geometry and scrollable list. It hides during the existing Explore handoff and returns with the caption. The debug placeholders remain available.

One border-box observer reports the panel's occupied width in landscape or content height in portrait. Adaptive framing retains the baseline minimum reservation and expands it for a larger measured panel within the existing composition bounds. The portrait panel measures against a viewport-derived cap independent of its reported height. This lets the panel shrink after removals. Constraints arriving during camera travel are applied when that travel settles. Authored camera and artwork variants, protected fitting, hit geometry, playback reservation and camera scheduling remain in their existing systems.

```mermaid
flowchart TD
  App["App composition root"] --> Route["Route connector"]
  App --> Map["Production Map export"]
  Route --> Selection["Map selection commands and snapshots"]
  Map --> Mount["Scoped map mount"]
  Mount --> Scene["OrchestraScene and protected framing"]
  Mount --> Layers["Artwork, caption and diagnostics"]
  Map --> Ensemble["Map-owned ensemble controller"]
  Ensemble --> Layers
  Ensemble --> Panel["Personal Ensemble"]
  Panel -->|"measured box"| Scene
  Map -->|"optional frame reader"| Scene
  Map -->|"optional render slot"| Explore["Atlas Explorer adapter"]
```

## Verification and comparison

- **Pre-existing preview failure.** The same Chrome suite failed to settle Horn at 1024 × 768 on the approved Stage 1 working tree and on a clean temporary copy of pre-Stage-1 commit `fd16252`. Both runs reported a 1024 × 93 stage, a decoded Horn image and the same collapsed fitted geometry. The evidence points to the preview's stage sizing rather than waiting on an asset. Preview framing was left outside this stage.
- **Checkpoint A and B comparisons.** Captured the monitor and geometry before implementation and after each checkpoint. The first scripted sequence could read the prior settled monitor status while asserting a new route. It established that the diagnostics and route sequence operated, but several measured legs were interrupted and some resize samples were stale. Repeated the comparison after B with route, viewport, opaque caption, outgoing layer removal and settle checks. The production Explore browser regression passed after A and after panel integration.
- **Checkpoint C geometry.** The settled pre-panel and restored-panel Chrome runs used 640 × 480, 390 × 844 and 844 × 390. With an empty ensemble, Contrabass, Trombone and Horn had identical captured caption and guide rectangles in the matching frames. The first Strings sample differed by 9.73 CSS px at most in the guide rectangles. Brass guide differences were at most 0.07 CSS px. With a saved Cello pin, the separate browser regression checked non-overlap, full canvas dimensions, reload and removal at 1024 × 768, 844 × 390 and 390 × 844. Reviewed its portrait capture.
- **Performance.** Chrome's SwiftShader monitor measured roughly 4–10 scene submissions/s before the panel and 4–11 after on the three measured instrument entries. p95 callback timing before/after was 617/850 ms for Contrabass, 683/700 ms for Trombone, and 250/250 ms for Horn. This single software-rendered comparison is too sparse to assess hardware performance. Native Safari at 1024 × 664 and DPR 2, after warming the same routes, recorded p95 callbacks of 18, 17 and 17 ms and 60.4, 59.9 and 60.3 scene submissions/s, respectively. All three instrument images decoded. The tab was visible but did not report document focus, so this is a smoke measurement rather than a matched focused Safari benchmark. A Safari portrait smoke check at the available 390 × 740 viewport verified a pinned Horn panel below 124px and its caption starting at about 175px. Physical mobile Safari, cold-cache hardware comparison, and GPU completion/presentation timing remain unverified.
- **Automated checks.** Build, lint, map, spatial and listening-runtime tests passed. The focused module/ensemble test and Chrome independent mount, activity sampling, resize, Explore, and performance diagnostics checks passed. The hit-region browser test originally stalled both before Stage 1 and in Stage 2 while it paused the GSAP timeline and waited for an overlay frame. The test now advances that controlled tick before inspecting the protected region. The existing route, drag, moving geometry, calibration and touch checks passed.
- **Unchanged assertion failures.** `listening-state.mjs:80` still expects a local violin URL where the generated R2 variant resolves. `atlas-composition.mjs:146` still expects virtual-frame/footer alignment that the current frame does not produce. The focused `experience-mode.mjs:51` fixture still expects no Timpani camera preset, while source already defines one. These are separate from the Horn preview failure.

## Compatibility and next stage

The canonical selection store remains the shared compatibility owner for map selection. Each production or preview map mount owns its ensemble by default. The Explorer slot, presented state and static miniature remain in the map integration until Stage 8. Input blocking and reduced miniature quality still use the existing scene policies. A live miniature, shared caption and real production playback belong to later stages.

Stage 3 should encapsulate the existing engine graph, transport snapshots, chunk scheduler and profile resources behind the headless audio entry point. Move navigation and full-orchestra lock policy to the shell adapter. Keep production disconnected from that engine until Stage 4 and reuse the map's existing activity reader.
