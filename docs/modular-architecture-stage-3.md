# Stage 3 · Standalone Audio Engine

This checkpoint implements the headless audio boundary from the [architecture audit](modular-architecture-audit.md), [roadmap](modular-refactoring-roadmap.md), [Stage 1](modular-architecture-stage-1.md), and [Stage 2](modular-architecture-stage-2.md) reports. The composition preview uses the new boundary. The production map remains disconnected from audio.

## Checkpoint A · Session ownership

The [public audio entry point](../src/modules/audio-engine/index.ts) exports the existing engine factory and the default session. `createListeningEngine()` creates private vanilla Zustand transport and load stores, a scheduler and an activity resource owner. Each independently loaded session creates and closes its own AudioContext. The [default-session binding](../src/modules/audio-engine/playback/default-session-state.ts) lets the React playback/load hooks read and command the default session's exact stores.

The engine owns its transport subscription. Disconnecting shell policy stops navigation and lock subscriptions without stopping playback. Disposing an engine detaches its transport and public listeners, invalidates the load and command generations, clears the scheduling interval and delayed handoffs, stops sources, aborts file requests and drops graph/profile references. Web Audio decode itself cannot be aborted, so stale decode results are discarded. The same instance can be prepared again after teardown. The developer lab recreates the whole session.

The existing 25 ms scheduler and 80 ms UI publication throttle remain in place. Pause now records the current logical position even between UI publishes. A seek immediately holds the target while replacement chunk work is pending. A rejected Web Audio resume returns the transport to paused and can be retried. Missing bed data reports a load error without starting a polling timer.

## Checkpoint B · Shell listening policy

[The app listening adapter](../src/app/listening-policy/listening-policy.ts) reads the [map selection interface](../src/modules/orchestra-map/navigation/selection.ts) and full-orchestra override. It immediately applies the resolved command and returns the cleanup for its scoped subscriptions. The headless engine has no imports from navigation, experience, ensemble, Inspector, or React UI implementations.

[Playback planning](../src/modules/audio-engine/mixing/playback-plan.ts) still resolves instrument and family identifiers to the authored playback stems, including shared stems and intentional missing-stem rests. The limiter, scope fades, continuous gain boosts, chunk coverage and pruning remain in the engine. A normal focus change keeps the bed scheduled at the same origin. The isolated Liquid Orb audition keeps its existing temporary preview override and restores the underlying command when cleared.

```mermaid
flowchart TD
  Map["Map semantic selection"] --> Policy["Application listening adapter"]
  Lock["Full orchestra lock"] --> Policy
  Policy -->|"explicit AudioSelection"| Engine["ListeningEngine"]
  Controls["Existing controls and media arbitration"] --> Engine
  Engine --> State["Session transport and load snapshots"]
  State --> Controls
  Engine --> Graph["Chunk scheduler and Web Audio graph"]
  Graph --> Clock["Logical transport time"]
  Clock --> Gain["Gain profiles and chunk scheduling"]
  Clock --> Audible["Audible time with output latency"]
  Audible --> Reader["Borrowed activity frame"]
  Profiles["Revised profile or gain fallback"] --> Reader
  Reader --> Preview["Preview map visual response"]
```

## Checkpoint C · Public transport and activity

| Interface | Use |
| --- | --- |
| `load()`, `play()`, `pause()`, `seek(seconds)`, `dispose()` | Prepare the current excerpt, command playback or release the session. Concurrent preparation calls share their in-flight promise. |
| `applySelection(selection)` | Submit a resolved listening command. Audio owns playback planning and stem resolution. |
| `transportSnapshot()`, `subscribeTransport(listener)` | Read the published transport snapshot and subscribe to state changes. The UI position remains throttled. `position()` reads the current logical clock directly. |
| `loadSnapshot()`, `subscribeLoad(listener)`, `diagnostics()` | Inspect preparation progress, status, missing instruments, scheduler state, and runtime failures. |
| `activity.load()`, `activity.subscribe(listener)` | Prepare the optional revised visual profile. Wake an idle consumer on status/seek changes, schedule establishment and profile readiness or fallback. Unsubscribe when the view disconnects. |
| `activity.read()`, `sampleActivityAt(frame, track, output)` | Read one coherent audible sample time and profile for the frame. The sampler fills a caller-owned output with raw intensity, gate state, and the most recent explicit onset. `activity.sample(track, output)` is a convenience for a single track. The read object is borrowed until the next read, and profile arrays are read-only by convention. |

