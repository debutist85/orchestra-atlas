# Orchestra Atlas — Startup resource preparation

The opt-in audio-first candidate waits for a decoded orchestra chunk and the Map’s first frame, then gives shared Inspector preparation up to 700 ms. It moved first GLB dispatch about 330 ms earlier after Explore on both networks. Under throttling, the Map opened 1.03 s later and all three instruments took longer to reach the Inspector from navigation. Keep production on the procedural control and use audio-first preparation for further pilots.

## Existing lifecycle and ownership

The production entry uses an outer lazy app shell. Its Map mounts a separate lazy scene module, constructs the Map renderer, binds navigation and artwork, and draws before the audio resource state is a condition for interaction. The existing listening-policy connection starts engine loading. The engine creates a Web Audio context, loads the current recording manifest and gain/activity data, and primes the current audible full-orchestra chunk without starting playback. Focus stems and subsequent chunk windows belong to the existing scheduler. The Map activity reader separately loads its progressive visualization profile. Visual artwork uses its existing lazy, decoded image cache and the font uses swap. These resources can update the Map after its first usable WebGL frame. The control has playback-specific loading and retry affordances and no application-wide Loading gate. [App root](src/app/App.tsx) · [Production shell](src/app/ProductionExperience.tsx) · [Listening policy](src/app/listening-policy/listening-policy.ts) · [Audio engine](src/modules/audio-engine/listening-engine.ts) · [Chunk scheduler](src/modules/audio-engine/resources/chunk-scheduler.ts) · [Map mount](src/modules/orchestra-map/mount-production-map.ts) · [Illustrations](src/modules/orchestra-map/illustrations/illustration-assets.ts)

The control uses the consolidated lazy Inspector, then creates the renderer, generates procedural PMREM, and starts the requested GLB. This experiment retains that control and uses the 128 px precomputed HDR atlas in the two opt-in startup modes. [Benchmark infrastructure](3d-benchmark-infrastructure.md) · [Lazy boundary experiment](3d-lazy-boundary-optimization.md) · [Offline studio](3d-studio-environment-optimization.md) · [Selected atlas](3d-studio-resolution-optimization.md)

```mermaid
flowchart TD
    N[Navigation and entry JS] --> S[Production shell and CSS]
    S --> M[Map scene module and route binding]
    S --> A[Audio engine and manifest]
    M --> F[First Map frame submitted]
    A --> B[Fetch and decode current orchestra chunk]
    F --> G[Essential gate]
    B --> G
    B -->|Audio-first policy| I[Evaluate shared Inspector feature]
    S -->|Concurrent policy| I
    I --> E[Fetch and decode shared studio atlas]
    I --> R[Shared preparation outcome]
    E --> R
    G --> L[Loading optional wait up to 700 ms]
    R --> L
    L --> P[Map interactive]
    P --> X[Accepted Explore]
    X --> Y[Fresh Inspector renderer and cold GLB]
    E --> Y
```

The diagram shows the experiment gate. The procedural control admits interaction after the Map frame and does not wait on shared preparation. The instrumented control and reference builds both leave the startup gate disabled. The Map first-frame mark means WebGL submission returned from its composer. It does not report compositor presentation or guarantee that all artwork has decoded.

## Preparation contracts and implementation

- **Required audio.** Reuse the listening engine's load promise, scheduler, and retry path. A manifest entry alone is insufficient. Startup also checks the bed chunk needed at the current playhead. The engine reports resource readiness even when its audio context is suspended. The existing Play gesture requests context resume. Progressive focus and playback chunk scheduling remain with the engine.
- **Required Map.** Reuse Map construction, route binding and first frame. The Loading presentation keeps the mounted scene inert until the gate opens. Map startup failure has a retry that remounts the scene. The requested instrument route can be restored while Loading, and a deep link into Explore is replayed after the committed gate. The stage and GLB are downstream of accepted Explore.
- **Preferred shared Inspector.** One stable dynamic import promise backs both startup and the existing lazy edge. After evaluation, a fresh entry uses the resolved component directly, so it avoids creating a new React lazy payload and its residual suspension. If an entry starts while import is pending, the stable lazy boundary consumes that promise and the chosen component type stays fixed for that mount. Import rejection is recorded and the feature boundary can show a return action.
- **Preferred shared environment.** Reuse the same decoded CPU cache and pending promise. Feature evaluation exposes the environment loader, so atlas dispatch depends on the feature module. Starting an Inspector later creates a fresh renderer and uploads its own texture. Session generations, shader preparation, first-frame gating and procedural fallback are retained.
- **Coordinator and Loading UI.** The app holds task state and a bounded optional wait. This state owns neither media bytes nor renderer resources. The temporary screen reports required task completion and uses indeterminate progress for the shared phase. After both essential tasks finish, optional work can hold the gate for up to **700 ms**. Failure releases that wait early. Timeout leaves the existing work in flight for the current document. Later Explore can reuse a decoded or pending atlas. A stalled atlas request still has its loader's 20 s fetch timeout. Document disposal abandons UI state and the engine and scene clean up their own resources. [Startup coordinator](src/app/startup-preparation.tsx) · [Feature preparation](src/app/transitions/explore-feature.tsx) · [Atlas cache](src/modules/instrument-inspector/scene/precomputed-studio.ts) · [Session barrier](src/lib/model-inspector/model-session.ts)

