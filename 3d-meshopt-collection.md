# Orchestra Atlas — Experiment 5.3 · Collection-wide exact Meshopt

## Decision

**Stage 11 exact Meshopt assets for a mixed collection.** Fifteen of 16 unique runtime GLBs produced verified exact derivatives. The current 76,671,324 B collection would total 54,297,364 B if all valid derivatives were used, a potential saving of **22,373,960 B (29.2%)**. The recommended mixed set totals **55,033,760 B**, saving **21,637,564 B (28.2%)**. Violin and Viola count once and share the same staged path and checksum. The ordinary production catalogue and public objects remain unchanged. [Collection manifest](reports/experiment-5.3-meshopt/collection.json) · [Experimental catalogue](reports/experiment-5.3-meshopt/candidate-catalogue.json)

## Pinned sources and validation

The Stage A inventory and Stage B browser pins matched for all 16 source URLs, sizes and hashes. All files were SHA-verified before processing. The existing immutable Flute and Violin copies were reused. The remaining originals were downloaded from their pinned runtime URLs into read-only local files. The source manifest records geometry and image payload, unique and instantiated triangles, extensions, source identity and attribution for each model. [Verified sources](reports/experiment-5.3-meshopt/verified-sources.json) · [Stage A inventory](3d-asset-inventory.md) · [Original runtime manifest](reports/stage-a-model-inventory/runtime-asset-manifest.json)

The tool used Meshoptimizer 1.2.0 from the existing offline toolchain and the Three.js r186 bundled decoder for verification. The Flute derivative was reused after verifying its original and derivative pins. A small pipeline extension accepts the catalogue’s camel-case identifiers and counts decoded bytes separately from fallback alignment padding. The independent pass decoded the actual compressed views, compared them byte-for-byte, and checked unchanged non-geometry views and scene JSON. It reconstructed each validated source with the decoded view data and matched the full original SHA-256. Khronos Validator accepted the packages and reconstructed originals. The independent Three.js loader matched primitive counts, textures, instantiated triangle counts and world bounds on all 15. Exact position and index bytes preserve the scale, pivot, orientation and authored camera geometry. [Exact tool](scripts/3d-toolchain/meshopt-exact.mjs) · [Verifier](scripts/3d-toolchain/meshopt-collection-verify.mjs) · [Per-asset checks](reports/experiment-5.3-meshopt/independent-verification.json)

**Cello remains original.** Its unchanged pinned source has two Khronos errors for animation output accessors with buffer-view stride. The candidate generator stopped before encoding Cello. No source geometry, animation or metadata repair was attempted. [Original Cello validation](reports/experiment-5.3-meshopt/cello-original-validator.json)

## Collection savings

The recommendation requires at least 10% and 100,000 B saved per asset. Bassoon, Double Bass, Timpani and Tuba have valid derivatives with marginal savings. The mixed configuration uses their originals. All byte counts are per unique GLB. The decoded geometry estimate equals original geometry payload for every exact candidate. The reduction concerns encoded transfer. Geometry processing and GPU memory still depend on the unchanged decoded model and textures.

