# Stage 4.5 · Repository organization

The [audit](modular-architecture-audit.md), [roadmap](modular-refactoring-roadmap.md), and [Stage 1](modular-architecture-stage-1.md), [Stage 2](modular-architecture-stage-2.md), [Stage 3](modular-architecture-stage-3.md), and [Stage 4](modular-architecture-stage-4.md) reports define the existing ownership boundaries. This checkpoint aligns the source tree with those boundaries. The user manually confirmed actual playback in the integrated production experience after Stage 4. That is the functional baseline.

## A · Inventory and migration plan

The former features directory mixed production modules, a legacy map adapter, research views and an editor. The map had two different entry points with similar names. The global store directory also mixed canonical state with compatibility exports. Playback UI lived beside scheduler and resource code.

The inventory covered tracked paths, static and dynamic import references, Vite globs, browser fixture module URLs, CSS imports, asset scripts, and calibration persistence. The composition preview still loads the legacy map adapter and its authored art-direction definitions. The production renderer shares map geometry and several visual utilities with that adapter. The editor, asset scripts and test harnesses use internal map configuration directly. The generic model inspector has a separate example and must remain independent.

| Previous area | Destination |
| --- | --- |
| Production orchestra map and its renderer | `src/modules/orchestra-map` with composition, rendering, navigation, illustrations, ensemble, activity visualization and diagnostics |
| Legacy map entry and React adapter | Map module's `legacy` directory, reached by the composition preview |
| Headless listening | `src/modules/audio-engine` with playback, mixing, activity and resources |
| Atlas instrument exploration | `src/modules/instrument-inspector` with rendering, scene, content, typography, media and diagnostics |
| Transport controls and lock presentation | `src/components/playback-controls` |
| Navigation, experience, and lock stores | Canonical map navigation and the app's routing/listening policy folders |
| Playback hooks and Inspector state | The playback component adapters and Atlas Inspector respectively |
| Audio lab, style preview, composition editor and preview, activity review, orb study | `src/dev` |
| Device/media utilities and global styles | `src/shared` |

Keep the public asset paths, manifest formats, semantic IDs, authoring offsets, CSS class names and store instances. Preserve the Inspector-to-map and development editor compatibility edges until their planned extraction work.

## B–C · Resulting structure

```text
src/
  app/
    layout/ listening-policy/ routing/ transitions/
    App.tsx ProductionExperience.tsx
  components/
    playback-controls/
  dev/
    activity-review/ audio-lab/ composition-editor/
    liquid-orb-study/ style-preview/
  domain/
  lib/
    model-inspector/ spatial-layout/
  modules/
    orchestra-map/
      activity-visualization/ art-direction/ components/ composition/
      diagnostics/ ensemble/ identity-layout/ illustrations/ legacy/
      navigation/ rendering/ utils/
    audio-engine/
      activity/ mixing/ playback/ resources/
    instrument-inspector/
      anatomy/ content/ diagnostics/ media/ rendering/ scene/ typography/
  shared/
    styles/ utilities/
```

The public entries are the [map](../src/modules/orchestra-map/index.ts), [audio engine](../src/modules/audio-engine/index.ts), and [Atlas Inspector](../src/modules/instrument-inspector/index.ts). The shell composes these and owns the [Explore screen](../src/app/transitions/ExploreScreen.tsx). The Inspector retains its existing view internals. The map retains the existing miniature handoff, caption and ensemble UI. The transport and lock presentation live in [shared playback controls](../src/components/playback-controls). The full-orchestra lock state stays with the application listening policy.

| State | Owner after relocation |
| --- | --- |
| Canonical map selection and ensemble | Map `navigation` and `ensemble` |
| Session transport and readiness | Audio engine `playback` |
| Explore mode, shared layout and listening lock | App `routing`, `layout` and `listening-policy` |
| Anatomy and hotspot authoring | Inspector `anatomy` and `content` |

The previous global-store directory is gone. The playback hooks still bind to the same default session. The legacy composition preview still uses a few map implementation imports for calibration and layout fitting. The Inspector and map handoff still access the application Explore layout store, and the Inspector still reads the experience state. These are explicit Stage 5 and Stage 8 compatibility seams. Map visualization consumes the engine's read-only activity data and pure profile lookups. The generic Inspector remains independent.

The standalone map still mounts from the guarded `/?standalone-map` branch in App. It has no development wrapper directory because that route mounts the public map directly. Diagnostic instrument code stays with the owning module. The headless engine contains no React presentation. The older optional listening diagnostic view remains in the audio lab source area.

## D · Cleanup and verification

- Removed four forwarding files after migrating their in-tree references. The route and catalog forwarders were used by preview/tests/scripts and now point those callers directly to the owning modules. The Inspector's narrow `inspector.ts` re-export duplicated its canonical entry. The preview's ensemble re-export duplicated the map's public panel export. No renderer, preview, experiment, or asset was removed. The legacy scene adapter and authored preview definitions remain reachable through the composition editor.
- Updated source module literals in scripts and test runners, including source JSON destinations for illustration inventory, tint preparation and responsive art. Camera calibration still exports `compositions.json`, whose authoritative destination is now [map composition](../src/modules/orchestra-map/composition/compositions.json). The hotspot editor's source destination now points into [Inspector content](../src/modules/instrument-inspector/content/hotspots). All 21 literal source paths used by asset scripts resolve after the move. Public asset paths, environment settings, calibration keys and authored JSON values were preserved.
- Before and after production builds passed. The post-move build split the Inspector's content into an approximately 82.4 kB chunk and the main entry measured approximately 381.2 kB, compared with approximately 464.4 kB in the former entry. This is redistributed JavaScript. No initial-load speed improvement was measured. Dev labs, editors and studies remain behind the existing development-only lazy entry points.
- Lint passed with existing warnings. Map, spatial, listening-runtime, audio-review, asset planning, model inventory, ensemble and map-activity tests passed. The [dependency check](../tests/module-boundaries.mjs) verified 240 source files for relative import resolution, audio and generic Inspector isolation, allowed module-to-app edges and static value-import cycles.
- Chrome passed the integrated production audio fixture, Explore return, independent map, audio lab, preview audio fixture, hit-region and calibration checks, and navigation performance isolation and export. The style preview, Liquid Orb study and activity review mounted at their existing URLs. The broader composition editor test reached its existing Horn sizing failure at 1024 × 768. Native Safari rendered Horn and navigated to Contrabass with decoded artwork and the transport present. Horn's cinematic frame and footer aligned within one CSS pixel at 1024 × 664 and DPR 2. Safari also mounted the generic Inspector example and its load form without the Atlas transport.
- The Chrome production fixture recorded 11 settled map samples and seven React commits over approximately 753 ms before and after the move. Contrabass, Trombone and Horn scene submissions were approximately 9.4, 10.4 and 11.8 per second before and 8.6, 9.7 and 11.3 after. These short SwiftShader runs are useful for checking the path and render ownership. They do not establish a hardware performance change. The fixture reported zero late schedules in both runs. The user's manual playback confirmation remains separate from fixture results.
- Retained baseline failures are the local versus generated R2 Violin artwork expectation, the virtual-frame/footer assertion, the Timpani camera preset expectation, and the pre-existing Horn preview sizing failure. Legacy checks that require local recording chunks or the manifest remain asset-dependent.
