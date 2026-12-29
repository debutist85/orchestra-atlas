# Orchestra Atlas — Stage 1 3D benchmark infrastructure

The benchmark measures elapsed wall-clock time from an accepted Explore request to the production handoff receiving the Inspector’s first-frame signal. Separate visual trials validate that the model appears after reveal. The results in this checkpoint test the measurement infrastructure. They do not establish an asset performance baseline.

## Run the benchmark

```sh
npm run build -- --outDir /tmp/atlas-model-build
npm run preview -- --outDir /tmp/atlas-model-build --host 127.0.0.1 --port 4174 --strictPort
node tests/composition-browser.mjs --model-performance \
  --url=http://127.0.0.1:4174 --build=production \
  --targets=strings/violin,brass/trombone --scenarios=A,B,C,D,alias \
  --repetitions=1 --output=/tmp/atlas-model-benchmark
```

Set `--revision=<revision>` if the build came from a different checkout. Otherwise the report identifies the runner checkout and whether it was dirty. The URL is the app origin serving normal route fallback. The runner navigates to the selected instrument on the Map and uses pointer input on its production Explore action. It uses the miniature return action between prime and target trials.

| Option | Default and meaning |
|---|---|
| `--url`, `--build`, `--revision` | `http://127.0.0.1:4174`, `production`, runner checkout. Use `--build=development` for dev server runs. |
| `--targets`, `--scenarios` | `strings/violin,brass/trombone`, `A,B,C,D,alias`. Use comma-separated Map routes. Alias always primes Violin and measures Viola. |
| `--repetitions`, `--timeout` | One trial per target/scenario, 90,000 ms per wait. Every repetition has a separate browser profile. |
| `--width`, `--height`, `--dpr`, `--motion` | 1200 × 800 CSS px, DPR 1, `no-preference`. Set `--motion=reduce` to test the reduced-motion path. The Inspector’s existing DPR cap still applies. |
| `--playback`, `--audio` | `paused`, `application`. `--playback=playing` uses production conductor input. `--audio=synthetic` reuses the test fixture's silent Web Audio buffers and synthetic manifest, with the production transport and real model path. Label this separately from real media. |
| `--latency`, `--download`, `--upload`, `--cpu` | No network shaping and CPU multiplier 1. Units are milliseconds, bytes/s, bytes/s and CPU slowdown multiplier. Zero for either rate leaves that direction unlimited. |
| `--chrome`, `--renderer` | Use `CHROME_BIN` or the standard macOS Chrome path. Default `hardware` opens a foreground window. `software` launches headless SwiftShader. The runner checks CDP GPU information and rejects a backend mismatch. |
| `--visual`, `--minimal` | `on`, `off`. Visual mode creates one extra A trial per target. Endpoint-only mode uses A and leaves detail hooks inactive. For overhead checks, disable the visual companions in both runs and compare their timing trials. |
| `--output` | `/tmp/atlas-model-benchmark`. Use separate directories for builds, browsers and treatment conditions. |

The dedicated mode never attaches to the regression runner’s shared port. It launches its own browser on a dynamic port, checks its backend and closes it after each trial. Keep the hardware browser in the foreground. The software path is useful for functional checks. Compare only like-for-like environments.

`trials.json` is written after each trial and contains raw evidence, including unsuccessful trials. `summary.md` reports valid/invalid counts, median, minimum, maximum and range. A trial enters the summary only if the Inspector reached ready, the milestone and playback checks passed, and the intended cache state was verified. Failed or unverifiable trials give the command a nonzero exit status. Visual companions are excluded from timing aggregates.

### Direct and proxy-backed delivery

When R2 rejects localhost, keep the direct-build failure. Configure a separate local production build with the same Vite proxy supplied by the existing environment. This tests browser behavior with production bundles and published model bytes through localhost. It measures the browser-to-proxy path and does not establish deployed Cloudflare delivery timing.

```sh
VITE_MEDIA_URL=/__media npm run build -- --outDir /tmp/atlas-model-proxy-build
npm run preview -- --outDir /tmp/atlas-model-proxy-build --host 127.0.0.1 --port 4176 --strictPort
node tests/composition-browser.mjs --model-performance \
  --url=http://127.0.0.1:4176 --build=production --output=/tmp/atlas-model-proxy-results
```