## Measurements

Hardware Chromium, fresh browser per run, cold target GLB. The throttled profile applied 80 ms latency and configured download/upload ceilings of 1,250,000/312,500 B/s. The run enrolled 30 policy trials, 10 supplemental control audio captures, 60 first-entry trials, 8 responsiveness trials, 2 active-playback trials, and 1 reduced-motion mobile trial. Two infrastructure failures were excluded. One valid replacement was kept as supplemental after the original timeout trial was validated and enrolled. All timings below are medians. The full tables include ranges and individual instrument results. [Timing tables](reports/experiment-2.2-startup/timing-tables.md) · [Trial CSV](reports/experiment-2.2-startup/samples.csv) · [Machine-readable comparison](reports/experiment-2.2-startup/comparison.json)

| Navigation → readiness | Network | Control | Concurrent | Audio-first |
| --- | --- | ---: | ---: | ---: |
| Map interactive | Ordinary | 572.6 ms | 580.8 ms | 600.6 ms |
| Audio resources | Ordinary | 590.2 ms | 576.8 ms | 577.9 ms |
| Map interactive | Throttled | 894.5 ms | 1,578.3 ms | 1,835.7 ms |
| Audio resources | Throttled | 1,366.9 ms | 1,574.6 ms | 1,371.2 ms |
| Atlas decoded | Ordinary | — | 573.6 ms | 598.3 ms |
| Atlas decoded | Throttled | — | 1,462.4 ms | 1,833.2 ms |

Control audio readings come from the separate follow-up captures, since an earlier Map gate can stop the startup observation before decode. Under throttling, concurrent preparation opened the Map about 257 ms sooner than audio-first, while audio-first finished the required audio about 203 ms sooner than concurrent. Both candidates prepared the shared resources before Map entry in all 20 policy observations. The first-entry matrix used audio-first to limit contention with the initial audio acquisition. In the matrix, the atlas was ready before Map interaction in 27 of 30 candidate runs and was already decoded at Inspector acquisition in 29 of 30. In the remaining throttled Flute run, the optional budget elapsed and Explore reused the pending request.

| First-entry metric | Ordinary control → audio-first | Throttled control → audio-first |
| --- | ---: | ---: |
| Navigation → Map interactive | 562.8 → 607.1 ms | 888.6 → 1,921.2 ms |
| Explore → stage start | 309.4 → 10.4 ms | 308.9 → 10.5 ms |
| Explore → GLB fetch | 350.9 → 17.6 ms | 349.0 → 18.5 ms |
| Explore → Inspector public ready | 1,586.1 → 1,472.5 ms | 4,664.8 → 4,188.1 ms |
| Navigation → Inspector public ready | 2,153.4 → 2,153.9 ms | 5,561.9 → 6,193.4 ms |

Ordinary navigation-to-ready shifted by −222 ms for Clarinet, +1 ms for Trombone, and +496 ms for Flute, whose ordinary GLB transfers varied widely. Under throttling, navigation-to-ready increased by 530 ms for Clarinet, 632 ms for Trombone, and 398 ms for Flute. These comparisons combine early module preparation with the change from procedural lighting to the offline atlas. No startup GLB acquisition or Inspector renderer creation was observed.

