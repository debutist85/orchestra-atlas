# Stage 10A · Personal Ensemble Listening

## Architecture and listening priority

The existing engine had one transport origin, one AudioContext, reusable gain nodes keyed by stem, and a multi-stem chunk scheduler. The resolver could request a single navigation focus stem. The scheduler could keep decoded chunks and scheduled sources across a swap, but a pending focus could delay scheduling the already decoded mix. Handoff cleanup was tied to the latest command token, which could leave a previously departing source scheduled after a rapid change.

The shell now supplies one ensemble controller to the Map and listening policy. The policy uses Tutti first, canonical ensemble instrument IDs second, and the Map selection when membership is empty. It suppresses equivalent selections and ignores navigation when ensemble membership already determines the mix. Tutti and Clear continue to use their existing actions. Clear persists membership once and resolves one fallback selection when Tutti is off. Inspector visits preserve the same controller and transport. Contextual media uses the existing pause/resume policy and resumes the latest selection.

## Recording coverage and gain

The Beethoven 7 II catalog describes the full-orchestra bed, Strings, Woodwinds, and Brass premixes, and a percussion premix that shares the Timpani stem. It maps Contrabass to `contrabass` and has no dedicated Trombone, Tuba, pitched or unpitched percussion, Piano, or Harp stems. The resolver prefers the full mix for full recorded coverage, a family premix when its recorded groups are selected, and individual stems for the remainder. The caption and directional add gesture only pin groups with stems in the excerpt catalog. Family pins select those eligible groups, and saved unsupported IDs are skipped when the listening ensemble loads. If a family premix is unavailable, the resolver uses its available selected stems. Stable stem IDs prevent a shared recording from playing twice. A shared stem cannot separate its component contributions, and absent stems can leave part or all of an ensemble silent.

Personal ensemble listening mutes the bed after the existing fade and uses unity makeup on the selected sources, preserving their recorded relative levels. Navigation focus retains the ducked bed and existing authored makeup curves. The existing master limiter remains in the graph. Summed stems and overlapping fades can still drive the limiter or change perceived loudness. No recording peak levels, limiter reduction, clipping, or perceived loudness were measured.

## Scheduling and activity

Live changes keep the current transport and committed mix running while the existing resource manager prepares incoming chunks. The engine checks readiness at the actual handoff position, keeps compatible sources scheduled, and expires departing sources on the audio clock after their ramps. An obsolete request cannot commit, including after a chunk boundary, pause, or seek. A failed live swap leaves the previous mix and clock running and records the error in diagnostics. A failed start returns the transport to paused. Pre-playback and paused changes resolve or warm the plan without starting playback.

The Map continues to sample recording activity using the latency-compensated clock and its existing visual lead. The profile covers the recording and can show activity for a group outside the current audible mix. Visual emphasis still follows Map presentation. No new render loop or frame-rate React subscription was added.

## Performance

The synthetic runtime used 15 s stereo buffers at 48 kHz. The table gives point-in-time scheduler counters. Scheduled source counts include retained source nodes and are distinct from the number currently audible.

| Sample | Scheduled sources | Decoded buffers | Decoded PCM | Late schedules |
| --- | ---: | ---: | ---: | ---: |
| Orchestra baseline | 2 | 5 | 28.80 MB | 0 |
| Small ensemble and handoff tail | 6 | 6 | 34.56 MB | 0 |
| Eight selected stems after resume | 11 | 13 | 74.88 MB | 0 |

The fixture used one AudioContext through mix changes and confirmed the scheduled lead of 80 ms after readiness. A held request crossed a chunk boundary while the bed and compatible Cello sources continued. The next valid Horn chunk began at 1.4 s into its slot. The cache keeps the existing 24 MiB noncritical budget and four-request concurrency cap. Large focus windows prioritize the nearest future chunks within the budget. Playback-critical current and next chunks sit outside that limit, so larger ensembles can require substantially more memory. The fixture did not measure production network latency, hardware frame rates, or device-specific decode cost.

## Validation

- Policy and plan tests cover priority, idempotence, atomic family and Clear operations, shared and missing stems, catalog aliases, and equivalent resolved plans.
- Runtime tests cover synchronized additions across a chunk boundary, compatible source reuse, cancellation of an obsolete plan, recovery from missing media, gain and cleanup targets, large ensembles, pre-playback edits, pause/resume, seek, playback end, and activity clock continuity.
- Chromium passed the production fixture sequence for mixed-family pinning, navigation independence, Tutti with live membership edits, Inspector continuity, Clear fallback, seek, pause/resume, and teardown. The layout and persistence regression also passed. The playback fixture sampled the settled Map 13 times in about 752 ms on its software-rendered run. This confirms activity sampling continued and does not establish hardware frame cadence.
- Native Safari with the fixture's silent buffers passed conductor start, mixed-family listening, navigation independence, Tutti and Clear, and paused seek/resume. The seek advanced the epoch once. The browser used one native AudioContext and reported zero late schedules during the mix changes.
- Build, module boundaries, production isolation, and lint passed. Lint reported existing warnings. The full standard suite stopped at the pre-existing missing local `beethoven-7th-2nd_legacy.json` activity fixture. The separate on-disk plan and chunk tests also require a local recording manifest, which was absent.
- No local recording chunks were present. Browser validation uses synthetic audio and cannot establish synchronization by ear, click/pop behavior, or loudness under real playback.

## Main files

- [Application listening policy](../src/app/listening-policy/listening-policy.ts), [production shell](../src/app/ProductionExperience.tsx), and [development preview](../src/dev/composition-editor/AtlasExperience.tsx)
- [Playback plan](../src/modules/audio-engine/mixing/playback-plan.ts), [mix rules](../src/modules/audio-engine/mixing/audio-selection.ts), [listening engine](../src/modules/audio-engine/listening-engine.ts), and [chunk scheduler](../src/modules/audio-engine/resources/chunk-scheduler.ts)
- [Policy and plan tests](../tests/personal-ensemble-listening.mjs), [runtime tests](../tests/listening-runtime.mjs), and [browser suite](../tests/composition-browser.mjs)
