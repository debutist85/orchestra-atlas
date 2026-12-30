# Orchestra Atlas — Experiment 5.2 · Meshopt readiness and Flute adoption

## Decision

**Conditional.** Keep main-thread exact Meshopt as the Flute candidate. The targeted native Safari screen found similar worst parse-overlapping frame gaps to the uncompressed control. One worker improved the limited Chromium CPU stress check, but made Safari readiness slower without a clear cadence gain. The Flute rights record still requires human review, and physical mobile performance remains unverified. The derivative remains staged locally and the production catalogue still points to the original. [Experiment 5.1](3d-meshopt-compression.md) · [Flute rights record](public/licenses/optimized/flute.json)

## Decoder execution audit

Three.js r186's GLTFLoader prefers `decodeGltfBufferAsync`. The bundled Meshoptimizer 1.1 decoder defaults to an empty worker pool, so it runs WASM on the calling thread after its readiness promise. The supported `useWorkers(1)` API enables a Blob worker without a Three.js patch or custom loader. The worker instantiates its own WASM module. The main instance still initializes, and the worker pool can live for the document.

For each worker job, the library copies the compressed view on the main thread and transfers that copy, keeping the original GLB buffer attached. The worker copies data into its WASM heap and transfers a fresh decoded buffer back. For exact Flute, the three submitted compressed slices total about 7.27 MB and produce 14.45 MB of decoded geometry. These are buffer sizes. Peak heap, worker memory retention and native CPU attribution were not measured.

The experiment reused the existing decoder preparation promise and started one worker through shared Inspector preparation. A four-byte decode round trip verified worker readiness. A bounded probe and decode wait prevent unresolved jobs from indefinitely holding an Inspector entry. This matters because the installed worker pool relays codec failures in replies and lacks general worker-error propagation. The worker build requires Blob worker support and compatible deployed CSP. The benchmark branch keeps URL-keyed acquisition, pending and decoded reuse, stage ownership and first-frame readiness. No builds started a Flute GLB before accepted Explore. [Pre-implementation audit](reports/experiment-5.2-meshopt/decoder-audit.md) · [Experimental integration](src/lib/model-inspector/experimental-meshopt.ts)

## Targeted browser measurements

Native Safari 27.3 ran five cold application-cache entries per policy, at 1024 × 664 CSS px, DPR 2, normal motion and paused playback. Policies rotated order across five rounds. Each loopback origin served SHA-verified files with the same no-store policy. Measured entries verified a new model acquisition, decoded atlas reuse and public readiness. HTTP cache isolation was based on fresh documents and the no-store fixture. All samples were retained.

Median milliseconds are shown below. The per-trial maximum frame gap is summarized by its median and observed range.

| Native Safari | Original | Exact, main thread | Exact, one worker |
| --- | ---: | ---: | ---: |
| Decoder initialization | — | 7 | 13 |
| GLTFLoader parse | 18 | 35 | 49 |
| Decode window | — | 19 | 42 |
| Post-download preparation | 97 | 111 | 130 |
| Explore to public ready | 129 | 140 | 159 |
| rAF median | 17 | 17 | 17 |
| rAF p95 | 22.5 | 23.5 | 18.0 |
| Overall maximum frame gap | 52 | 51 | 50 |
| Parse-overlapping maximum gap | 52 (49–58) | 51 (49–51) | 50 (49–60) |
| Pending maximum gap | 17 | 18 | 17 |
| Reveal maximum gap | 18 | 18 | 18 |

Safari gaps above 33, 50 and 100 ms totaled **5/4/0**, **6/3/0** and **7/2/0** respectively. Safari did not expose Long Tasks. Worker creation took 1 ms median, followed by a 4 ms median readiness-probe round trip. Synchronous submissions for the three model buffers took about 1 ms in aggregate. The worker decode window includes job queueing, copying and communication. The probe covers both startup and communication and cannot isolate either WASM execution or transfer time.

Chromium ran two ordinary diagnostic entries and one at 2× CPU throttling per policy. Ordinary median parse-overlap maxima were **12.4 / 16.7 / 8.5 ms** in the same policy order, with Explore-to-ready **118.3 / 121.0 / 114.6 ms**. At 2×, parse-overlap maxima were **24.8 / 42.8 / 15.8 ms**, and overall maxima were **41.6 / 42.8 / 41.7 ms**. No Chromium sample recorded a Long Task or frame gap above 50 ms.

The Safari screen shows an isolated roughly 50 ms parse-overlapping gap with either decoder and the original. The worker costs 19 ms more launch-to-ready than main-thread decoding at the Safari median. One Chromium CPU observation favors a worker but provides limited evidence for a cross-browser default. Main-thread exact is simpler and its local Safari readiness cost of 11 ms versus original is small beside the **5.81 s median throttled improvement** in Experiment 5.1. The 5.81 s came from the earlier controlled network comparison. This checkpoint did not repeat it.

The decoder dependency remains code-split, with 26,486 B raw and 7,248 B gzip for the shared decoder chunk. The worker candidate adds roughly 688 B raw to the measured shell over the main-thread exact build. The ordinary production manifest has no decoder chunk. [Individual samples](reports/experiment-5.2-meshopt/samples.csv) · [Ranges and counts](reports/experiment-5.2-meshopt/summary.json) · [Native trace example](reports/experiment-5.2-meshopt/safari-exact-worker-1.json) · [Chromium worker stress trace](reports/experiment-5.2-meshopt/exact-worker-readiness-cpu/trials.json) · [Bundle records](reports/experiment-5.2-meshopt/bundle.json)

