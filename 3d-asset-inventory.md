# Orchestra Atlas — Stage A runtime 3D asset inventory

## Executive summary

The configured public R2 origin served **16 unique runtime GLBs for 17 instrument identities**. All 16 returned HTTP 200, matched their catalogue SHA-256 records, and parsed with the installed Three.js loader. Violin and Viola share one URL and checksum. No other selected URLs or full-file hashes are shared.

The unique runtime set totals **76,671,324 bytes (73.12 MiB)**. Flute is the largest file and the geometry outlier. Timpani leads encoded image bytes, Bassoon leads estimated decoded and mipmapped image footprint, and Trombone leads distinct image and parsed texture-object counts. Clarinet is the smallest transfer. These are separate workload profiles for Stage B.

[Structured inventory](reports/stage-a-model-inventory/instrument-models.json) · [Comparative CSV](reports/stage-a-model-inventory/instrument-models.csv) · [Pinned runtime manifest](reports/stage-a-model-inventory/runtime-asset-manifest.json)

## Runtime catalogue and rights

The audit resolved the live instrument catalogue through the same selected license records used by the Inspector. With the workspace’s `VITE_LOCAL_MODELS=false`, the production path is the configured public media base plus the selected `3d/…` path. The equivalent development route uses `/__media/3d/…`. The table shows paths relative to the media base. The manifest includes the full URL and bucket object key, including the `assets/` prefix. Local runtime alternatives under `public/3d/` were absent for every identity. Only its placeholder was present. A workspace scan found no local GLB, glTF or Blender source files outside generated/build directories. [Catalogue](src/modules/orchestra-map/catalog.ts#L6) · [Asset selection and delivery](src/modules/instrument-inspector/content/explorable-instruments.ts#L174) · [Media URL resolution](src/shared/utilities/media-url.ts#L16)

All selected license records carry `requires-review`. The inventory preserves creator, source URL, license URL, attribution flag, modifications and provenance as recorded. The licensed pack records use AmstadDigital’s Royalty Free License (no AI) label. The source bundle `untitled.blend`, its instrument roots and export workflow are documented. Other documented originals or previous derivatives include the scanned violin donor, the earlier R2 Flute and Contrabass and the source filename for Harp. Piano and Marimba have documented source listings and earlier derivative hashes. None of these masters or prior copies was verified present in this checkout. The report makes no rights determination. [Selected records](public/licenses/optimized) · [Historical exports and sources](docs/instrument-model-exports.md)

The overview column shows explicit landscape and portrait overrides. Where it says default, the Inspector uses its existing composition fallback and instrument camera configuration. Each identity, including Viola, retains its own hotspot file and authored hotspot camera records. The structured inventory includes the exact references, camera values, hotspot IDs and focus keys. [Overview definitions](src/modules/instrument-inspector/composition/definitions.ts#L48) · [Hotspot files](src/modules/instrument-inspector/content/hotspots) · [Focus compositions](src/modules/instrument-inspector/composition/hotspot-compositions.json)

| Instrument identity | Runtime GLB path | Creator and recorded license | Overview | Hotspots |
|---|---|---|---|---:|
| Violin · `violin` | `3d/violin/violin.glb` | Virtual Museums of Małopolska · CC0 1.0 | Both | 3 |
| Viola · `viola` | `3d/violin/violin.glb` | Virtual Museums of Małopolska · CC0 1.0 | Default | 3 |
| Cello · `cello` | `3d/cello/cello.glb` | AmstadDigital · Royalty Free License (no AI) | Default | 2 |
| Contrabass · `doubleBass` | `3d/double-bass/double-bass.glb` | AmstadDigital · Royalty Free License (no AI) | Both | 2 |
| Flute · `flute` | `3d/flute/flute.glb` | Tealfox64 · CC BY 4.0 | Both | 2 |
| Oboe · `oboe` | `3d/oboe/oboe.glb` | AmstadDigital · Royalty Free License (no AI) | Default | 2 |
| Clarinet · `clarinet` | `3d/clarinet/clarinet.glb` | AmstadDigital · Royalty Free License (no AI) | Both | 2 |
| Bassoon · `bassoon` | `3d/bassoon/bassoon.glb` | AmstadDigital · Royalty Free License (no AI) | Both | 2 |
| Horn · `horn` | `3d/horn/horn.glb` | AmstadDigital · Royalty Free License (no AI) | Both | 3 |
| Trumpet · `trumpet` | `3d/trumpet/trumpet.glb` | AmstadDigital · Royalty Free License (no AI) | Default | 3 |
| Trombone · `trombone` | `3d/trombone/trombone.glb` | AmstadDigital · Royalty Free License (no AI) | Both | 3 |
| Tuba · `tuba` | `3d/tuba/tuba.glb` | AmstadDigital · Royalty Free License (no AI) | Default | 3 |
| Pitched percussions · `pitchedPercussion` | `3d/marimba/marimba.glb` | 3D Vault · CC BY 4.0 | Default | 2 |
| Unpitched percussions · `unpitchedPercussion` | `3d/snare-drum/snare-drum.glb` | AmstadDigital · Royalty Free License (no AI) | Default | 2 |
| Timpani · `timpani` | `3d/timpani/timpani.glb` | AmstadDigital · Royalty Free License (no AI) | Both | 2 |
| Piano · `piano` | `3d/piano/piano.glb` | Amatsukast · CC BY-NC-SA 4.0 | Both | 2 |
| Harp · `harp` | `3d/harp/harp.glb` | Selkynae · CC BY 4.0 | Both | 2 |

## Retrieval and provenance

On **2026-12-29 UTC**, the audit requested each unique public object once into a fresh staging directory, preserving the `3d/…` hierarchy beneath `/tmp/atlas-stage-a.QqCge5/models`. It used public GETs with `Accept-Encoding: identity` and `Origin: http://localhost:5173`, using documented media configuration and no private storage credentials. Each successful body was saved as received and matched both its response content length and the selected record’s SHA-256. The manifest preserves the exact ETag and Last-Modified header rather than treating ETag as a checksum. The audit did not request master files or mutate production asset paths. [Public media setup](docs/asset-downloads.md) · [Manifest](reports/stage-a-model-inventory/runtime-asset-manifest.json)

All observed responses declared `model/gltf-binary`, `Cache-Control: public, max-age=300, must-revalidate`, and `Vary: Origin`. All returned `Access-Control-Allow-Origin: http://localhost:5173`. They exposed Content-Length, Content-Range, Accept-Ranges, ETag, CF-Cache-Status and Age by name, but **the actual Age and CF-Cache-Status headers were absent**. Cloudflare’s server and ray headers identify the delivery infrastructure without establishing an edge hit. Content-Encoding and Timing-Allow-Origin were absent on every observed response. This sample establishes headers for the probe origin. Stage 1’s direct test from `http://127.0.0.1:4174` separately recorded `MissingAllowOriginHeader`. The deployed app origin and a browser’s cross-origin timing fields were not re-tested. In the manifest a null header means absent on a received response. A missing response would mark headers unavailable. [Stage 1 direct result](reports/stage-1-model-benchmark/chromium-direct.json)

## Method and accounting

- The existing offline inventory reads GLB lengths, JSON chunks, BIN chunks, bufferViews, accessors and embedded image headers. It hashes whole files and image bytes. It records external dependencies without fetching them. None of the 16 GLBs depends on external files.
- BIN accounting partitions physical intervals once. Bytes referenced by mesh attributes, indices, sparse data and applicable compression ranges go to geometry. Image bufferView ranges go to images. Other declared views, cross-category overlaps, uncovered gaps and BIN bytes beyond the declared buffer are separate buckets. The declared geometry-view sum is also listed as a reference count of bytes and can include overlap. None of the pinned GLBs had cross-category overlap. Uncovered gaps can include inter-view alignment and cannot be identified as padding from the file alone. Trailing JSON whitespace is recorded as padding within the JSON chunk. [Container and range logic](scripts/lib/gltf-inventory.mjs)
- Unique stored vertices and indices count distinct POSITION and index accessor IDs once. Unique triangles collapse repeated geometry definitions that reference the same accessors, while scene counts expand each mesh instance. Neither measures vertex shader invocations. Accessor types, component enums, strides and morph/extension records are available in JSON.
- Image footprint estimates use 4 bytes per pixel per unique stored source. Estimated mipmapped upload footprints use RGBA8 and the actual mip-chain dimensions requested by the effective sampler, keyed by source, effective sampler and inferred material color-space role. Browser decode residency and GPU memory can differ. The standalone Three.js validation uses a header-only bitmap shim and no renderer. It reports parsed texture objects, scene-space bounds and triangle parity. [Three.js validation](scripts/lib/gltf-verify.mjs)

| File accounting across the 16 assets | Bytes |
|---|---:|
| GLB header and chunk headers | 448 |
| JSON chunks, including 22 bytes trailing whitespace | 224,276 |
| BIN geometry ranges | 53,799,072 |
| BIN embedded image ranges | 22,647,100 |
| Other declared BIN ranges | 32 |
| Shared-category BIN ranges | 0 |
| Unattributed BIN gaps | 372 |
| BIN trailing alignment bytes | 24 |
| Other GLB chunks | 0 |
| **Total** | **76,671,324** |

## Comparative asset profiles

Sizes are MiB. The triangle column is the default-scene count and the vertex column is uniquely stored POSITION vertices. Texture definitions, image sources and parsed texture objects measure different things. Full, independently sorted rankings for every metric are in the inventory JSON.

| Asset | File | Geometry | Encoded images | Triangles | Vertices | Materials / primitives | Textures / images / parsed objects | RGBA / mipmapped estimate |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Flute | 14.18 | 13.78 | 0.37 | 484,340 | 269,878 | 2 / 26 | 1 / 1 / 1 | 2.00 / 2.67 |
| Piano | 7.62 | 6.28 | 1.33 | 137,515 | 96,642 | 5 / 5 | 14 / 14 / 14 | 10.25 / 13.67 |
| Violin | 6.58 | 4.67 | 1.90 | 132,278 | 107,634 | 1 / 2 | 3 / 3 / 3 | 6.00 / 8.00 |
| Unpitched percussions | 5.92 | 3.40 | 2.51 | 107,604 | 91,295 | 7 / 7 | 22 / 18 / 18 | 21.00 / 28.00 |
| Pitched percussions | 5.70 | 3.94 | 1.76 | 114,001 | 68,995 | 1 / 1 | 3 / 3 / 3 | 6.00 / 8.00 |
| Horn | 5.52 | 4.76 | 0.75 | 160,040 | 85,972 | 2 / 2 | 8 / 8 / 8 | 14.00 / 18.67 |
| Oboe | 5.23 | 3.97 | 1.24 | 135,628 | 104,512 | 3 / 24 | 13 / 10 / 10 | 19.00 / 25.33 |
| Trombone | 3.94 | 3.13 | 0.78 | 132,096 | 77,830 | 16 / 16 | 64 / 58 / 58 | 24.25 / 32.33 |
| Timpani | 3.42 | 0.52 | 2.90 | 11,708 | 14,744 | 5 / 5 | 16 / 16 / 16 | 31.00 / 41.33 |
| Contrabass | 3.08 | 0.52 | 2.54 | 17,416 | 13,935 | 9 / 9 | 27 / 24 / 24 | 34.00 / 45.33 |
| Harp | 2.88 | 2.86 | 0.01 | 114,271 | 72,214 | 10 / 10 | 1 / 1 / 1 | 0.06 / 0.08 |
| Bassoon | 2.61 | 0.42 | 2.16 | 8,200 | 12,225 | 18 / 18 | 70 / 37 / 37 | 39.00 / 52.00 |
| Tuba | 2.11 | 0.71 | 1.38 | 33,600 | 18,479 | 17 / 17 | 59 / 28 / 28 | 31.00 / 41.33 |
| Cello | 1.68 | 0.58 | 1.08 | 10,920 | 10,046 | 1 / 1 | 3 / 3 / 3 | 6.00 / 8.00 |
| Trumpet | 1.57 | 1.05 | 0.52 | 45,952 | 25,639 | 3 / 3 | 12 / 12 / 12 | 11.00 / 14.67 |
| Clarinet | 1.10 | 0.72 | 0.38 | 30,814 | 17,770 | 2 / 2 | 8 / 8 / 8 | 9.00 / 12.00 |

### Geometry and material structure

Flute leads with **484,340 triangles**, **269,878 stored vertices**, **26 primitives** and **14,448,176 geometry bytes**. It has two material definitions and one image. Piano is second on geometry bytes. Horn ranks second on triangles. Oboe has **24 primitives and three materials**, making it a useful fragmentation candidate. Bassoon has the least geometry by both size and triangles, yet it has **18 materials and primitives**. Marimba offers a useful contrast with 114,001 triangles in one primitive. Cello has 106 nodes with one mesh, so node count alone gives a poor draw estimate.

All 16 files use uncompressed glTF geometry buffers. No Draco, Meshopt or `KHR_mesh_quantization` was found. All textures use PNG or JPEG payloads, with no native GPU-compression container. Existing image encoding and prior size reductions are already reflected in the checksummed runtime files. Geometry totals from glTF metadata matched installed Three.js for all 16. The inventory includes per-primitive material links, alpha modes, texture semantics and material extensions. Among these GLBs, Piano declares a blend material, all other material definitions are opaque, and the examined material definitions are double-sided. The exact-definition check, ignoring names, found no duplicate material definitions. Specular extensions are common and Bassoon and Oboe use clearcoat. Texture roles, material flags and primitive structure can create shader and draw variation. The inventory does not count runtime program variants, render passes or actual GPU draws.

### Textures and images

Timpani has the largest encoded image payload at **3,038,272 bytes**, followed by Contrabass and Snare drum. Bassoon has the largest RGBA image and mipmapped configuration estimates at **39.00 MiB** and **52.00 MiB**. It declares **70 textures** but has **37 images and 37 parsed texture objects**, with 35 images at 512², one at 1024² and one 1×1. Trombone uses more objects at smaller dimensions. Tuba also demonstrates significant reuse of image sources. Harp’s single 128² image is only **8,033 encoded bytes** even though it has 114,271 triangles. Clarinet offers the lightest complete transfer and an eight-object texture workload.

The 16 models have no within-file exact duplicate image payload groups and no wholly unreferenced texture/image definitions under the declared material references. Some textures share one image and several roles refer to one map. This does not imply redundancy because samplers, material roles, transforms and color-space requirements matter. The JSON includes source hashes, image dimensions, per-image encoded sizes and referenced sampler settings. No exact image-content hash was shared between the pinned GLBs. The GLBs package their own bytes and the runtime cache is URL-keyed.

### Spatial compatibility

The default-scene measurements use world-transformed vertex positions before Atlas applies its presentation transforms. The inventory includes bounds minima and maxima, centers, origin, scene root node IDs, authored local matrices or translation/quaternion/scale triples and the linked Atlas camera and composition references. glTF uses right-handed coordinates with +Y up and +Z forward. File units are conventionally meters, but the differences here show why these values cannot be read as instrument measurements. Later comparisons should check the raw coordinate convention, extrema, scale, root transforms, hotspot locations and authored framing in both profiles.

| Asset | Default-scene bounds dimensions X × Y × Z (GLB units) |
|---|---:|
| Bassoon | 1.2314 × 1.6858 × 0.2774 |
| Cello | 7.5050 × 27.9280 × 4.8661 |
| Clarinet | 1.3374 × 1.6296 × 0.2290 |
| Contrabass | 0.9073 × 2.6576 × 1.1057 |
| Flute | 1.5711 × 1.2079 × 29.4547 |
| Harp | 0.7403 × 1.7793 × 0.9994 |
| Horn | 0.6218 × 0.8102 × 1.3295 |
| Pitched percussions | 314.2511 × 101.3725 × 119.3526 |
| Oboe | 1.4734 × 1.9551 × 0.2035 |
| Piano | 3.9135 × 4.5665 × 4.8135 |
| Unpitched percussions | 1.6824 × 2.3997 × 1.6479 |
| Timpani | 1.5486 × 1.8115 × 1.6386 |
| Trombone | 2.1854 × 0.4855 × 1.1380 |
| Trumpet | 1.7347 × 0.5776 × 0.9773 |
| Tuba | 1.1043 × 2.0797 × 1.2196 |
| Violin | 0.2830 × 0.6111 × 0.0849 |

## Violin and Trombone

| Structural measure | Violin | Trombone |
|---|---:|---:|
| GLB bytes | 6,896,928 | 4,127,956 |
| Geometry bytes | 4,898,772 | 3,283,136 |
| Image bytes | 1,994,987 | 816,277 |
| Default-scene triangles | 132,278 | 132,096 |
| Materials / primitives | 1 / 2 | 16 / 16 |
| Material texture references | 4 | 80 |
| Texture definitions / images / exact distinct image payloads | 3 / 3 / 3 | 64 / 58 / 58 |
| Parsed material texture objects | 3 | 58 |
| Stage 1 preparation initialization calls | 3 | 58 |

Violin’s material has base-color, normal, occlusion and metallic–roughness references. Four references resolve to three textures. Trombone’s 16 materials each reference those same four roles plus the specular intensity map. Its 64 texture definitions reference 58 images, with five images referenced by multiple definitions. For these two files, counting distinct image bufferView plus sampler-definition keys gives **3 and 58**, matching the standalone loader result. Three.js caches texture loading by source and sampler. Under other assets or extensions it may clone textures for higher UV channels or texture transforms. The Inspector’s preparer counts distinct Three.js texture objects on the loaded scene’s materials using a Set. Metallic and roughness slots may point to one object. No duplicate image hashes were needed to explain the discrepancy. [Installed loader](node_modules/three/examples/jsm/loaders/GLTFLoader.js#L3287) · [Runtime texture preparation](src/lib/model-inspector/prepare-model.ts#L18)

The published Violin and Trombone ETags and body sizes match the Stage 1 hardware proxy-backed A samples. Stage 1 had no body hash, so this provides version evidence rather than a byte-for-byte comparison against the archived browser responses.

| Stage 1 scenario A observation (ms) | Violin | Trombone |
|---|---:|---:|
| Explore request to ready | 1924.9 | 2143.2 |
| Resource Timing first response to response end | 944.9 | 974.2 |
| App response available to ArrayBuffer fulfillment | 952.6 | 977.4 |
| Aggregate GLTFLoader parse and decode | 25.1 | 32.5 |
| Texture sequence elapsed | 8.5 | 466.9 |
| Accumulated scheduled texture yields | 6.5 | 456.8 |
| CPU texture initializer calls | 1.9 | 10.0 |
| Shader compilation promise elapsed | 23.4 | 26.0 |
| First renderer call to CPU return | 2.2 | 3.2 |

The similar triangle counts and different material/texture structures make this pair valuable. The smaller Trombone body took slightly longer to receive in the sampled proxy runs, so file length alone did not explain network time. Trombone’s aggregate parse was slightly longer despite fewer geometry and image bytes. Its distinct object count explains the number of scheduling opportunities in the current texture loop. The trial shows far more elapsed yield wait, while CPU initializer time is much smaller. Shader and first-render return intervals include driver submission and implementation overhead. More material roles and primitive submissions are plausible contributors but the samples do not establish attribution or exact GPU time. All intervals are measured within their own trial. [Stage 1 raw trials](reports/stage-1-model-benchmark/chromium-pilot.json) · [Measurement semantics](3d-benchmark-infrastructure.md#instrumentation-and-measurement-boundaries)

## Stage B benchmark matrix

**Tier 1 — Broad screening.** Use three independent A trials for all 16 unique published URLs on hardware Chromium with a pinned production build, fixed visible viewport/DPR, normal motion, paused transport and unthrottled network. Use the existing proxy-backed route first and group its results separately from direct delivery. Run a separate visual companion for each asset. Repeat borderline or highly variable results and report medians, range and invalid-cache counts. Run Viola as a targeted alias control, without including it as an independent asset in the ranking.

**Tier 2 — Detailed investigation.** Begin with five verified repeats per available A–D cell in hardware Chromium. Use these six distinct representatives.

| Model | Workload it represents |
|---|---|
| Violin | Existing reference, low texture-object count with a substantial geometry payload |
| Trombone | Existing high-texture-object reference and many material roles |
| Flute | Largest file and strongest geometry outlier, with one texture |
| Timpani | Highest encoded texture payload |
| Bassoon | Highest modeled mipmapped footprint and declared texture count, with low geometry cost |
| Clarinet | Smallest complete file and a light transfer control |

Run native Safari on at least Violin, Trombone, Flute and Timpani, targeting three verified repetitions per feasible A–D cell. Use fresh-profile/no-prior-request evidence for A, a distinct priming URL for B, explicit native Network cache-source evidence for C, and same-document decoded-hit plus stage recreation for D. Mark unavailable cache evidence as unverified. Extend to Bassoon or Clarinet if Safari’s ranking differs. Keep native Safari and Chromium datasets separate.

On the representatives, add a fixed latency and bandwidth profile to A and C to separate cold network dependence from local load work. Keep browser cache verification in each run, distinguish a 304 from a pure hit, and record upstream response metadata independently. Run an authorized direct production sample only once the intended application origin can access the pinned object URLs. Label missing TAO/transfer evidence instead of mixing the direct series with localhost proxy behavior. Compare paused and active transport on Violin, Trombone and one load outlier with matched model, device and network settings. Use the existing silent fixture for controlled scheduling trials and authorized recordings only for separate audible checks. Use companion screenshot validation per browser/condition while keeping capture outside the main timing interval. [Stage 1 procedure](3d-benchmark-infrastructure.md)

## Candidate investigations and limits

- **Flute geometry and Oboe fragmentation.** Profile parse and first submission before considering topology or draw restructuring. Use the stored raw bounds and authored camera/hotspot records for any later parity checks.
- **Trombone and Bassoon texture preparation.** Compare verified warm bytes and warm decoded scenarios to isolate broad wall-clock regions without subtracting unrelated trial totals. Examine scheduled yield cadence, texture initialization counts and per-material role reuse before proposing any changes.
- **Timpani encoded image transfer.** Compare transfer behavior under latency/bandwidth changes and verified cache conditions. Keep the encoded payload ranking separate from estimated RAM and from the GLB’s total transfer.
- **Remaining unknowns.** Native browser decoder work, driver uploads, shader compile execution, GPU memory, actual draw counts, and display timing remain unmeasured by Stage A. Source master availability outside this workspace is unknown. Current native Safari and deployed delivery baselines still need the controls from Stage 1.

## Tooling and validation

The existing [inventory runner](scripts/audit-models.mjs) now recognizes runtime paths in a separate staging tree, adds payload columns, and accepts `--verify-all-three`. The [inventory analyzer](scripts/lib/gltf-inventory.mjs) adds disjoint BIN byte accounting, accessors and bufferViews, indices/instance and transform metadata, texture/sampler relationships, and exact material-definition groups. The [existing Three.js cross-check](scripts/lib/gltf-verify.mjs) adds bounds and texture identity counts. No production code, runtime resources or dependencies were changed.

```sh
npm run test:audit-models
npm run audit:models -- --input /tmp/atlas-stage-a.QqCge5/models \
  --output-dir /tmp/atlas-stage-a.QqCge5/rerun --verify-all-three
```

The inventory and asset-downloader tests passed. Lint completed with existing warnings outside the changed tooling. New inventory cases cover shared/overlapping ranges, uncovered and trailing bytes, index and instance counts, and exact container totals. The published corpus produced **16 successful, zero partial and zero failed** structural analyses. Every file reconciled its byte partitions, SHA-256, HTTP length and Three.js triangle count. A second offline run reproduced the structural and spatial results. Catalogue identity metadata, retrieval records and full rankings were joined into the local final exports after the offline run. The downloaded binaries are staged outside production assets and Git. The generated JSON, CSV and manifest are in the project’s Git-ignored reports directory.

**Priority for Stage B.** Flute and Trombone warrant the earliest detailed comparisons because they stress different phases. Bassoon and Timpani distinguish decoded footprint from encoded texture transfer. Violin and Clarinet give the study existing and lightweight references. The evidence supports a benchmark matrix and does not establish a performance ranking.