The eight responsiveness companions recorded a median longest outgoing Map frame gap of 45.6 → 16.7 ms and pending Inspector gap of 45.6 → 16.8 ms. The longest reveal gap was 9.3 ms in both builds. The median longest gap around Map appearance was 91.9 → 100.3 ms, with a median of two startup Long Tasks in each build.

The static Map JS closure changed from 1,273,218 to 1,273,733 B raw and from 353,627 to 353,861 B gzip. Its CSS stayed at 66,564 B raw. Deferred Inspector JS changed from 165,643 to 167,683 B raw and from 50,716 to 51,606 B gzip. The opt-in gate brings that feature’s JS and CSS forward through its dynamic import, along with a 237,854 B Brotli atlas in Chromium. Completed transfer at the Map gate grew by 292,721 B ordinary and 1,143,741 B throttled in the entry matrix. Some control requests were still in flight at its earlier gate. [Bundle sizes](reports/experiment-2.2-startup/bundle-comparison.json)

## Event and network accounting

The opt-in startup observer records times relative to navigation. Observations cover entry execution, shell commit, audio context creation and state, chunk request/body/decode, audio readiness, first Map frame, interactive gate, feature evaluation and the encoded environment’s browser-delivered body. Playback scheduling has a separate mark after user interaction. Resource Timing shows script and stylesheet response completion and transfer sizes. It cannot isolate JS evaluation cost from scheduling inside the feature resolution interval, or isolate native HTTP decompression CPU time. In the first-entry trials, accepted Explore-to-ready excludes startup, while navigation-to-ready includes startup and the short automation click interval. Profiles used fresh hardware Chromium processes and isolated target GLB caches. [Startup observer](tests/startup-benchmark-observer.js) · [Entry runner](tests/model-performance-browser.mjs)

No recording chunks were present locally. The local proxy supplied a synthetic **480,044 B** 15 s PCM silence fixture over HTTP using the same manifest, chunk URLs and native engine decode path on both builds. The synthetic manifest and activity payloads also stay local. Throttling therefore exercises real shared browser bandwidth, but audio timings and playback quality conclusions are **provisional**. In the desktop fixture the decoded mono bed was approximately **2.88 MB** at the context sample rate. The offline atlas retains **1.5 MiB** of CPU data and adds **1.5 MiB** of GPU texture only after an Inspector stage exists. The audio fetch body and its decode input copy can add about **0.96 MB** transiently before native decoder and cache overhead. These are explicit buffer estimates rather than process heap or GPU measurements. [Silent HTTP fixture](scripts/studio-environment/startup-audio-fixture.mjs)

## Production delivery requirements

