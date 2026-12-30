# Orchestra Atlas — Stage 2.3 production adoption

## Executive summary

The ordinary production build now uses the audio-first Loading gate and the selected 128 px precomputed HDR studio. The Inspector stays code-split. Both immutable atlas representations were published to the project’s existing public R2 bucket, and public readback matches the original encoded and decoded checksums.

Adoption is **conditional**. Local browser timing uses silent HTTP audio. The project’s real recording chunks were unavailable in the local library, and the full suite still requires the original legacy activity fixture. The application deployment remains out of scope.

## Architecture and implementation

The app shell presents Loading while the production experience imports. The Map owns initialization and its first submitted frame. The listening engine owns the initial bed fetch and decode at the current playhead. It can reach resource readiness with the AudioContext suspended. Play runs through the existing gesture and scheduling path. The coordinator observes readiness, presents Retry for essential failures and enables interaction once the policy is satisfied.

Audio readiness starts evaluation of the shared Inspector feature through one stable dynamic import. The feature starts fetching and decoding the studio atlas. Once both essentials are ready, the coordinator waits up to 700 ms by default for this shared work. Shared errors end the wait early. Timeout preserves pending preparation, which subsequent Explore can reuse. A zero budget still starts shared preparation. The gate does not include subsequent audio windows, artwork, instrument models, Inspector renderers, or GPU environment uploads.