The logical clock is the retained transport origin plus AudioContext time. The scheduler, gain envelopes and chunk masks use logical time. [The activity reader](../src/modules/audio-engine/activity/activity-reader.ts) receives time compensated by `outputLatency` with `baseLatency` as fallback when the scheduled clock is running. It otherwise reads the held target or paused position. Its `status: 'playing'` expresses the transport request, including pending resume or chunk preparation. Once scheduling starts, the audible position can briefly precede the target by the scheduling lead and latency. `audibleStarted` becomes true when the AudioContext passes the scheduled start plus reported output latency. This is a clock estimate. The preview keeps its existing requested-status behavior during this interval.

Each session binds the existing excerpt, whose identity is included in every activity frame. Both profile loads check version and excerpt identity. The gain profile remains the only source of gain data and raw-peak chunk masks. The activity reader prefers the revised profile and uses the gain profile when the visual artifact is pending, missing, or mismatched. In-session repertoire replacement is outside this checkpoint. A consumer reconnecting a replacement session reads the new excerpt and readiness on connection.

[The preview activity adapter](../src/dev/composition-editor/map-activity.ts) pulls one frame per map sample, reuses its map entries, and calls the existing brightness response. The visual layer applies the existing 20 ms lead once. The engine's clock and raw sampler have no visual lookahead and no render ticker.

## Independent environment

Open `/?audio-engine` in the Vite development server. [The audio lab](../src/dev/audio-lab/AudioLab.tsx) mounts a private session without the map or Inspector. It has load, play, pause, seek, full-orchestra/family/instrument focus, explicit diagnostics and a recreate command. Inspecting activity reports the audible position, profile state, sample and chunk scheduler diagnostics. The lab uses the normal configured excerpt assets.

## Verification

- **Session and transport.** The expanded [runtime regression](../tests/listening-runtime.mjs) passed concurrent load reuse, independent transport and load state, scoped subscriptions, pending play, pause, seek, completion, resume failure and retry, disposal and stale work. It also checked the scheduler across multiple chunk boundaries without rAF, speculative cancellation, and compressed gain profile parity.
- **Policy and activity.** Deterministic tests passed orchestra/family/instrument and lock commands, scope changes preserving the original bed, missing-stem rests, output/base latency precedence, gain fallback, revised profile and wrong excerpt handling, active gates and explicit onsets, borrowed storage, wake notifications, and the visual lead. The isolated transport, prototype audition and demo override tests passed.
- **Browser.** `--stage-three-audio` passed in Chrome against a local-only Vite server. Native AudioContext preparation reached the expected error because the local chunk manifest and recorded chunks are absent. Revised profiles and session recreation worked. With an inert Web Audio fixture, the real preview UI scheduled Cello focus, read the revised profile at the compensated clock position, and stopped its scheduled sources on pause. The production Explore regression passed independently. Audible playback, listening quality, hardware performance, and Bluetooth latency remain unverified.
- **Suites.** Build, lint with existing warnings, listening runtime, audio review, map and spatial suites passed. Production entry JavaScript measured about 465.4 kB before and after the change, or 139.0 kB gzip. The primary listening suite still stops at the local versus generated R2 Violin artwork assertion. The composition suite still stops at the virtual frame/footer assertion. Standalone asset-dependent legacy plan, chunk and profile fixture checks cannot complete without the local audio manifest or profile artifacts. The scheduling and profile fixtures in the runtime and map suites passed.
- **Carried baseline issues.** The Timpani preset expectation and the Horn preview sizing failure remain as documented by [Stage 2](modular-architecture-stage-2.md). Stage 3 made no changes to those assertions or layouts.

## Compatibility and next stage

The default hooks still provide the historical UI binding. Inspector media arbitration uses the default engine commands and retains its pause, resume and explicit-user-override rules. The isolated orb study retains its local research profile controls.

Stage 4 can mount the shared transport presentation at the shell, attach a scoped engine policy lease, and wire the production map's existing activity source to the audible reader. Reuse the preview's visual-response seam and measure actual audio output once the authorized recorded chunks are available. Live miniature rendering and ensemble listening remain separate stages.
