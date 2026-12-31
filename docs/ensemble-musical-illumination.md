# Stage 10B.3 · Personal Ensemble SVG musical illumination

## Shared activity

The production Map hands the SVG presenter the same effective activity frame it has already pulled for the WebGL scene. The presenter immediately consumes each instrument's intensity and onset and retains only scalar envelope state. The Audio Engine's compensated clock and transition weights, and the Map adapter's visual lead, remain the source of the signal. No listener on Tutti, navigation or pin selection reconstructs eligibility. The ensemble controller continues to own membership and its persisted representation.

Miniature geometry already comes from the same orchestra seating data as the Map. The cached miniature now also carries each seat's canonical instrument ID. A Strings miniature therefore has separate Violin, Viola, Cello and Contrabass tracks. An individual miniature shares one track across its seats. Seats with no effective recorded activity stay at their resting colors in either presentation.

## SVG appearance and lifecycle

| Parameter | Final value |
|---|---:|
| Peak core tint toward white, in sRGB | 72% |
| Peak halo fill opacity | 88% |
| Halo radius relative to core radius | 2.2× |
| Resting halo opacity | 0% |
| Core and halo response exponent | 1.1 |
| Scheduled SVG write ceiling | 30 Hz |

The SVG draws the colored radial gradients behind solid cores, with one definition per color per miniature. Each instrument uses the Map's brightness envelope and combined intensity/onset response. Core tint and halo alpha are quantized to percentage steps and cached independently. At a peak, the core lightens and the halo retains its instrument color. Core coordinates, diameters, viewBox, labels and panel dimensions use their existing values. The SVG permits overflow within the existing scroll viewport. The clipping at the scrolling edge remains intentional.

The presenter consumes frames on the existing Map callback, skips steady resting and hidden panels, and settles release according to the existing envelope. Ref cleanup unregisters removed SVGs. Newly mounted and returning miniatures synchronize on their first frame. Seek epochs reset the envelope and reduced motion keeps the miniature at rest. The removal drag clone copies its current tint and halo alpha, rewrites gradient IDs inside the clone, and follows the existing pointer and scroll behavior.

The development-only /dev/liquid-orb manual intensity preview uses the same SVG appearance and includes Cello and Strings, with lower intensity on Cello's neighbors.

## Visual comparisons

Both Chromium captures contain the consolidated Strings miniature and the individual Horn miniature. The bright Cello cluster beside quieter strings demonstrates independent activity inside one family. The larger Map shows the corresponding colors and active groups.

| Viewport | Rest | Peak |
|---|---|---|
| 960 × 600 landscape | [Landscape rest](../reports/map-illumination/stage-10b.3/landscape-rest.png) | [Landscape peak](../reports/map-illumination/stage-10b.3/landscape-peak.png) |
| 430 × 850 portrait | [Portrait rest](../reports/map-illumination/stage-10b.3/portrait-rest.png) | [Portrait peak](../reports/map-illumination/stage-10b.3/portrait-peak.png) |

## Verification

- Chromium with silent Web Audio buffers exercised persisted membership, rest and peak, independent neighbors, geometry and viewport stability, a frozen removal clone with valid gradient references, navigation outside the ensemble, Tutti, family expansion and reconsolidation, pause, seek, resume, playback completion, and Clear. The existing production playback regression and directional gestures across ten viewports also passed. Deterministic listening checks cover pending and cancelled audio plans and crossfades through the shared signal.
- Native Safari with silent buffers checked independent activity, expanded membership across Strings, Woodwinds, Brass and Percussion, navigation, Inspector entry and return, pause release, and cleanup. The settled Inspector had zero Map reader pulls and zero miniature writes in a 1.2 s window. Returning after a seek showed Cello and Horn at peak and Viola at 9% halo opacity. Both browser checks used fixtures. Local recording chunks and the manifest were unavailable.
- The focused presenter test exercises cadence, visibility, seek, reduced motion and detach. Map, listening runtime, Map adapter, ensemble contract, module boundaries, production isolation and production build checks passed.
- Two existing failures reproduced independently of the checkpoint. The full npm test command reached the missing beethoven-7th-2nd_legacy.json fixture. The Chromium standalone reveal test failed to reveal an offscreen consolidated family on both this change and commit d4b6798.

## Performance

A native Safari microbenchmark replayed the same sequence of preallocated input signals for 8,000 calls after 1,000 warm-up calls. The static baseline left the presentation unregistered. The animated comparison used cloned SVG elements. This measures JavaScript presentation and DOM mutations on detached SVGs, including neither style recalculation nor paint.

| Fixture | Static | Animated |
|---|---:|---:|
| Strings, 4 tracks | 0.000125 ms per call | 0.001875 ms per call |
| 4 entries, 13 tracks | 0.000125 ms per call | 0.004125 ms per call |

On the live native Safari page, the 5-track ensemble recorded 144 attribute changes in 19 batches, 34 Map pulls and 14 React commits over 1.20 s. The 13-track case recorded 562 changes in 31 batches, 72 Map pulls and 21 commits over 1.60 s, including a seek and subsequent navigation settling. The steady paused window had zero writes and zero React commits. Chromium also reported zero writes at rest or after Clear. Activity reader counts measure the existing Map pull cadence. Whole-app React counts include the transport and navigation, while SVG updates are imperative and schedule no React work. Frame/GPU timings on low-powered devices remain unmeasured.

ProductionExperience grew from about 93.09 kB to 94.13 kB gzip. The presenter uses the existing audio read and frame callback, and writes presentation attributes without measuring layout or adding filters or render passes.

## Files

The main wiring is in ProductionMap.tsx and rendering/OrchestraScene.ts. The ensemble directory owns cached seat identities, SVG rendering, imperative updates, styles and drag clone references. The Liquid Orb study and existing Chromium production-audio fixture provide deterministic visual validation. The focused presenter test lives in tests/ensemble-illumination.mjs.