Set the relative media URL for the **build command only**. The preview server needs its normal upstream `VITE_MEDIA_URL` configuration to proxy to published assets. Unavailable cross-origin Resource Timing fields are left as reported by the browser. The browser Network domain supplies independent transfer/cache evidence. [Resource Timing](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming) · [CDP Network](https://chromedevtools.github.io/devtools-protocol/tot/Network/)

## Instrumentation and measurement boundaries

- The [shared observer](src/shared/utilities/model-observation.ts) opens a trace in the [experience store](src/app/routing/experience-store.ts) after route eligibility is accepted and immediately before the store changes. The observer is installed by the benchmark client before navigation, or manually before Explore. The request ID combines document time origin and request sequence. No report collector, CDP orchestration or console logging ships in the application.
- The [shell lazy import](src/app/ProductionExperience.tsx), [Inspector import](src/app/transitions/ExploreScreen.tsx) and [model import](src/modules/instrument-inspector/InstrumentExplore.tsx) capture the first invocation and resolution per request. Repeated Suspense contenders are coalesced in the trace. An already-resolved React lazy import may have no event for a revisit. A model import promise may resolve from an already-evaluated module. Startup script timings show earlier dependency loads.
- [Stage creation](src/modules/instrument-inspector/rendering/InstrumentModel.tsx), [renderer construction](src/lib/model-inspector/inspection-stage.ts) and [studio setup](src/modules/instrument-inspector/scene/instrument-stage.ts) are nested CPU wall-clock spans. Stage construction excludes later Atlas effect wiring. Resource request occurs after that wiring. Scene attachment and Atlas configuration are separate. [Overview sampling and fit](src/modules/instrument-inspector/composition/overview.ts) are nested inside configuration or subsequent layout work. Individual refits are preserved.
- The [resource loader](src/lib/model-inspector/model-resource.ts) reports miss, pending join or decoded hit. Existing cache state identifies a settled scene when its explicit bytes promise has been released. Fetch call to response availability and response availability to ArrayBuffer fulfillment are distinct. Resource Timing response end and CDP loading finished are independent observations. The main GLTFLoader interval includes parsing, decoding, dependent loads and loader scene construction. Clone is recorded after it. An in-flight join shares the original attempt’s parse and transfer.
- The texture sequence records discovered count, initialization calls and aggregate CPU call and scheduling/yield wall times. The yield immediately before shader compilation is recorded separately. `compileAsync` wall time includes its own scheduling and readiness polling. The trace includes parallel-compile and timer-query availability. Render entry and return describe CPU submission. The nonzero-size frame callback and public handoff callback follow the draw. Absolute application timestamps are in the page’s monotonic clock. CDP timestamps retain their own clock and units. [Session](src/lib/model-inspector/model-session.ts) · [Preparation](src/lib/model-inspector/prepare-model.ts)
- The [Map handoff](src/modules/orchestra-map/mount-production-map.ts) records receipt of public ready, reveal initiation and transition settlement. The total is `public:ready.timeMs - explore:accepted.timeMs`. Overlapping spans are never summed for the total. The first draw can contain lazy uploads and precedes GPU completion and compositing. Exit, failures and timeouts remain in raw exports. A cancelled load can leave shared fetch/decode work running under its original request ID.
- The companion captures settled screenshots with the Inspector canvas visible and temporarily CSS-hidden and compares pixels in the canvas rectangle. The PNG pair supports manual confirmation of the model silhouette and expected scene. This detects meaningful model pixels after settlement and records an upper bound from the screenshot observation. The exact first visible frame remains unavailable. There is no synchronous GPU completion call, WebGL pixel readback, or screenshot capture in the primary trial. [Browser runner](tests/model-performance-browser.mjs) · [Page collector](tests/model-benchmark-observer.js)

## Cache evidence

| Scenario | Setup and verification |
|---|---|
| A · Fully cold entry | Fresh Chromium process and profile; normal Map page; no prior Explore attempt or target GLB trace; stage start, application miss, parse and target network transfer. Startup scripts can load shared dependencies before Explore. |
| B · Code-warm, target-cold | Prime a different resolved GLB, complete return and keep the document. Verify decoded prime, old-stage disposal, no prior target request, target transfer, application miss/parse and new stage. |
| C · Warm HTTP | Prime the exact URL, complete return and navigate to a new document in the same profile. Require a changed time origin, application miss and fresh parse, and a browser memory/disk cache signal. 304 is recorded as revalidation and is excluded from pure C. A network transfer or cache evidence obscured by redirects is unverified. |
| D · Warm decoded | Prime the exact URL and stay in the document after return. Require successful prime decode, old-stage disposal, new stage, settled decoded hit and no new matching CDP request. |
| Alias · Violin then Viola | D with different instrument IDs and identical resolved GLB URL. Keep it as a control outside asset comparisons. |

Service worker control invalidates cache classification. The raw record includes matching requests before and during inspection, resource timing, response headers when observed and the prime timeline. A fresh browser does not reset operating-system caches, CDN cache or driver shader caches. The current renderer is recreated during completed Map return and re-entry, so warm GPU-prepared re-entry is excluded.

## Native Safari procedure

1. Open a native Safari window for the selected build and enable Web Inspector. Record Safari and macOS versions, hardware/device, viewport/DPR, motion, playback, origin, revision, build and any network shaping. Enable Network recording before navigating. For A, start in a verified clean browser cache context and confirm no earlier request for the target/model chunks. If you cannot verify isolation, label the trial as a smoke. Keep the browser cache enabled for C.
2. Navigate to the instrument on the Map and paste the contents of [model-benchmark-observer.js](tests/model-benchmark-observer.js) into the Console before pressing Explore. Read the timeline after settle. For B and D use the same document. For C open a new document on the same origin and paste the collector again before Explore. Save the prime export before leaving.
3. Save a JSON object with the same trial fields. Populate the cache evidence using the request source or transfer/validation status observed in Safari’s Network panel. For B/D also inspect the prime and target application events. Do not infer a cache hit from zero transfer size alone. Mark any inaccessible network timings or backend details unavailable.

```js
JSON.stringify(atlasModelBenchmark.exportTrial(undefined, {
  browser: { product: 'Safari <version>' },
  os: { platform: 'macOS', release: '<version>' },
  hardware: { device: '<model>', cpu: '<chip>' },
  revision: '<build revision>',
  build: 'production',
  playback: 'paused',
  scenario: 'A',
  settings: { latency: 0, cpu: 1 },
  cache: { scenario: 'A', verified: false, evidence: 'Describe profile and Network source' },
  visual: { status: 'not-run' },
  unavailable: { cpuThrottle: 'No equivalent Chromium CPU throttle configured' },
}), null, 2)
```

4. Verify visible presentation in a companion trial by capturing Safari after the Inspector has settled and reviewing the instrument. Leave its exact appearance timestamp unavailable unless supported by separate evidence. Update the visual status and attach the capture. A console-installed collector cannot recover startup entries already evicted from the Resource Timing buffer. Use the Inspector network recording for that history.

## Overhead and limits

Ordinary production does not install a recorder. The optional observer adds basic clock reads and small event objects with no frame loop or extra network requests. At first draw it records submission boundaries. Texture metrics use local accumulators in the existing loop and preserve the original yields. The opt-in GLB body probe adds a promise callback. CDP network observation and low-volume page polling may still perturb scheduling. Use endpoint-only mode to check sensitivity without turning off the primary metric. Small pilots cannot establish statistically that instrumentation overhead is negligible.

No GPU duration, exact earliest display time, image/geometry decoder split or audible playback continuity is inferred from these markers. The silent audio comparison exercises transport and native Web Audio scheduling with synthetic media. Transfer/decode of real recording bytes and audible dropouts remain separate checks.

## Pilot results

The production pilot used hardware Chromium 159 on macOS 27.3, Apple M1 Pro, ANGLE Metal, 1200 × 800 CSS px and DPR 1. The local build compiled production bundles and used the Vite media proxy. Motion was normal and playback paused except in the separately labeled throttle comparison. The direct production build was also tested without the proxy. Its R2 GLB returned HTTP 200 on the wire, but CDP reported `MissingAllowOriginHeader` for the localhost origin and the app reached the expected model error path. The direct trial has no request-to-ready value. This does not establish a deployed-origin CORS or TAO result. [Direct trial](reports/stage-1-model-benchmark/chromium-direct.json)

| Scenario | Evidence | Violin (ms) | Trombone (ms) |
|---|---|---:|---:|
| A | Fresh profile, app miss, network transfer | 1924.9 | 2143.2 |
| B | Other model primed, target miss and network transfer | 1570.6 | 1673.5 |
| C | New document, app miss, disk cache and parse | 451.7 | 1201.8 |
| D | Same document, decoded hit, no GLB request | 398.1 | 865.9 |
| Alias | Violin → Viola, same resolved URL, decoded hit, no GLB request | 400.6 (Viola) | — |

The final matrix has one timing trial per cell and two separately measured companions. A preliminary matrix verified the same cache classes. All nine timing trials in the retained matrix passed the milestone order and cache checks. The D and alias records show a disposed prime stage, a new target stage, texture initialization and shader preparation. The visual companions showed the expected models and yielded 73,359 changed pixels for Violin and 65,495 for Trombone in the visible/hidden comparison. [Raw Chromium trials](reports/stage-1-model-benchmark/chromium-pilot.json) · [Generated summary](reports/stage-1-model-benchmark/chromium-pilot.md) · [Violin capture](reports/stage-1-model-benchmark/A-strings-violin-1-visible.png) · [Trombone capture](reports/stage-1-model-benchmark/A-brass-trombone-1-visible.png)

- **Throttled and playing.** Violin A at 80 ms latency, 1,500,000 B/s down, 500,000 B/s up and 2× CPU slowdown reached ready in **5605 ms paused** and **5866 ms playing** with the same silent fixture. The transport stayed in the requested state and both runs verified target transfer. These are single trials and cannot isolate a playback cost. [Paused raw trial](reports/stage-1-model-benchmark/chromium-throttled-paused.json) · [Playing raw trial](reports/stage-1-model-benchmark/chromium-throttled-playing.json)
- **Endpoint-only overhead check.** Violin A reached ready in **1886.9 ms** with endpoint-only observation and **1924.9 ms** in the detailed retained A trial. The preliminary detailed trial was **1851 ms**. The endpoint-only sample falls within the span of those two detailed samples. This is a coarse sensitivity check with individual runs, not an overhead bound. [Endpoint-only raw trial](reports/stage-1-model-benchmark/chromium-minimal.json)
- **Native Safari.** Safari 27.3 on macOS 27.3 showed published Violin through the local proxy at 1024 × 664 CSS px and DPR 2. The structured observer reported **1816 ms** to public ready and recorded reveal settlement. A separate capture verified visible geometry. The existing Safari session did not establish browser HTTP-cache isolation. This result is an unclassified functional smoke. [Safari raw trial](reports/stage-1-model-benchmark/safari-violin.json) · [Safari capture](reports/stage-1-model-benchmark/safari-violin.png)

- **SwiftShader functional smoke.** A separate headless Chromium run verified the Violin C disk hit, fresh parse and companion pixels. Its raw timings remain outside the hardware results. [Software raw trials](reports/stage-1-model-benchmark/chromium-swiftshader.json)

The detailed A records counted 3 texture initialization calls for Violin and 58 for Trombone. Their accumulated yield waits were 6.5 ms and 456.8 ms respectively. The CPU-side initialization calls took 1.9 ms and 10.0 ms in aggregate. The records demonstrate that the export distinguishes the scheduled sequence from the CPU calls. They do not measure texture upload execution on the GPU.

A final schema smoke verified C and an A visual companion with an ETag, first-render submission interval and settled screenshot observation timestamp. [Schema smoke records](reports/stage-1-model-benchmark/schema-smoke/trials.json)

The JSON, generated summary and captures live under the repository’s local, Git-ignored `reports/stage-1-model-benchmark/` directory.

## Regression checks

| Check | Result |
|---|---|
| Direct and proxy-backed TypeScript/Vite production builds | Passed. Vite retained its large-chunk warning. Checked emitted JavaScript for collector and fixture signatures. Only the optional application observation hooks ship in production. |
| `npm run test:isolation` | Passed module boundaries and production bundle isolation. |
| `npm run test:spatial` | Passed model cache, stage lifecycle, cancellation, preparation and geometry checks. Vite reported the sandbox’s ancillary WebSocket bind warning. |
| `npm run test:composition` and `npm run test:audit-models` | Passed. |
| `ATLAS_INSPECTOR_PRIORITY_ONLY=1 node tests/composition-browser.mjs --stage-65-inspector` | Passed on retry with captures enabled. The first run timed out during the editor’s instrument switch. Untouched HEAD passed its comparison run. |
| `node tests/composition-browser.mjs --stage-five-inspector` | Passed error/retry, first frame, projection, resize, stale replacement, disposal, remount and module isolation. |
| `npm run test:listening:runtime` | Passed synthetic scheduling, bed continuity, retry and activity synchronization. |
| `node tests/instrument-inspector.mjs` | The demonstration-close playback assertion failed. It reproduced on untouched HEAD. |
| `node tests/composition-browser.mjs --stage-four-audio` | Stopped at the landscape footer width/spacing assertion. The untouched HEAD rerun stalled and was stopped, so this browser regression remains unresolved. |
| `npm run lint` and `git diff --check` | Completed. Lint reported existing warnings outside the changed instrumentation. |

## Baseline readiness

The infrastructure can now collect reproducible hardware Chromium app-readiness timings with verified A–D cache conditions and companion visual checks on the proxy-backed production build. Native Safari can export the same application milestones and was validated with a visible model smoke. The full baseline needs an authorized production origin with working asset access, a verified native Safari cache run, repeated measurements and a pinned asset inventory. Deployed delivery timing, exact compositor presentation, and real audible playback continuity remain outside these pilot results.

Application changes are limited to observation hooks. No new dependencies, cache-policy changes, renderer-lifetime changes, model preparation changes, media replacements or deployments were made.