## Exact tool and provenance

The generalized tool accepts a pinned GLB, SHA-256, asset ID, new output workspace and attribution file. It checks the input and existing layouts, preserves supported extension metadata, copies embedded image bytes, and encodes supported vertex and index views in their existing order. It decodes every compressed view with the Three.js decoder and compares its bytes, runs Khronos Validator, compares independent Three.js scene results, and writes a transformation manifest with output checksums and derivative wording. Unsupported extensions, sparse accessors and unsupported geometry layouts fail explicitly. Bad checksum and unsupported extension checks rejected inputs without output artifacts.

The generalized output is byte-identical to Experiment 5.1's exact derivative, **7,683,364 B** with SHA-256 `688f1c22db3cb25935faaf4c5667375a1b158365516eba15e93a6e93ab6da597`. No other instrument was processed. The staged manifest keeps Flute's catalogue ID, creator Tealfox64, source link, CC BY 4.0 as recorded, original modification notice and new exact-compression notice. The existing production attribution and URL remain in place. The source record explicitly marks publication rights as requiring human review. Technical verification does not clear that review. There is no published compressed object or new production Flute baseline. [Reusable tool](scripts/3d-toolchain/meshopt-exact.mjs) · [Staged transformation manifest](reports/3d-optimization/derivatives/meshopt-exact-flute-5.2/manifest.json) · [Validator result](reports/3d-optimization/derivatives/meshopt-exact-flute-5.2/validator.json)

## Regression checks and remaining rollout work

Ordinary production build, production isolation, lint, composition, spatial, focused model preparation, model session and resource tests passed. The full suite stopped at the pre-existing missing legacy audio activity fixture. Browser trials used the silent audio fixture. Real playback continuity, physical mobile performance, public candidate HTTP behavior and production rollout checks remain unverified. [Focused regression log](reports/experiment-5.2-meshopt/regression-preparation.log) · [Full suite](reports/experiment-5.2-meshopt/regression-test.log)

For a physical mobile check, expose the three read-only local preview ports to a representative iPhone through an authorized LAN proxy. Use Safari and the same orientation, DPR, motion preference and paused playback across policies. On each fresh navigation to `/woodwinds/flute`, attach remote Web Inspector, install the entry probe and collect five cold application-cache entries with rotating policy order. Verify the SHA-backed response length, decoded atlas readiness and no model request before Explore. Compare parse-overlapping 33/50/100 ms gaps and pending/reveal cadence. Return to the Map and re-enter once to check decoded reuse and fresh renderer creation. Keep an unthrottled local series for CPU and cadence, then check a representative constrained link for the end-to-end benefit.

After rights clearance and mobile review, an adoption pass can create a new immutable versioned Flute object, verify its hash and length over public HTTP, check media type, immutable caching, CORS and native browser acquisition, then update only Flute's asset reference and derivative notice. Rollback restores the original `3d/flute/flute.glb` path and pinned source hash and disables any adopted decoder startup preparation. User requests should resolve one configured URL per entry. No public assets were written and the application was not deployed.

## Exact reproduction

```sh
node scripts/3d-toolchain/meshopt-exact.mjs \
  --input reports/3d-optimization/baseline/flute.glb \
  --output reports/3d-optimization/derivatives/meshopt-exact-flute-5.2 \
  --asset flute \
  --sha256 b9b98b53a6ca4f3330cacded1dd68c624989f6572535c5452abd73cda5c5dfca \
  --attribution public/licenses/optimized/flute.json
node scripts/3d-toolchain/meshopt-fixture.mjs pins
mkdir -p reports/experiment-5.2-meshopt
cp reports/experiment-5.1-meshopt/pins-original.json reports/experiment-5.1-meshopt/pins-exact.json reports/experiment-5.2-meshopt/
ATLAS_MESHOPT_OUTPUT=reports/experiment-5.2-meshopt \
  sh scripts/3d-toolchain/meshopt-benchmark.sh build original exact exact-worker
ATLAS_MESHOPT_OUTPUT=reports/experiment-5.2-meshopt \
  sh scripts/3d-toolchain/meshopt-benchmark.sh readiness
```

For Safari, run the following command separately for each pair `original 4177`, `exact 4178`, and `exact-worker 4179`. Navigate to the loopback origin's `/woodwinds/flute`, install [the entry probe](scripts/3d-toolchain/meshopt-safari-probe.js), and evaluate `({...(await runMeshoptSafariEntry()), visible: document.visibilityState, userAgent: navigator.userAgent})`. Save each output with `policy` and `round` fields as `reports/experiment-5.2-meshopt/safari-POLICY-ROUND.json`. Rotate the order from original/exact/worker to exact/worker/original to worker/original/exact. Repeat the first two orders for rounds four and five.

```sh
policy=original
port=4177
ATLAS_STARTUP_AUDIO=silent-http ATLAS_STARTUP_NATIVE_OBSERVER=1 ATLAS_MESHOPT_LOCAL=1 \
  node scripts/studio-environment/preview-brotli.mjs "/tmp/atlas-meshopt-$policy" \
  reports/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br 128 "$port"
node scripts/3d-toolchain/meshopt-readiness-results.mjs
```