| Asset | Original B | Exact B | Geometry original B | Geometry exact B | Images B | Saved B | Saved % | Triangles | Decoded geometry B | Validation / recommendation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Bassoon | 2,731,812 | 2,600,444 | 440,400 | 298,808 | 2,263,346 | 131,368 | 4.8 | 8,200 | 440,400 | Exact verified / original |
| Cello | 1,761,924 | — | 613,248 | — | 1,133,912 | — | — | 10,920 | 613,248 | Source validator failed / original |
| Clarinet | 1,154,284 | 929,816 | 753,524 | 527,769 | 396,708 | 224,468 | 19.4 | 30,814 | 753,524 | Exact verified / compressed |
| Double Bass | 3,227,336 | 3,050,052 | 550,416 | 367,899 | 2,660,731 | 177,284 | 5.5 | 17,416 | 550,416 | Exact verified / original |
| Flute | 14,864,312 | 7,683,364 | 14,448,176 | 7,266,765 | 393,147 | 7,180,948 | 48.3 | 484,340 | 14,448,176 | Exact verified / compressed |
| Harp | 3,017,232 | 1,912,448 | 2,996,474 | 1,885,841 | 8,033 | 1,104,784 | 36.6 | 114,271 | 2,996,474 | Exact verified / compressed |
| Horn | 5,783,676 | 3,210,796 | 4,992,680 | 2,417,474 | 785,407 | 2,572,880 | 44.5 | 160,040 | 4,992,680 | Exact verified / compressed |
| Marimba | 5,976,988 | 4,199,888 | 4,127,812 | 2,349,813 | 1,846,796 | 1,777,100 | 29.7 | 114,001 | 4,127,812 | Exact verified / compressed |
| Oboe | 5,486,884 | 4,089,760 | 4,158,152 | 2,747,173 | 1,303,143 | 1,397,124 | 25.5 | 135,628 | 4,158,152 | Exact verified / compressed |
| Piano | 7,986,736 | 5,558,896 | 6,583,098 | 4,149,530 | 1,392,972 | 2,427,840 | 30.4 | 137,515 | 6,583,098 | Exact verified / compressed |
| Snare Drum | 6,206,828 | 4,849,664 | 3,567,064 | 2,205,729 | 2,628,021 | 1,357,164 | 21.9 | 107,604 | 3,567,064 | Exact verified / compressed |
| Timpani | 3,588,956 | 3,368,944 | 542,056 | 319,067 | 3,038,272 | 220,012 | 6.1 | 11,708 | 542,056 | Exact verified / original |
| Trombone | 4,127,956 | 2,920,780 | 3,283,136 | 2,066,678 | 816,277 | 1,207,176 | 29.2 | 132,096 | 3,283,136 | Exact verified / compressed |
| Trumpet | 1,643,888 | 1,284,328 | 1,096,160 | 734,741 | 541,421 | 359,560 | 21.9 | 45,952 | 1,096,160 | Exact verified / compressed |
| Tuba | 2,215,584 | 2,007,852 | 747,904 | 531,306 | 1,443,927 | 207,732 | 9.4 | 33,600 | 747,904 | Exact verified / original |
| Violin / Viola | 6,896,928 | 4,868,408 | 4,898,772 | 2,868,939 | 1,994,987 | 2,028,520 | 29.4 | 132,278 | 4,898,772 | Exact verified / compressed |

[Compression CSV](reports/experiment-5.3-meshopt/compression.csv) · [Per-asset transformation manifests](reports/experiment-5.3-meshopt/derivatives/) · [Reused Flute manifest](reports/3d-optimization/derivatives/meshopt-exact-flute-5.2/manifest.json)

## Browser confirmation

The experiment used production builds with the existing main-thread Three.js decoder, prepared shared 128 px atlas, per-texture yielding and audio-first startup. Three isolated build settings serve original GLBs, all validated derivatives or the recommended mixed set. The staged lookup occurs in the benchmark build only. All models use the same Inspector and URL-keyed resource cache. The fixtures served SHA-verified static GLB bodies with equal no-store headers over the same loopback origin. No model loads during startup. The browser audio fixture supplies synthetic silence.

All 15 original and compressed desktop overviews reached visible readiness and returned to the Map. Nine screenshot pairs matched pixel for pixel. The other six differed by at most nine pixels per image. The portrait Horn pair matched exactly, Bassoon differed by six pixels, and Snare Drum differed by 218 of 1,316,640 pixels, with 75 differing by more than eight levels. The Snare Drum differences were localized around edges. The independently decoded scene and bounds matched. [Desktop originals](reports/experiment-5.3-meshopt/original-visual/) · [Desktop derivatives](reports/experiment-5.3-meshopt/all-visual/) · [Portrait originals](reports/experiment-5.3-meshopt/original-portrait/) · [Portrait derivatives](reports/experiment-5.3-meshopt/all-portrait/) · [Pixel comparisons](reports/experiment-5.3-meshopt/visual-comparison.json)

