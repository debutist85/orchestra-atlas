# Stage 5 · Standalone Atlas Instrument Inspector

Stage 5 uses the [Stage 4.5 source layout](modular-architecture-stage-4.5.md). The Atlas Inspector is mountable by instrument ID and the existing Explorer consumes the public module. The standalone development route uses that same component.

## A · Public interface

The [Inspector entry point](../src/modules/instrument-inspector/index.ts) exports `InstrumentInspector` and its [typed contract](../src/modules/instrument-inspector/inspector-contract.ts). Mount it in a positioned host with the Atlas design-system stylesheet. Change `instrumentId` to replace the session and unmount the component to dispose it. The optional React ref exposes `retry()`, `back()` and `getGeometry()`.

- `onStatus` reports `loading`, `ready`, `error` with the underlying error, or `unavailable`. Loading covers fetch, decode and GPU preparation. `onFirstFrame` follows a successful model render.
- `onSelection` reports the selected part or hotspot ID and reports `null` when selection is cleared. A new session starts with no selection. `back()` consumes a performance panel, demonstration panel or anatomy selection in that order. Its return value tells the host whether to handle outer navigation.
- `presented` communicates when the host has settled the entry transition so the rotate affordance can begin. Hosts own their visibility and transition timing. `allowZoom` enables dolly zoom for an embedded viewer such as the lab.

## B · Session and resource ownership

Each keyed session owns its anatomy state, hotspot editing state, viewer signal, camera, controls, focus, diagnostics and local media. The only persisted Inspector edits are the existing development hotspot drafts keyed by model asset. Instance-specific SVG and ARIA IDs allow multiple Inspectors in the same document. Description layout events and rotate-affordance text queries are scoped to the instance.

The generic [model inspector library](../src/lib/model-inspector/README.md) still owns WebGL setup and teardown, orbit controls, model parsing and resource preparation primitives. The Atlas module supplies model metadata, lighting, pose, anatomy semantics, camera focus, markers, media and typography. The existing model cache still shares decoded geometry and textures by URL, deduplicates loads, and applies its existing two-model limit. Retry and replacement reuse the generic generation and cancellation guards. Unmount detaches the geometry reader and tears down the stage, input handlers, media, observers and subscriptions. A layout update reuses the active renderer, model and camera session.

## C · Layout, geometry and media

The Inspector fills its host by default. `layout` can set width and height in CSS pixels, reserve header and playback heights, override four safe-area insets, and supply the settled miniature map rectangle in viewport client pixels. The stage uses existing size observation and fitting. Safe-area overrides feed typography and focus actions. Media panels use their own stage dimensions for landscape and portrait sizing.

`getGeometry()` samples the existing object-bounds projector and rendered marker DOM. Output uses CSS pixels relative to the stage's top-left. `settled` reports whether the last rendered camera movement came to rest. The model rectangle comes from the current projected model extent. The hotspot data includes the marker surface rectangle, actual button rectangle, visibility and the marker renderer's occlusion result. Hidden markers have no visible bounds. During focus, a fading marker can have visual bounds while its inert button has no interaction bounds. A visible marker partly outside the stage reports its full DOM box. The geometry reader initiates no frame loop and publishes no per-frame React state.

Local technique audio and video and the performance player emit `start` and `end` intents with a media kind and unique source. The [shell adapter](../src/app/listening-policy/demo-playback-coordination.ts) holds the existing orchestra pause and resume policy until the last active source ends. Panels release their source on close, reported error or disposal. Performance retains its existing lease for the life of the open panel, including replay. The shell still respects explicit transport changes made during a hold.

```mermaid
flowchart LR
  Shell[Application shell] --> Map[Orchestra map and existing miniature handoff]
  Map -. Explore slot .-> Adapter[Shell ExploreScreen adapter]
  Shell --> Adapter
  Lab[Development Inspector host] --> Inspector[Atlas Instrument Inspector]
  Adapter --> Inspector
  Inspector --> Library[Generic model-inspector library]
  Inspector --> Content[Domain, Inspector content and shared layout utilities]
  Inspector -. Media intents .-> Adapter
  Adapter --> Policy[Shell listening policy]
  Policy --> Engine[Existing Audio Engine]
  Generic[Generic Inspector example] --> Library
```

The [ExploreScreen adapter](../src/app/transitions/ExploreScreen.tsx) passes the settled miniature rectangle and presentation state. Production still inherits the existing CSS variable for measured playback height. The map retains its transition timing and static miniature. The legacy transition helper remains shell-side and the composition preview continues to use the same Explorer adapter.

## D · Independent development entry point

Open `/?instrument-inspector` with the Vite dev server. Select an instrument to replace the model. The lab provides zoom, Back, Dispose, Mount, Retry model on failure, and an on-demand geometry readout. Resize the viewport to try desktop and portrait layouts. Append `&debug=true` to enable the existing model, camera, lighting and hotspot calibration controls once the model loads. The generic example remains at `/examples/model-inspector/`.

## E · Verification

| Check | Result |
| --- | --- |
| `node tests/instrument-inspector.mjs` and `node tests/module-boundaries.mjs` | Passed session isolation, anatomy and hotspot state, performance state, technique audio events, overlapping media activity, explicit playback override, and static dependency checks. |
| Spatial and rendering tests | Passed decoded cache deduplication and eviction, first-frame readiness, stale completion, retries, model preparation, disposal, and existing camera and typography layout checks. |
| Chrome synthetic model | Passed error and retry, public callbacks, visible and occluded markers, 44 px interaction geometry, offset-host coordinates, landscape and portrait at DPR 1 and 2, layout changes on the same canvas, media intent acquisition and release, stale replacement, cache reuse and disposal. Settled rendering made zero additional indexed draws over a 300 ms idle sample with reduced motion. |
| Chrome production transition | Passed miniature travel, portrait resize, reuse of the map canvas, return focus, browser Back, reduced motion and Explore deep links. |
| Chrome production audio fixture | Passed transport retry, playback and activity continuity across Explore and return, footer alignment after resize, view navigation, and teardown of the original engine session. |
| Native Safari | Loaded the synthetic Atlas model in an 820 × 590 landscape stage and a 350 × 590 portrait stage on the same canvas. Verified selection, Back, safe-area input, visible target geometry and occlusion. The lab displayed credits and retry with missing local GLBs. The generic example loaded a separate synthetic triangle and reached ready. |
| Build, lint and map/audio runtime | Production build, lint, map tests and listening runtime tests passed. Lint and Vite still report existing project warnings. |

The initial production JavaScript bundle is effectively unchanged in the build output. Inspector code remains lazy and consumes the existing frame and settle callbacks. Fixture checks cover idle rendering and teardown behavior. They provide no timing or memory measurements for licensed production models.

Three existing assertions were tracked separately.

- `npm test` stops at the local versus generated R2 Violin artwork URL expectation. Focused Inspector checks run independently.
- `test:composition` fails the existing virtual frame and footer alignment assertion.
- `tests/local-instrument-models.mjs` fails the existing Timpani camera preset expectation.

Stage 4.5 also recorded the Horn 1024 × 768 composition-preview failure. The Stage 5 browser runs targeted the Inspector and production transition. Licensed model GLBs and local audio chunks were absent from the checkout. Actual model parity, production media playback, real GPU memory and frame times, physical mobile input, and native iOS Safari remain unverified.

## Stage 6 scope

Use the Inspector's settled model and hotspot geometry for the persistent caption and accessible information overlay. Keep caption exclusion policy and focus restoration with the shell, and use the established map and Inspector action surfaces. The Stage 8 handoff can continue to use the existing transition while the Stage 6 layout is reviewed.
