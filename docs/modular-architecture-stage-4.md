# Stage 4 · Production audio integration

Stage 4 connects the [Stage 2 map](modular-architecture-stage-2.md) and [Stage 3 engine](modular-architecture-stage-3.md) through the production shell. Implementation and deterministic integration checks are complete. Audible playback and perceptual synchronization await validation with the recorded assets.

## A · Production session and listening policy

[ProductionExperience](../src/app/ProductionExperience.tsx) owns a scoped lease on the default Listening Engine. It applies [the existing listening policy](../src/app/listening-policy/listening-policy.ts) to canonical map selection and the full-orchestra lock. The transport, map reader and contextual media commands address the same session. Selection, viewport, ensemble and Explorer changes leave the session mounted. Unmount detaches the policy and activity listeners and disposes the session. Development effect replay is coalesced before opening the audio session.

Startup loads assets and initializes Web Audio. Play still begins from a user action. A startup load error exposes Retry, which releases the failed context and scheduler state before preparing the same session again. Policy, transport and activity subscriptions survive the retry. Existing scope fades, stem plans, continuous bed and contextual demo pause/resume behavior are preserved. Ensemble events do not feed the policy.

## B · Playback presentation and framing

The shell mounts [PlaybackControls](../src/components/playback-controls/PlaybackControls.tsx) and [FullOrchestraLock](../src/components/playback-controls/FullOrchestraLock.tsx) in a persistent overlay. The controls read the engine's public snapshots and call its Play, Pause and Seek commands. Existing range scrubbing, timestamps, accessible labels and decorative pulse are reused.

A single border-box ResizeObserver measures the footer. The measurement includes device safe-area padding and replaces the placeholder footer height in [the production frame](../src/modules/orchestra-map/composition/framing.ts). The cinematic frame ends at the measured footer top in landscape and portrait. The same height supplies the Explorer footer clearance. The canvas remains full size. The standalone map retains its previous reservation when no footer measurement is supplied, so its legacy virtual-frame assertion is unchanged.

## C · Activity and Explorer continuity

[The shared map activity adapter](../src/modules/orchestra-map/activity-visualization/activity-source.ts) serves both production and the composition preview. On each eligible scene render it reads the borrowed engine frame once and consumes it synchronously. Two reusable signal maps let the scene compare with the previous frame. The existing visual response resolves gates, intensity, and explicit onsets. It applies the 20 ms lead once. Audio scheduling and gain calculations stay on logical transport time. Map activity uses the same engine clock minus `outputLatency` or `baseLatency`.

Requested Play still drives visuals during startup, as in the preview. Before scheduling is established, the reader reports the held position and `audibleStarted: false`. During the schedule lead and device latency the position can precede the requested start. In the deterministic fixture the 80 ms schedule lead and 100 ms output latency put the audible position at 1.82 s when the newly started AudioContext reached 2 s. That verifies clock arithmetic and does not measure sound output.

Status, seek epoch, scheduling and profile changes wake the existing scene. Opening Explore leaves transport and playback mounted. The settled miniature does not sample activity continuously. Returning wakes the full-size renderer, which reads the current audible frame instead of advancing the prior visual position. Technique and performance media still use the same Stage 3 arbitration. No new animation clock was added.

```mermaid
flowchart TD
  Shell["Production shell"] --> Policy["Selection and lock policy"]
  Map["Production Orchestra Map"] -->|"semantic selection"| Policy
  Policy -->|"explicit listening command"| Engine["Default Audio Engine"]
  Shell --> Footer["Persistent transport and lock"]
  Footer -->|"Play, Pause, Seek, Retry"| Engine
  Engine -->|"transport and load snapshots"| Footer
  Footer -->|"measured height"| Map
  Engine -->|"one borrowed audible frame"| Activity["Shared map activity adapter"]
  Activity -->|"gates, onsets, brightness response"| Map
  Engine -->|"status, schedule, seek and profile wakes"| Map
  Inspector["Inspector media arbitration"] --> Engine
```

## D · Verification and performance