Horn represents the geometry-heavy group, Snare Drum has a substantial mix of geometry and images, and Bassoon is texture-heavy with 4.8% whole-file savings. The 10 Mbps and 80 ms runs alternate policy order by round, with three independent cold-target samples per asset and variant. The decode window includes codec promise scheduling and belongs within the broader GLTFLoader parse interval.

The table reports median milliseconds across three runs per cell. The ready interval starts at Explore acceptance. The model-transfer interval includes the local throttled HTTP response.

| Asset | Transfer original → compressed | Parse original → compressed | Compressed decode | Post-transfer original → compressed | Ready original → compressed | Largest pending frame gap, original → compressed medians |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Horn | 4,933 → 2,824 | 28.3 → 27.4 | 10.6 | 120.6 → 119.9 | 5,075 → 2,965 | 16.7 → 9.4 |
| Snare Drum | 5,233 → 4,143 | 29.1 → 33.6 | 15.7 | 221.8 → 228.9 | 5,466 → 4,388 | 16.9 → 24.9 |
| Bassoon | 2,414 → 2,318 | 31.9 → 38.2 | 14.4 | 385.2 → 387.6 | 2,820 → 2,721 | 9.4 → 16.6 |

Transfer savings drove the readiness gains. Snare Drum and Bassoon had higher median pending frame gaps in these runs, with no reported long tasks in the 18 trials. Reveal gaps were around 9 ms. These are desktop observations from a small sample. The raw series preserve minima and maxima, transfers, texture calls and decode counts. [Timing summary](reports/experiment-5.3-meshopt/performance-summary.json) · [57 browser trials](reports/experiment-5.3-meshopt/samples.csv)

Native desktop Safari loaded compressed Horn, showed the Inspector, disposed the renderer on return and reused the decoded asset on the second entry without another decode. Snare Drum, Bassoon and the mixed sequence timed out in browser automation. A separate Bassoon check reached shared environment readiness while the Map remained inert under the loading overlay, before model acquisition. Those trials are inconclusive for model compatibility. [Horn screenshot](reports/experiment-5.3-meshopt/safari-horn.png) · [Horn trace](reports/experiment-5.3-meshopt/safari-horn.json) · [Snare Drum attempt](reports/experiment-5.3-meshopt/safari-snare.json) · [Bassoon attempt](reports/experiment-5.3-meshopt/safari-bassoon.json) · [Mixed attempt](reports/experiment-5.3-meshopt/safari-mixed.json)

## Rights and publication review

Every current optimized licence record still has `requires-review` status. The rights table preserves creator, source URL, recorded licence, original modification notice and new exact-compression notice for all 17 identities. It separates the purchased CGTrader pack, CC BY sources, Violin and Viola’s shared CC0 source, and Piano’s CC BY-NC-SA record. For the purchased pack, review purchase-specific terms, the documented No AI restrictions and whether direct GLB distribution is permitted. For Piano, review the intended noncommercial use and share-alike obligations. Confirm original credit, licence scope and permissible public derivative hosting for the remaining sources. These are review items from project records, with no new legal determination. [Rights and attribution table](reports/experiment-5.3-meshopt/rights.csv)

## Eventual production adoption and rollback

After rights clearance and physical mobile validation, enable the existing shared r186 main-thread decoder through the Inspector setup promise. Keep per-texture yields, the atlas and the 700 ms optional startup budget. For each approved staged asset, use a unique content-versioned public object and a conditional create-only write. Verify HTTP status, encoded size, SHA-256, media type, immutable cache headers, CORS, decoding and visible readiness from the production origin. Update the existing catalogue reference and attribution note for that asset. Change Violin and Viola together so their shared URL and decoded cache identity are preserved.

Roll back any affected asset by restoring its original path and attribution notice. Keep both versions immutable and serve one configured asset URL for each entry. Repeat focused production checks for startup, transition readiness, decoded reuse, compressed/uncompressed switching, cancellation and renderer disposal.

