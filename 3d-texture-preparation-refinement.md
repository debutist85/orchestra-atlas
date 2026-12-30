# Orchestra Atlas — Experiment 4.1 · Conservative texture batching

**Retain the per-texture scheduler and defer further scheduling optimization.** The conservative policy cut Trombone’s median Safari texture phase by 40% and reduced its long frame gaps. It saved only 2 ms on Bassoon and added 5 ms on Violin. Bassoon never batched two textures. The Safari screen did not meet the latency criterion for both primary instruments, so the Chromium confirmation and separate visual and playback suites were skipped as specified.

## Candidate and method

The opt-in candidate yields through the existing rAF and timer mechanism, allows at most two texture initializations, checks elapsed CPU wall time against 2 ms, and caps each multi-texture batch at an estimated 6 MiB. It checks staleness and budget before submitting a second texture. Unknown or oversized uploads run alone. A first call can exceed the batch budget. Ordinary builds continue to yield per texture. The atlas, startup policy, model contents and readiness barrier use the existing paths. [Scheduler](src/lib/model-inspector/prepare-model.ts) · [Benchmark-only policy](src/modules/instrument-inspector/scene/instrument-stage.ts)

Native Safari 27.3 ran five measured entries per instrument and policy at 1024 × 626 CSS px, DPR 2, normal motion, and paused playback. A separate cold entry primed each model. Each measured entry verified decoded model and atlas reuse, a fresh renderer, complete texture initialization, shader completion, first-frame readiness and disposal on return. The cold primes matched the existing pinned paths and byte counts. Policy order followed ABBA blocks of 2, 2, 3 and 3 measured entries, with the lead policy reversed for Bassoon. The previews served silence locally. All 30 measured samples are included.

## Native Safari results

Values in milliseconds, shown as medians unless a range is given. The decoded-cache entries had no GLB downloads to time. The raw samples include texture-to-public-ready timing and separate unmeasured cold primes with download markers.

| Instrument | Texture calls | Batches, control → candidate | Texture phase, control | Texture phase, candidate | Median yield, control → candidate |
| --- | ---: | ---: | ---: | ---: | ---: |
| Trombone | 58 | 58 → 41 | 1,115 (942–1,449) | 672 (583–1,121) | 853 → 515 |
| Bassoon | 37 | 37 → 37 | 634 (612–949) | 632 (611–694) | 446 → 461 |
| Violin | 3 | 3 → 3 | 27 (24–29) | 32 (25–39) | 15 → 20 |

The candidate paired 82 Trombone batches across five entries and none for Bassoon or Violin. Only one of Bassoon’s 185 candidate initialization calls measured below 2 ms. The recorded call durations are CPU-side wall time. GPU execution duration was not measured.

| Instrument | rAF median | rAF p95 | Largest texture-phase gap | Largest pending gap | Largest reveal gap |
| --- | ---: | ---: | ---: | ---: | ---: |
| Trombone | 17 → 17 | 39.4 → 20.3 | 68 → 43 | 28 → 25 | 25 → 22 |
| Bassoon | 17 → 17 | 22.8 → 21.4 | 35 → 43 | 35 → 28 | 21 → 25 |
| Violin | 17 → 17 | 18 → 19 | 17 → 16 | 17 → 17 | 19 → 23 |

Each gap cell shows the median of the five trial maxima. Across Trombone’s five entries, texture-phase gaps above 33, 50 and 100 ms fell from **20 / 8 / 3** to **10 / 3 / 0**. Bassoon’s counts fell from **12 / 5 / 1** to **4 / 0 / 0**, even though its median maximum increased. Violin had zero texture gaps above those thresholds. The measurements show substantial run-to-run variation, including a 176 ms control gap on Trombone and a 71 ms candidate gap. Both are retained.

[Raw Safari entries](reports/experiment-4.1-textures/safari-trials.json) · [Individual batches, initializations and gaps](reports/experiment-4.1-textures/safari-gaps-and-batches.json) · [Trial CSV](reports/experiment-4.1-textures/safari-samples.csv) · [Summary](reports/experiment-4.1-textures/safari-summary.json)

Both benchmark builds, lint, production isolation, and the focused preparation, model session and resource regressions passed. The measured Safari entries verified the offline environment assignment and public readiness. A separate appearance comparison, close-during-preparation browser run, reduced-motion check and active playback check were conditional on passing the screen. Audible continuity remains unverified. [Focused regressions](reports/experiment-4.1-textures/regression-preparation.log) · [Production isolation](reports/experiment-4.1-textures/regression-isolation.log)

## Reproduction

```sh
for policy in control conservative; do
  VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false VITE_TEXTURE_BENCHMARK_POLICY="$policy" \
    npm run build -- --mode texture-benchmark --manifest --outDir "/tmp/atlas-refinement-$policy"
done
atlas=reports/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br
ATLAS_STARTUP_AUDIO=silent-http ATLAS_STARTUP_NATIVE_OBSERVER=1 \
  node scripts/studio-environment/preview-brotli.mjs /tmp/atlas-refinement-control "$atlas" 128 4176
# In a separate shell, set the same atlas path and start the candidate preview.
ATLAS_STARTUP_AUDIO=silent-http ATLAS_STARTUP_NATIVE_OBSERVER=1 \
  node scripts/studio-environment/preview-brotli.mjs /tmp/atlas-refinement-conservative "$atlas" 128 4177
```

Open one native Safari tab for each localhost root and install [the Safari probe](scripts/studio-environment/texture-safari-probe.js) in each console. For each target (`brass/trombone`, `woodwinds/bassoon`, `strings/violin`), run `await runTextureSafariBlock(target, count)` in the foreground tab. Use counts 2, 2, 3, 3 in control/candidate/candidate/control order, reversing the policy order for Bassoon. Save the returned blocks with their `policy` and `count` fields in `reports/experiment-4.1-textures/safari-trials.json`. Run `node scripts/studio-environment/texture-safari-results.mjs` to validate and summarize the samples.