- **Production Chrome fixture.** Verified one active session under Strict Mode, missing manifest and Retry, fallback and revised-profile wake, continuous bed and selection-dependent stems, lock/unlock, paused and playing seeks, latest audible activity after Explore, static miniature, persistent transport identity, footer and frame alignment at 640 × 480, 390 × 844 and 844 × 390, pin/removal without mix commands, browser history, completion and teardown. The fixture uses an inert Web Audio implementation and emits no audio.
- **Independent consumers.** Chrome passed the standalone map lifecycle test, including absence of an Audio Engine module request, and the independent audio lab and composition preview tests. The production Explore test passed. Native Safari mounted the independent model-inspector example and its load form without the Atlas map or transport. The spatial suite exercised model loading and inspector lifecycle using its fixtures.
- **Automated suites.** Build, lint with existing warnings, listening runtime, audio review, map, WebGL node layering, spatial and both focused map contract tests passed. The [map activity test](../tests/production-map-activity.mjs) verifies one pull per sample, buffer reuse, pending-play behavior, visual lead, pause, epoch and profile replacement.
- **Baseline issues.** The expected local R2 Violin artwork URL and virtual-frame/footer assertions still fail in their existing suites. The Timpani preset expectation and pre-Stage-1 Horn preview sizing failure remain documented. The legacy asset-dependent plan, chunk and profile fixture checks still need the local audio manifest or profile artifacts.

### Navigation measurements

Native Safari used a visible tab at 1024 × 664, DPR 2, after warming the same routes. The tab did not report document focus in either run. The after run had the transport visible and unplayed. These are one-leg callback and scene-submission measurements, without compositor or GPU presentation timestamps.

| Entry | Safari callback p95 before → after | Safari scene submissions/s before → after | Illustration writes before → after |
| --- | ---: | ---: | ---: |
| Contrabass | 18 → 18 ms | 61.3 → 60.7 | 92 → 92 |
| Trombone | 22 → 18 ms | 61.3 → 60.5 | 94 → 92 |
| Horn | 19 → 17 ms | 60.7 → 60.6 | 92 → 92 |

The native portrait smoke at the available 390 × 740 viewport measured the cinematic bottom and footer top at the same 687.2px coordinate. The footer showed the recoverable missing-recording state.

Chrome SwiftShader at 640 × 480, DPR 1 produced the following scene submission rates. Software rendering, short traces and varying cache/route histories make these unsuitable for comparing hardware performance.

| Entry | Before integration | After, unplayed | After, fixture playback |
| --- | ---: | ---: | ---: |
| Contrabass | 7.1/s | 6.2/s | 9.3/s |
| Trombone | 7.7/s | 6.4/s | 10.3/s |
| Horn | 11.5/s | 11.5/s | 11.8/s |

Fixture-playing callback p95 was 200, 250 and 117 ms across the three entries. At settled Horn it recorded 11 frame pulls and 7 React commits in 752 ms. An isolated warmed loop over the shared sampler averaged approximately 0.0007 ms per invocation in that browser. That is a CPU microbenchmark at one playhead region. Scheduler diagnostics reported no late schedules in the fixture, two decoded cache entries and active focus coverage. No claim is made about decode throughput, audible underruns or physical device timing.

## Recorded assets and manual validation

The workspace has the gain and revised activity JSON files. It has no `public/audio/beethoven-7th-2nd/stems/chunks/manifest.json` or recorded `.m4a` chunks. The configured `VITE_MEDIA_URL` is present. Header-only checks on its manifest and `full_orchestra/000.m4a`, `strings/000.m4a`, and `cello/000.m4a` returned HTTP 200. No remote recording was downloaded or played. The engine's asset paths and encoding are unchanged.

To validate audible playback, use a local authorized copy of the exact Beethoven 7 II manifest and its recorded chunks in the directory above, alongside the matching activity profiles.

1. Run `VITE_MEDIA_URL= npm run dev` and open the production root in Safari or Chrome. Wait for the transport to report readiness, then press Play.
2. Listen while moving through orchestra, Strings, Contrabass, Brass, Trombone and Horn. Toggle the lock and check that the audible focus changes without restarting or interrupting the bed. Trombone is an intentional missing focus stem in this excerpt.
3. Scrub across a chunk boundary, pause and seek, then resume. Compare clear attacks with the node lights. Repeat with a different output device, recording whether wired speakers or Bluetooth were used. Note any onset lag or underrun separately from visual frame drops.
4. Open and return from an explorable instrument during playback. Confirm the transport stays mounted and advancing, the returning map reflects the current moment, and an audible demonstration follows the existing pause/resume policy. Repeat in portrait and landscape with the M-key navigation monitor.

## Compatibility and next stage

The preview still connects through a small activity adapter and the same public transport controls. The default engine and legacy state hooks continue to support the isolated orb study and contextual media. Stage 5 should isolate the Atlas Inspector adapter, preserving model preparation, hotspots, readiness, and camera behavior while making its contextual media intent explicit. Live miniature rendering and ensemble-driven mixing remain outside this checkpoint.