Physical mobile cadence remains unverified. For review, expose the local original and compressed previews to a representative phone through an authorized LAN proxy. In Safari, use fresh documents and the same orientation, playback and preferred-motion setting. Record rAF timestamps and parse/decode overlap for Horn, Snare Drum and Bassoon. Recheck a repeat entry and a compressed-to-original instrument switch. Use local delivery for the CPU comparison and an equivalent constrained network for transfer gains. Real audio continuity remains unverified. The full regression suite has the pre-existing missing legacy activity fixture.

Chromium verified 57 browser trials with zero invalid attempts. Texture preparation call counts matched in every paired overview. Mixed mode switched from compressed Violin to original Bassoon, reused the decoded Violin on repeat, and reused the same model identity for Viola. Horn's default, deterministic rotated and hotspot views matched pixel for pixel. Trusted pointer rotation and zoom changed the projections in both variants. The separate deterministic compressed zoom and named Valves close-up captures could not be paired because Chromium timed out capturing the compressed sequence. [Paired image data](reports/experiment-5.3-meshopt/visual-comparison.json) · [Original Horn interaction](reports/experiment-5.3-meshopt/original-functional.json) · [Compressed Horn rotation](reports/experiment-5.3-meshopt/all-rotated.png) · [Compressed Horn gesture zoom](reports/experiment-5.3-meshopt/all-gesture-zoomed.png) · [Compressed Horn hotspot](reports/experiment-5.3-meshopt/all-hotspot.png)

The ordinary production build, lint, isolation, composition, spatial audio and focused preparation, Inspector and resource checks passed. Lint reported warnings. The ordinary build manifest had no Meshopt decoder chunk. The full suite also logged a sandbox denial for the Vite WebSocket listener before stopping on the missing legacy activity fixture. [Build](reports/experiment-5.3-meshopt/build-production.log) · [Focused checks](reports/experiment-5.3-meshopt/regression-preparation.log) · [Full suite log](reports/experiment-5.3-meshopt/regression-test.log)

## Reproduction

Run from the repository root with the Stage A and B1 JSON pins, the staged Experiment 5.2 Flute derivative, and the 128 px studio bake.

```sh
node scripts/3d-toolchain/meshopt-collection.mjs fetch
node scripts/3d-toolchain/meshopt-collection.mjs
node scripts/3d-toolchain/meshopt-collection-verify.mjs
sh scripts/3d-toolchain/meshopt-collection-benchmark.sh build
sh scripts/3d-toolchain/meshopt-collection-benchmark.sh visual
sh scripts/3d-toolchain/meshopt-collection-benchmark.sh performance
sh scripts/3d-toolchain/meshopt-collection-benchmark.sh mixed
sh scripts/3d-toolchain/meshopt-collection-benchmark.sh interaction
node scripts/3d-toolchain/meshopt-collection-results.mjs
```

For native Safari, start `/tmp/atlas-collection-all` or `/tmp/atlas-collection-mixed` using the local instrumented preview below. Navigate to the instrument Map route and install [the Safari entry probe](scripts/3d-toolchain/meshopt-safari-probe.js). Pass the accessible Explore label’s instrument name to `runMeshoptSafariEntry(name)`. Return and repeat to check decoded reuse. Change instrument selection in the same document for the mixed-mode check.

```sh
ATLAS_STARTUP_AUDIO=silent-http ATLAS_STARTUP_NATIVE_OBSERVER=1 ATLAS_MESHOPT_COLLECTION=1 \
  node scripts/studio-environment/preview-brotli.mjs /tmp/atlas-collection-all \
  reports/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br 128 4177
```

## Checkpoint conclusion

Fifteen exact derivatives are staged locally. Eleven are recommended for the mixed collection, which saves 21,637,564 B (28.2%) against the original pins. The potential saving across all 15 validated derivatives is 22,373,960 B (29.2%). Cello failed source validation. Four valid derivatives fell below the savings threshold. Before production adoption, resolve publication rights, complete the Safari matrix and physical mobile validation, and review the remaining close-up evidence. Restore the legacy fixture and verify real audio continuity before sign-off.
