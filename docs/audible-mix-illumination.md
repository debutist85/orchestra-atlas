# Stage 10B.2 · Audible mix-aware illumination

## Audio and visual ownership

Before this stage the activity reader returned the recording profile, transport epoch, status and output-compensated position. That described what the recording contained. Listening policy already chose the requested mix in the order Tutti, personal ensemble, then navigation. The engine could continue playing the previous mix during preparation and retain an outgoing source through a scheduled handoff. The missing information was the gain and source coverage actually heard at the sampled moment.

The Audio Engine now exposes a borrowed per-instrument `audibleWeights` map alongside the unchanged recorded profile. `activity.read(visualLeadSeconds)` evaluates the scheduled gains and source windows at AudioContext time minus output latency plus the supplied lead. The frame position remains output-compensated and unshifted. The Map applies its existing 20 ms lead once to the profile lookup, so both lookups target the same moment. Playback before the first audible source, paused transport, and missing scheduled chunks contribute zero. A seek clears source spans for the old epoch.

Each scheduled path contributes its normalized scope gain multiplied by its stem gain during its actual source window. Orchestra/focus makeup, dynamic instrument boosts and the limiter continue operating in the audio path. The visual weight excludes those signal-dependent gains because recorded intensity already describes the musical dynamics. Bed and focus gain envelopes and stem gain envelopes are captured where the native AudioParams are scheduled. This also preserves the existing Safari automation fallback. Recently retired source spans remain queryable until their output buffer has passed.

## Coverage and mode changes

The engine builds source coverage once from the excerpt catalog and the same stem identity functions used by its playback-plan resolver. The full bed covers the recorded groups. A family premix covers the family's recorded members, including aliases such as the Percussion premix identified as Timpani. Multiple groups mapped to one stem share its weight. Silent or unavailable chunks contribute zero because the scheduler has no source span. Coverage depends on the catalog identifying recorded members. This excerpt has no separate metadata for instruments present only in a premix.

For each instrument, simultaneous paths add up to a maximum of one. This preserves complementary crossfades between family and individual sources, and a focus stem over an audible bed cannot raise an instrument beyond fully enabled. Mixed handoffs with genuinely staggered scope and stem ramps still show the resulting attenuation. Preparation and cancellation need no separate visual transition because the calculation follows scheduled automation and uses the existing scheduling and retirement lifecycles.

The Map adapter weights both recorded intensity and onset before the existing brightness envelope and response curves. This leaves navigation emphasis, the 3 CSS px hover outline, pin membership, resting bloom, HDR calibration and rendering passes under their existing owners. Navigation can make distant audible groups difficult to see. The standalone Map continues to accept simulated readers with recorded activity alone.

## Verification

- Deterministic engine and adapter tests exercise catalog coverage and aliases, missing stems, family-to-stem continuity, pending and cancelled mixes, scope and stem handoffs, audible tails, background attenuation, clock/lead alignment, pause, seek and resume, profile retention, and muted onsets.
- Chromium passed the production fixture regression through cold startup, Cello and Horn pinning, navigation to unpinned Flute, the Tutti handoff, editing while locked, return to the updated ensemble, Inspector continuity, Clear, seek, resume, and completion. The Cello-view comparisons use the same 640×480 viewport at successive playback positions. [Tutti](../reports/map-illumination/stage-10b.2/audible-tutti-cello.png) · [Horn-only personal ensemble](../reports/map-illumination/stage-10b.2/audible-personal-cello.png) · [Cello navigation mix](../reports/map-illumination/stage-10b.2/audible-navigation-cello.png).
- Native Safari with synthetic silent buffers exercised Web Audio scheduling and the application controls. Full orchestra gave Cello, Horn and Flute weights of 1. Navigation to Cello gave Cello 1 and Horn and Flute about 0.063. Cello and Horn pins held at 1 while navigating to unpinned Flute at 0. Enabling Tutti kept Flute at 0 on the immediate sample and brought it to 1 after the handoff. Clear returned to Flute navigation with Flute at 1 and Cello and Horn at about 0.063. Paused seek held all three at 0, and a resumed source restored the Flute mix after audible startup.
- Map tests, module boundaries, production isolation, production build and lint passed. Lint reported existing warnings. The full `npm test` command reaches the existing missing `public/audio/beethoven-7th-2nd/activity/beethoven-7th-2nd_legacy.json` fixture and exits there.
- The local recording chunks and manifest were unavailable. Browser audio checks used fixtures, with a local revised activity profile in Chromium. Audible validation with the recording and device-level latency measurements remain open.

## Performance

The warmed Chromium fixture sampler averaged 0.0021 ms per pull over 3,000 pulls, including the Audio Engine frame and Map adapter. The settled playing sample recorded 22 reader pulls in 752 ms on the software-rendered browser. The browser reported zero late schedules, and the fixture verified that a settled Inspector miniature stopped pulling the main Map reader. The deterministic baseline, small ensemble and large ensemble scheduled 2, 6 and 13 sources respectively, with zero late schedules in all three. These are fixture measurements without mobile or physical output-device profiling.

Coverage and the weight map are reused. The existing Map pull reads scalar scope envelopes and indexed source windows, with no new timer, frame loop, React update, audio graph traversal, shader work or render pass.

## Files

`audio-engine/activity/activity-reader.ts` defines the frame contract. `audio-engine/listening-engine.ts`, `mixing/playback-plan.ts`, `mixing/gain-envelope.ts` and `resources/chunk-scheduler.ts` resolve scheduled contributions. `orchestra-map/activity-visualization/activity-source.ts` applies them. Verification lives in the existing listening runtime, Map adapter, production audio fixture and Chromium composition tests.
