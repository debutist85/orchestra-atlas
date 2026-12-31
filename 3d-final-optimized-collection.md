# Orchestra Atlas — Experiment 6.2 · Final optimized local collection

**Adopt Bassoon and Tuba for local development. Retain the verified baseline for Snare Drum, Timpani and Trombone.** The final collection is **54,124,896 B across 16 unique GLBs**, down **22,546,428 B (29.41%)** from Stage A and **908,864 B** from the mixed Meshopt stage.

## Offline changes and verification

- **Bassoon.** Reused the approved Experiment 6.1 file at SHA-256 `0fa55dd0d5f69158cab5e5c29cbfdb6d79515b536fa928f508565241c529e27a`. Sixteen near-neutral normal images share a 1×1 linear `[128, 128, 255, 255]` swatch. The original bindings and detailed body normal remain. Experiment 6.1 verified visible readiness, decoded reuse and matched views in Chromium and native Safari. Physical mobile review is pending. [Bassoon evidence and provenance](3d-texture-consolidation.md)
- **Trombone.** Retained the verified exact Meshopt baseline. The rejected channel-packing file and its experiment evidence are archived in the Experiment 6.1 results. Safari's earlier ORM RGB mismatch remains the basis for rejection. [Rejected file](reports/experiment-6.1-texture-consolidation/trombone.meshopt.glb) · [Archived browser evidence](reports/experiment-6.1-texture-consolidation/safari-channel-comparison.json)
- **Tuba.** Normal images #1, #13, #19 and #21 have R/G samples confined to 127–128 and constant B/A at 255. Their five material references now share one linear `[128, 128, 255, 255]` texel. Other normals and materials remain intact.
- **Snare Drum.** Normal #1 has R at 127–128, G at 127–129, B/A at 255 and means of R 127.850 and G 127.954. Replacing it with the same texel removes dither. Its binding remains and the texture count is unchanged.
- **Timpani.** ORM #11 and #14 alone were resized from 512² to 256² by averaging each 2×2 block of decoded linear channel bytes and rounding to the nearest byte. The source PNGs carry no gamma or ICC profile and no sRGB transfer is applied to the data. The separate specular alpha, body normals and head maps remain intact. [Transform](scripts/3d-toolchain/texture-consolidate.mjs)

The independent verifier matched scene metadata, material properties, texture bindings, samplers and non-target images. It matched 62 Tuba, 28 Snare Drum and 20 Timpani non-image views, including all 28 Snare Drum Meshopt streams and their decoded bytes. Three.js scene bounds, draws and triangle counts match across the pairs. Khronos Validator reported zero errors for the three new GLBs. [Source and candidate SHA-256 pins](reports/experiment-6.2-final-textures/manifest.json) · [Independent results](reports/experiment-6.2-final-textures/verification.json)

| Candidate | Whole GLB savings | Estimated mipmapped texture savings | Three.js objects / prep calls |
| --- | ---: | ---: | --- |
| Bassoon, reused | 729,488 B | 21.33 MiB | 37 → 22 |
| Tuba | 179,376 B | 5.33 MiB | 28 → 25 |
| Snare Drum | 62,868 B | 1.33 MiB | 18 → 18 |
| Timpani | 429,456 B | 2.00 MiB | 16 → 16 |

GPU savings are inferred RGBA8 upload footprint with mips. They are per model and are not measurements of GPU allocation or residency. The operation count belongs to each renderer entry.

## Focused browser validation

Chromium and desktop native Safari each completed three matched cold entries and one decoded repeat for every asset and variant. All **48 trials** verified readiness and cache class. Paused playback, synthetic silence and the same 128 px studio environment were used. Chromium used 1200×800 at DPR 1 and reduced motion. Safari used 1024×664 at DPR 2 and normal motion. The **34 paired screenshots** cover the default views, every authored hotspot, fixed close zoom, rotated close zoom and Timpani underside. Each sheet shows baseline, candidate and an amplified difference. [Chromium pairs](reports/experiment-6.2-final-textures/chromium/) · [Safari pairs](reports/experiment-6.2-final-textures/safari/) · [Visual comparison metrics](reports/experiment-6.2-final-textures/visual-comparison.json)

- **Tuba passed.** Bell, Mouthpiece, Valves and the rotating close-up showed no perceptible change in reflective detail. The activation and cache traces confirm three fewer preparation calls. [Safari Valves](reports/experiment-6.2-final-textures/safari/tuba-comparison-valves.png) · [Chromium Bell](reports/experiment-6.2-final-textures/chromium/tuba-comparison-bell.png)
- **Snare Drum failed the visual gate.** Both browsers reveal loss of fine highlight grain on the Batter Head. The measured byte and estimated memory savings do not qualify it for adoption. [Chromium Batter Head detail](reports/experiment-6.2-final-textures/chromium/snare-drum-batter-head-detail.png) · [Safari Batter Head](reports/experiment-6.2-final-textures/safari/snare-drum-comparison-batter-head.png)
- **Timpani failed the visual gate.** The close Pedal view shows softer tread detail. Other views, including the underside, were closer. The Pedal regression alone is sufficient to retain the original. [Chromium Pedal detail](reports/experiment-6.2-final-textures/chromium/timpani-pedal-detail.png) · [Safari Pedal](reports/experiment-6.2-final-textures/safari/timpani-comparison-pedal.png)

The table gives cold medians in milliseconds. The frame-gap column is the median of each trial's largest rAF gap from accepted entry to readiness.

