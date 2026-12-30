# Startup Loading visibility

## Root cause and fix

Before this change the HTML root was empty, so early navigation could only keep showing the previous document or paint a blank page. Production created Loading after the JavaScript entry executed. Chromium did display that later React view in the production captures. Ordinary development reproduced the reported missing screen. It had an empty Suspense fallback and bypassed the readiness gate, so no Loading element mounted. The production overlay was above the Map when mounted. The gap was at bootstrap, before the overlay existed.

The entry HTML now contains the existing Loading text and progress indicator, with a small inline style shared by the React Loading view. React replaces the HTML through its normal first commit. Suspense and the readiness coordinator use the same presentation in both ordinary development and production. Dedicated development tools keep their own entry paths. The coordinator continues to own essential readiness, Retry, the audio-first shared preparation, and the 700 ms optional wait. The Map remains inert beneath the overlay while essential preparation is pending. There is no minimum display duration or additional readiness state. [HTML bootstrap](index.html) · [React shell](src/app/App.tsx) · [Loading view](src/app/StartupLoading.tsx) · [Coordinator](src/app/startup-preparation.tsx)

## Visual evidence

| Scenario | Before | After |
| --- | --- | --- |
| Throttled development reload | [Blank page](reports/startup-loading-visibility/before-dev/throttled-1-blank.png) · [Map](reports/startup-loading-visibility/before-dev/throttled-2-app.png) | [Loading](reports/startup-loading-visibility/after-dev-recheck/throttled-1-loading.png) · [Map](reports/startup-loading-visibility/after-dev-recheck/throttled-2-app.png) |
| Fresh production navigation | [React Loading](reports/startup-loading-visibility/before-production/fresh-0-loading.png) | [HTML Loading](reports/startup-loading-visibility/after-production/fresh-0-loading.png) · [Map](reports/startup-loading-visibility/after-production/fresh-1-app.png) |
| Warm production reload | [React Loading](reports/startup-loading-visibility/before-production/warm-1-loading.png) | [Loading](reports/startup-loading-visibility/after-production/warm-1-loading.png) · [Map](reports/startup-loading-visibility/after-production/warm-2-app.png) |
| Native Safari with the bed response held | — | [Preparing audio](reports/startup-loading-visibility/safari-loading.png) · [Map admitted](reports/startup-loading-visibility/safari-map.png) |

Chromium filmstrips showed Loading in all ten completed after-change cases across ordinary development and production. Fresh, warm-cache, cache-disabled and throttled reloads were sampled, plus reduced-motion direct Clarinet Explore. Throttling used 80 ms latency and 10 Mbps download. The first cache-disabled throttled development attempt stayed on Loading through the 25-second probe limit. A rerun with a longer observation window captured both Loading and Map admission. The browser can display the previous document briefly during a reload. Filmstrip screenshots represent emitted frames, and Chrome’s paint entries and DOM timestamps are recorded separately.

| After-change case | HTML Loading in DOM | React Loading in DOM | First captured Loading frame | Entry JS | First Map frame | Audio ready | Map admitted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Development fresh | 45 | 351 | 79 | 343 | 2,092 | 1,967 | 2,211 |
| Development warm | 37 | 69 | 52 | 54 | 479 | 486 | 573 |
| Development throttled rerun | 103 | 3,448 | 119 | 3,446 | 14,554 | 13,567 | 15,265 |
| Production fresh | 48 | 250 | 70 | 244 | 934 | 973 | 1,032 |
| Production warm | 57 | 68 | 73 | 64 | 491 | 520 | 535 |
| Production cache-disabled | 11 | 32 | 26 | 31 | 1,079 | 587 | 1,106 |
| Production throttled | 99 | 246 | 111 | 245 | 965 | 1,213 | 1,834 |

Times are rounded milliseconds since navigation from individual captures, not benchmark medians. A DOM timestamp records availability, while the screencast provides visual evidence. Chrome recorded the first contentful paint at 100 ms in the fresh production case, before the 244 ms entry mark. Before the change the equivalent case mounted React Loading at 97 ms after the 91 ms entry mark. [Before development JSON](reports/startup-loading-visibility/before-dev/observations.json) · [Before production JSON](reports/startup-loading-visibility/before-production/observations.json) · [After development JSON](reports/startup-loading-visibility/after-dev/observations.json) · [Throttled rerun JSON](reports/startup-loading-visibility/after-dev-recheck/observations.json) · [After production JSON](reports/startup-loading-visibility/after-production/observations.json)

## Validation

- Native Safari 27.3 recorded first contentful paint at 50 ms, before entry JavaScript at 611 ms. While the test fixture held the audio response, the Map had submitted its first frame and was still inert. Safari displayed Preparing audio. The gate admitted the Map after the fixture decoded and shared preparation completed. The 15-second hold existed only in the local test server. [Safari observations](reports/startup-loading-visibility/safari.json)
- Each completed Chromium startup had one atlas request and no instrument GLB request or Inspector canvas at admission. Direct Explore settled after readiness in both environments under reduced motion. The existing production fault suite also passed slow audio, audio failure and Retry, optional timeout and pending atlas reuse, procedural fallback, feature import failure, navigation away, close during a pending GLB, and direct Explore. [Fault results](reports/startup-loading-visibility/functional.json) · [Slow-audio capture](reports/startup-loading-visibility/loading-slow-audio.png)
- The production build, lint, production isolation, composition, spatial, and listening runtime checks passed. The full suite stopped at the pre-existing missing local legacy audio activity fixture. Browser tests used local silent audio. [Full suite log](reports/startup-loading-visibility/regression-test.log)

## Reproduction

The capture script writes actual Chromium frame PNGs and a timestamped JSON file. The development wrapper starts Vite with its ordinary development config plus the local audio and atlas fixtures. For the production test, build without an experimental mode and serve the output with the same fixtures.

```sh
VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false npm run build -- --manifest --outDir /tmp/atlas-loading-after
ATLAS_STARTUP_AUDIO=silent-http VITE_LOCAL_MODELS=false   node scripts/studio-environment/preview-brotli.mjs dev   reports/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br 128 4176
node scripts/studio-environment/loading-visibility.mjs after-dev http://127.0.0.1:4176
```

Restart the preview with `/tmp/atlas-loading-after` in place of `dev` and run the capture script with `after-production`. For the native held-audio smoke test, add `ATLAS_STARTUP_BED_DELAY_MS=15000 ATLAS_STARTUP_NATIVE_OBSERVER=1` to the preview command and capture the browser during the hold and after admission.