An accepted Explore creates a fresh stage, starts the cold GLB and uses the existing readiness-driven transition. Stage preparation waits on the shared CPU atlas and checks the session generation before assigning the stage’s texture. The 1.5 MiB document CPU cache stores one atlas. Each live stage uploads and disposes its own approximately 1.5 MiB texture. The stage can fall back to procedural PMREM after acquisition, compatibility, or upload failure. Successful offline assignment and fallback are distinguishable in diagnostics. [Startup coordinator](src/app/startup-preparation.tsx) · [Feature boundary](src/app/transitions/explore-feature.tsx) · [Atlas loader](src/modules/instrument-inspector/scene/precomputed-studio.ts) · [Stage adapter](src/modules/instrument-inspector/scene/instrument-stage.ts) · [Architecture](docs/architecture.md#loading-strategy)

## Configuration and historical reproduction

The earlier startup enablement, concurrent preparation, resolution selection and procedural-control modes were removed from the application runtime. The production path requires no experimental flags. `VITE_STARTUP_OPTIONAL_WAIT_MS` accepts a nonnegative millisecond count and defaults to 700. For measurement, the separate `startup-benchmark` build accepts `VITE_STARTUP_BENCHMARK_POLICY=essential` or `zero`. The equivalent control uses the same Loading and essential gate and acquires the precomputed atlas on demand. The zero-wait build prewarms both shared resources and opens at essential readiness. Play, stage ownership and instrumentation are shared across the tested policies.

The incoming branch was `3d-performance-toolchain` at `9beb956bd14a221a9a95f3259fb1ab1f01e43808` with uncommitted experiment changes. The incoming status and changed-file source archive capture that state before adoption. The archive SHA-256 is `a210295a18dba3243b7dc6a67b946d16df18f48110607f8b988323ba95cc6622`. To reproduce the earlier experiments, use that revision in a fresh checkout, extract the archive at its root, and follow the historical report commands using the associated locally retained bake, model pins and scripts. [Incoming status](reports/stage-2.3-adoption/input-status.txt) · [Experiment source archive](reports/stage-2.3-adoption/experiment-source.tar.gz) · [Lazy boundary](3d-lazy-boundary-optimization.md) · [Studio bake](3d-studio-environment-optimization.md) · [Resolution](3d-studio-resolution-optimization.md) · [Startup experiment](3d-startup-resource-preparation.md)

## Publication and delivery

The two objects were written with create-only S3 conditional PUTs to `orchestra-atlas-public`. Both returned 200. Separate gzip and Brotli URLs give each representation its own cache key. The app uses gzip as the single browser-managed runtime representation, including Safari clients that omit Brotli. [R2 conditional writes](https://developers.cloudflare.com/r2/api/s3/conditional-operations/) · [Publication record](reports/stage-2.3-adoption/publication.log)

| Representation | Encoded bytes | Encoded SHA-256 |
| --- | ---: | --- |
| [Gzip runtime](https://pub-b1bf77b1de4041058ea711624e25791a.r2.dev/assets/3d/studio/r186-128-ae0e8394329d5736/studio.rgba16f.gzip.bin) | 341,983 | `6c6bfe8a36180308eafd7c8631ff51d80a375d3020768dfa238e7302fad6409e` |
| [Brotli](https://pub-b1bf77b1de4041058ea711624e25791a.r2.dev/assets/3d/studio/r186-128-ae0e8394329d5736/studio.rgba16f.br.bin) | 237,854 | `35c0cb722a4bde85d99cb3c81f232ec89cc7a4b1c1bda734f18e4e61c87dcad0` |

Both decode to 1,572,864 B and SHA-256 `ae0e8394329d57360df0896f54169678ae46a5f0e13cd2899bc3bdd55a35a078`. Their exact generation metadata records the 384 × 512 CubeUV layout, Three.js r186, linear RGBA16F and sampling details. Both GET responses have the configured `application/octet-stream` media type, matching `Content-Encoding`, encoded `Content-Length`, and `Cache-Control: public, max-age=31536000, immutable`. The existing CORS policy emits `Vary: Origin` and grants the deployed app and `http://localhost:5173` access. It does not expose `Content-Encoding`, so the loader validates a visible encoding when present and always validates the decoded size. The r2.dev origin provides no CDN edge caching. `Timing-Allow-Origin` is absent, so browser Resource Timing cannot expose true cross-origin transfer bytes. No bucket-wide settings were changed. [Gzip headers](reports/stage-2.3-adoption/public-get-gzip.txt) · [Brotli headers](reports/stage-2.3-adoption/public-get-br.txt) · [Independent readback hashes](reports/stage-2.3-adoption/public-integrity.json) · [Generation metadata](scripts/studio-environment/studio-r186-128-metadata.json) · [R2 caching](https://developers.cloudflare.com/cache/interaction-cloudflare-products/r2/) · [R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/)

## Real audio and the legacy fixture

The authorized asset inventory returned the production manifest. It describes 30 AAC chunks per stem with a 15 s window, including the full orchestra and focus recordings. There were no authorized local recording chunks available for the test. The browser runs used the existing local HTTP silent PCM fixture through the normal chunk fetch and native decode. This checks suspension, user-gesture scheduling, position advances and transport controls with synthetic audio. Real bed/focus acquisition, mixing and audible continuity remain pending.

For the audible check once authorized local runtime chunks are available, listen through a focus change and across a 15-second chunk boundary. Enter and leave Clarinet twice during playback. Pause and resume and listen for a restart, gap, click or gain discontinuity. Repeat with a direct Explore route and a nonzero playhead.

The exact legacy `beethoven-7th-2nd_legacy.json` is ignored local data with no tracked path history. The tests expect a complete 50 ms activity profile, gates, shared envelopes and chunk masks. The existing download tool excludes this historic source. The public, private archive and legacy key probes returned 404 for the exact fixture. The current compact activity profiles use 10/20 ms sampling and different schemas. The full suite still stops at the missing file. Its assertions were preserved. Restore the original profile or regenerate from the original authorized analysis inputs and documented historical settings before rerunning. [Inventory investigation](reports/stage-2.3-adoption/legacy-investigation.txt) · [Public manifest](reports/stage-2.3-adoption/public-manifest.json) · [Full regression log](reports/stage-2.3-adoption/regression-full.log)

## Startup comparison and budget

Each policy/network cell used three fresh-browser startup runs. The companion used one Clarinet and one Trombone run for each timing condition, either immediate Explore or a 1.8 s dwell on the selected instrument’s Map. Throttling used 10 Mbps down and 80 ms latency. Startup numbers are medians, in milliseconds except transfer bytes. Optional wait includes the React commit interval after the later essential mark. The feature and atlas timestamps for zero-wait can occur after Map admission.

| Network | Policy | Audio ready | First Map frame | Map interactive | Feature ready | Atlas decoded | Additional wait | Transfer complete at gate |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary | Essential only | 637.8 | 604.7 | 643.5 | — | — | 5.7 | 880,784 B |
| Ordinary | Audio-first, 0 ms | 630.4 | 596.0 | 638.3 | 646.6 | 654.3 | 6.7 | 880,782 B |
| Ordinary | Audio-first, 700 ms | 735.2 | 637.0 | 840.7 | 833.0 | 838.6 | 26.0 | 1,277,375 B |
| Throttled | Essential only | 1,394.4 | 924.3 | 1,399.1 | — | — | 4.1 | 1,046,218 B |
| Throttled | Audio-first, 0 ms | 1,407.5 | 932.5 | 1,412.7 | — | — | 4.7 | 1,046,216 B |
| Throttled | Audio-first, 700 ms | 1,346.2 | 977.7 | 1,966.9 | 1,480.1 | 1,963.9 | 599.8 | 1,624,875 B |

For throttled zero-wait, the startup-only snapshots end before shared work settles. The delayed entry companions observed the completed shared resources. Both audio-first variants recorded zero overlap between acquisition of the required bed body and the start of shared Inspector preparation. The 700 ms variant opened the Map 554 ms later than zero-wait on the throttled fixture. Immediate and delayed model dispatch after Explore was about 316–319 ms for the on-demand essential control and about 18–27 ms for either prewarming policy. The 700 ms candidate did not demonstrate a consistent post-Explore readiness advantage over zero-wait in the small companion. Keep 700 ms as the requested provisional default. Use real audio to check zero-wait first before fixing the deployment policy. The raw per-cell traces and both instrument results are available in the sample records. [Sample CSV](reports/stage-2.3-adoption/samples.csv) · [Metric distributions](reports/stage-2.3-adoption/summary.json)

## Bundle and resource boundaries

The production entry JS is 222,996 B raw and 69,363 B gzip. The selected initial Map’s JS closure is 1,274,105 B raw and 354,154 B gzip, with 66,564 B raw and 14,655 B gzip for its CSS. The previous procedural control closure was 1,273,218 B raw and 353,627 B gzip, with 66,564 B raw CSS. The deferred Inspector is 167,668 B JS and 8,136 B CSS raw, or 51,598 B JS and 2,127 B CSS gzip. Its dynamic import intentionally moves those resources into the startup window after audio readiness. Neither the Inspector implementation nor offline tools are included in the initial closure. No instrument GLB or Inspector renderer is created during the verified startup window. The atlas CPU bytes and stage GPU allocation have separate ownership. [Manifest and bundle analysis](reports/stage-2.3-adoption/bundle.json)

## New instrument and responsiveness baseline

The provisional reference uses hardware Chromium 159 on Apple M1 Pro with ANGLE Metal, a 1200 × 800 viewport, DPR 1, normal motion, paused playback, and no CPU throttling. Each asset used three fresh-browser cold repetitions in seeded round order. All 48 samples passed the pinned identity, cold network fetch, readiness and offline environment checks. The media proxy served the pinned GLB from the existing public origin, while the browser received the gzip atlas from the local preview. The atlas was ready at the Map gate in every broad sample. This reference supports model phase comparisons within the fixture. Startup timings with the real recording and deployed atlas remain pending.

Across the 48 runs, navigation-to-Map was **607.3 ms** median (581.9–763.9 ms), with **1,277,375 B** median completed transfer by the gate. Explore-to-GLB dispatch was **18.1 ms** median (16.6–29.6 ms). Explore-to-reveal was **1,039.6 ms** median (509.7–2,538.8 ms). Clarinet and Trombone median public readiness were 522.1 and 1,292.5 ms. The full baseline includes all 16 asset medians, minima, maxima and ranges. Per-phase statistics and individual records include parse, texture count, preparation, yields, shader work, readiness, reveal and settlement. [Baseline table](reports/stage-2.3-adoption/broad/summary.md) · [Raw JSON](reports/stage-2.3-adoption/broad/trials.json) · [Sample CSV](reports/stage-2.3-adoption/samples.csv) · [Metric distributions](reports/stage-2.3-adoption/summary.json) · [Invalid attempts](reports/stage-2.3-adoption/invalid-attempts.csv)

The separate responsiveness run collected three trials per instrument. Values below are medians of the trial-level statistics, in milliseconds.

| Instrument | rAF median | rAF p95 | Longest gap | Outgoing Map | Pending | Reveal | During texture preparation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Trombone | 8.3 | 9.2 | 17.6 | 16.7 | 17.5 | 9.3 | 9.4 |
| Bassoon | 8.3 | 9.3 | 17.2 | 17.2 | 9.3 | 9.3 | 9.3 |
| Tuba | 8.3 | 9.2 | 25.0 | 17.4 | 9.4 | 9.3 | 9.3 |
| Double Bass | 8.3 | 9.1 | 17.5 | 17.4 | 16.7 | 9.3 | 9.3 |
| Violin | 8.3 | 9.2 | 16.7 | 16.7 | 16.1 | 9.3 | 8.6 |
| Flute | 8.3 | 9.2 | 25.0 | 16.7 | 25.0 | 15.9 | — |

The Flute texture phase was shorter than a full observed frame interval. No trial produced a recorded Long Task or frame gap above 50 ms during the sampled entry-to-settlement window. The raw rAF, overlap and phase intervals are preserved. [Responsiveness JSON](reports/stage-2.3-adoption/responsiveness/trials.json)

## Browser and functional results

- Chromium 159 and Safari 27.3 acquired the published gzip object from the existing CORS-allowed local origin. Both browsers read 1,572,864 decoded bytes and produced the reference SHA-256. The production-loader path assigned the offline texture and rendered Clarinet. The checksum read was a separate request after the Inspector capture. Safari’s startup gate opened before playback, which began on the Play gesture. During two Clarinet entries the stage reused the decoded atlas and recorded one environment acquisition on the network path. The first stage disposed on return and the synthetic playhead advanced. The native 503 probe used procedural PMREM and reached public ready on a direct Explore route. [Chromium artifact](reports/stage-2.3-adoption/chromium-public.json) · [Safari artifact](reports/stage-2.3-adoption/safari-public.json) · [Safari capture](reports/stage-2.3-adoption/safari-clarinet.png) · [Safari fallback](reports/stage-2.3-adoption/safari-fallback.json)
- Three warm decoded-model companions verified cache reuse on Trombone, Bassoon and Violin with a fresh renderer and the shared atlas. The Violin-to-Viola alias trial verified the same pinned source GLB and decoded entry. Each companion observed renderer disposal on return from the priming stage and zero model requests during the measured warm entry. [Decoded and alias trials](reports/stage-2.3-adoption/decoded/trials.json)
- Chromium fault checks passed for slow required audio, essential failure and Retry, optional timeout and pending atlas reuse, atlas 503 and procedural fallback, navigation away, feature import failure, direct Explore during Loading, and closing with a held GLB followed by rapid re-entry. The stale scene disposed before the replacement reached readiness. The opt-in observer recorded no startup model or stage, and the production bundle contains no injected test observer. [Fault results](reports/stage-2.3-adoption/functional.json)
- The 390 × 844 Chromium reduced-motion trial verified drawn Clarinet pixels. The desktop playback companion using synthetic silence advanced across entry and return and responded to Pause and Play. Physical mobile measurements and audible recording validation remain pending. [Mobile capture](reports/stage-2.3-adoption/mobile/A-woodwinds-clarinet-1-visible.png) · [Playback companion](reports/stage-2.3-adoption/active/trials.json)
- Ordinary production and both benchmark builds compiled. Lint exited successfully with warnings. Production isolation, module boundaries, composition, Inspector composition, spatial rules, model session, preparation, resource ownership, transitions and listening runtime checks ran successfully. The full suite stopped at the missing legacy audio profile. [Focused exit results](reports/stage-2.3-adoption/focused-regression-exits.txt) · [Full suite log](reports/stage-2.3-adoption/regression-full.log)

## Acceptance and deployment readiness

The code adoption, public asset publication and local lifecycle validation are complete. Deployment readiness remains conditional on real recording validation. The separate regression blocker requires the original legacy activity fixture or an authentic regeneration. CDN transfer timing requires compatible headers before it can be measured directly in the browser. Physical mobile hardware was unavailable. No public app deployment, GLB changes, scheduler changes or other optimization experiments were performed.

The next optimization experiment after this checkpoint should be adaptive texture preparation. Use the measured texture initialization and yield intervals, pending cadence, and reveal cadence to assess it independently. Carry the audio and delivery limitations into any navigation-to-ready comparison.

## Reproduction

Run from the repository root with the pinned asset identity file from Stage B1 and the selected bake artifacts from Experiment 2.1. The default preview uses the existing pinned model delivery through the Vite media proxy. Its local gzip atlas comes from the checked bake. The script starts a fresh hardware Chromium process for each sample.

```sh
npm run build -- --manifest --outDir /tmp/atlas-adoption-public
node scripts/studio-environment/adoption-bundles.mjs > reports/stage-2.3-adoption/bundle.json
python3 scripts/studio-environment/publish.py reports/experiment-2.1-studio/bake-128
sh scripts/studio-environment/adoption-benchmark.sh baseline
sh scripts/studio-environment/adoption-benchmark.sh companion
sh scripts/studio-environment/adoption-benchmark.sh comparisons
node scripts/studio-environment/adoption-results.mjs
npm test
```

With the authorized runtime manifest, AAC chunks, gain and visual activity JSON supplied under `public/audio/beethoven-7th-2nd`, launch the same policies with `ATLAS_ADOPTION_AUDIO=local-http` and `ATLAS_ADOPTION_OUTPUT=reports/stage-2.3-real-audio`. The preview’s local HTTP mode serves those assets from the workspace. Its missing-file path returns 404.

For a separate public delivery browser smoke, run the preview at an existing CORS-allowed origin. The test preview redirects its atlas URL to the actual published object and still serves the audio fixture locally.

```sh
ATLAS_STARTUP_AUDIO=silent-http ATLAS_STARTUP_NATIVE_OBSERVER=1 ATLAS_PUBLIC_STUDIO_CHECK=1 \
  node scripts/studio-environment/preview-brotli.mjs /tmp/atlas-adoption-production \
  reports/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br 128 5173
node scripts/studio-environment/adoption-functional.mjs http://localhost:5173 public
```

In Safari, open `http://localhost:5173/`, wait for the Map, click Play, enter Clarinet and return twice. Inspect `atlasStartupBenchmark.export()` and `atlasModelBenchmark.exportTrial()`. Continue with the fault probe by restarting the preview with `ATLAS_STARTUP_ATLAS_FAILURE=1` in place of `ATLAS_PUBLIC_STUDIO_CHECK=1`. A direct Explore route should settle with the procedural environment.