| Browser / model | Texture preparation | Body complete → ready | Explore → ready | Largest pending frame gap |
| --- | ---: | ---: | ---: | ---: |
| Chromium Tuba | 220.1 → 194.1 | 300.2 → 272.6 | 328.2 → 302.4 | 16.6 → 16.7 |
| Chromium Snare Drum | 133.3 → 134.8 | 221.4 → 225.3 | 253.3 → 257.5 | 16.8 → 16.7 |
| Chromium Timpani | 124.0 → 122.3 | 208.0 → 197.2 | 240.0 → 229.2 | 16.1 → 16.6 |
| Safari Tuba | 434.0 → 390.0 | 536.0 → 506.0 | 565.0 → 526.0 | 35.0 → 44.0 |
| Safari Snare Drum | 277.0 → 281.0 | 408.0 → 412.0 | 430.0 → 439.0 | 49.0 → 48.0 |
| Safari Timpani | 233.0 → 234.0 | 335.0 → 350.0 | 359.0 → 374.0 | 43.0 → 44.0 |

Median rAF spacing stayed near 8.3 ms in Chromium and 17 ms in Safari. Tuba preparation and readiness improved beyond the observed ranges for the adopted candidate. Its Safari largest pending gaps ranged from 34–42 ms at baseline and 30–47 ms on the candidate. The gap difference is inconclusive at this sample size. Cold readiness for the rejected models varied across browsers, with overlapping ranges in Safari. Decoded repeats produced no model transfer or parse. Tuba repeat readiness was 279.6 → 265.0 ms in Chromium and 506 → 464 ms in Safari. [All timing samples, cadence and ranges](reports/experiment-6.2-final-textures/timing-summary.json)

## Final collection and rollback

The versioned [collection manifest](reports/experiment-6.2-final-textures/final-collection-v1.json) records the source, rollback and final hashes, texture history, attribution references, licence status, delivery class and publication gates. The canonical local copy lives with the staged assets under `public/3d/instrument-pack-staging/meshopt-final-v1/`. The prior `meshopt-mixed` files are still available. No original or previously staged asset was overwritten.

| Model | Final GLB B | Representation | Intended delivery |
| --- | ---: | --- | --- |
| Bassoon | 2,002,324 | Original geometry + shared normal | protected |
| Cello | 1,761,924 | Original geometry | public |
| Clarinet | 929,816 | Exact Meshopt | protected |
| Contrabass | 3,227,336 | Original geometry | protected |
| Flute | 7,683,364 | Exact Meshopt | public |
| Harp | 1,912,448 | Exact Meshopt | public |
| Horn | 3,210,796 | Exact Meshopt | protected |
| Marimba | 4,199,888 | Exact Meshopt | public |
| Oboe | 4,089,760 | Exact Meshopt | protected |
| Piano | 5,558,896 | Exact Meshopt | unresolved |
| Snare Drum | 4,849,664 | Exact Meshopt | protected |
| Timpani | 3,588,956 | Original geometry | protected |
| Trombone | 2,920,780 | Exact Meshopt | protected |
| Trumpet | 1,284,328 | Exact Meshopt | protected |
| Tuba | 2,036,208 | Original geometry + shared normal | protected |
| Violin / Viola | 4,868,408 | Exact Meshopt | public |

Ordinary local development selects the final stage. This workspace has an ignored `.env.development.local` with `VITE_LOCAL_MODELS=true`. The existing production setting remains remote. Restart development with `VITE_LOCAL_MODEL_SET=mixed npm run dev` to select the previous stage. I verified both development route choices, the shared Violin/Viola URL, the local-mode build and the exclusion of both staged directories and their routes from the remote build. Production isolation, composition and lint with existing warnings passed. [Isolation check](reports/experiment-6.2-final-textures/production-isolation.log)

## Publication prerequisites

The manifest records public, protected or unresolved as intended delivery classes and retains the existing review status for each identity, including both credits for the shared Violin/Viola object. Technical validation does not resolve any licence review. Piano stays unresolved pending confirmation of NonCommercial use, ShareAlike obligations and the embedded logo. Confirm attribution and approved delivery rights for the exact final hashes before publication.

Validate the affected models on physical mobile Safari with representative screen sizes and real audio continuity through enter, return and repeat. For protected publication, pin each approved final GLB before packaging, verify decrypted checksums, and validate access, origin policy, cache headers, mobile browser decryption and Inspector readiness on the intended domain. Keep a private rollback copy and use create-only writes when publication is separately authorized. No candidate was encrypted or uploaded. No Worker, production catalogue or Vercel deployment changed.

## Reproduction

```sh
ATLAS_TEXTURE_PHASE=6.2 node scripts/3d-toolchain/texture-consolidate.mjs
ATLAS_TEXTURE_PHASE=6.2 node scripts/3d-toolchain/texture-consolidation-verify.mjs
```

Set `ATLAS_TEXTURE_PHASE=6.2` on both Experiment 6.1 preview processes and the visual and results scripts. Use Tuba, Snare Drum and Timpani as the existing browser benchmark targets. Run scenario A diagnostic for each of three matched cold rounds and scenario D for one decoded repeat per asset and variant. Use the same synthetic audio fixture, baked studio atlas and local staging scope. [Experiment 6.1 preview procedure](3d-texture-consolidation.md#reproduction)

After review, run `node scripts/3d-toolchain/stage-final-textures.mjs` to re-create the pinned final stage. This copies the approved Bassoon and Tuba files and verifies every final file against its manifest. The stage script does not invoke either texture transformer.