Publish immutable, versioned objects for the same raw r186 128 px atlas, including its raw checksum. Brotli and gzip representations should share that checksum after decoding. Give each compressed object correct metadata and route through an HTTPS delivery layer that negotiates accepted encodings or uses explicit versioned variant URLs and cache keys. Serve `Content-Type: application/octet-stream`; send a single matching `Content-Encoding`, encoded `Content-Length` where supplied, and immutable caching for the versioned content. If one URL negotiates both variants, use `Vary: Accept-Encoding` and verify the actual CDN cache key preserves the chosen representation. Keep gzip compatibility for clients that omit Brotli. Validate headers and decompressed checksums from the deployed delivery origin before using it. [Content-Encoding](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Encoding) · [HTTP caching and Vary](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching) · [Cloudflare R2 custom-domain caching](https://developers.cloudflare.com/cache/interaction-cloudflare-products/r2/)

A same-origin media route avoids CORS dependence. A direct R2 or asset-domain fetch needs explicit application origins, `Access-Control-Expose-Headers: Content-Encoding` for the loader, and `Timing-Allow-Origin` for resource measurements. R2 object metadata and its domain alone do not reproduce the local negotiation. The local preview sends uncacheable negotiated fixture responses and remains outside production asset packaging. [R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/) · [Timing-Allow-Origin](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Timing-Allow-Origin) · [Local preview](scripts/studio-environment/preview-brotli.mjs)

## Validation

- Chromium fault probes covered slow essential audio, audio failure and Retry, optional timeout, rapid close and re-entry, atlas failure and procedural fallback, navigation away during startup, and failed feature import with return to Map. The timeout probe verified pending and later decoded reuse. Immediate entry was exercised throughout the matrix. [Fault results](reports/experiment-2.2-startup/prioritized-functional.json) · [Loading screenshot](reports/experiment-2.2-startup/loading-slow-audio.png)
- Hardware Chromium verified the 390 × 844 reduced-motion Clarinet reveal with drawn pixels. During both active desktop playback trials, Play/Pause responded, the playhead advanced across Inspector entry, and the engine decoded later bed and focus chunks. These checks used silence. [Mobile screenshot](reports/experiment-2.2-startup/prioritized-mobile/A-woodwinds-clarinet-1-visible.png)
- Native Safari 27.3 opened the Map at 557 ms, downloaded a single 341,983 B gzip atlas, and decoded it to 1,572,864 B. Play started scheduling only after the actual Play gesture. The playhead advanced through entry and return. Both Clarinet sessions reused decoded data and reached public ready. The first renderer disposed on return. A separate direct Explore load with an atlas HTTP 503 released the gate and reached Inspector ready with procedural fallback. [Safari observations](reports/experiment-2.2-startup/safari-smoke.json) · [Safari screenshot](reports/experiment-2.2-startup/safari-startup-clarinet.png)
- Production and all benchmark variants built, including the independent procedural startup mode. Lint exited successfully with warnings. Composition, Inspector composition, spatial, model-session, model-preparation and instrument resource checks passed. The full suite stopped at the missing local `public/audio/beethoven-7th-2nd/activity/beethoven-7th-2nd_legacy.json` fixture. [Full test log](reports/experiment-2.2-startup/regression-full.log) · [Focused model tests](reports/experiment-2.2-startup/regression-model-session.log)

## Recommendation

Retain the procedural control as the production default. Use audio-first for a follow-up pilot because it protects the required bed chunk. The optional time budget limits how long shared work can block the Map once essentials are ready. Evaluate how much of that work can finish between Map entry and a typical Explore before deciding to hold the Map for it.

The 128 px atlas is technically viable in the tested Chromium and Safari paths. Production integration remains pending delivery verification and validation with authorized recording chunks, including audible continuity. The measured startup regression under throttling weighs against shipping the startup gate as configured. The atlas and gate can be evaluated independently with `studio-128-br` and `startup-procedural`. No assets were uploaded or deployed.

## Reproduction

```sh
out=reports/experiment-2.2-startup
mkdir -p "$out"
# Bake the versioned 128 px atlas if the Experiment 2.1 copy is missing.
sh scripts/studio-environment/bake.sh reports/experiment-2.1-studio/bake-128 --size=128
for variant in control concurrent prioritized; do
  mode=production
  if [ "$variant" != control ]; then mode="startup-$variant"; fi
  VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false npm run build -- \
    --mode "$mode" --manifest --outDir "/tmp/atlas-startup-$variant"
  cp "/tmp/atlas-startup-$variant/.vite/manifest.json" "$out/$variant-final-manifest.json"
done
sh "$out/reproduce.sh" policy
sh "$out/reproduce.sh" single control startup-audio-ordinary \
  --startup=only --targets=woodwinds/clarinet --repetitions=5
sh "$out/reproduce.sh" single control startup-audio-throttled \
  --startup=only --targets=woodwinds/clarinet --repetitions=5 \
  --latency=80 --download=1250000 --upload=312500
sh "$out/reproduce.sh" entry prioritized
sh "$out/finish.sh"
sh "$out/regressions.sh"
node "$out/compare.mjs"
node "$out/format-results.mjs" > "$out/timing-tables.md"
```

The reproduction script uses the local model files and the existing [Stage B1 asset pins](reports/stage-b1-model-benchmark/asset-identity.json). [Reproduction script](reports/experiment-2.2-startup/reproduce.sh)

For native Safari, start the instrumented preview and visit `http://127.0.0.1:4176/`. Click Play, enter Clarinet, return to the Map, and enter again. Inspect `atlasStartupBenchmark.export()` and `atlasModelBenchmark.exportTrial()`. For failure recovery, restart the same command with `ATLAS_STARTUP_ATLAS_FAILURE=1` and visit `http://127.0.0.1:4176/woodwinds/clarinet/explore`.

```sh
ATLAS_STARTUP_AUDIO=silent-http ATLAS_STARTUP_NATIVE_OBSERVER=1 \
  node scripts/studio-environment/preview-brotli.mjs \
  /tmp/atlas-startup-prioritized reports/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br 128
```
