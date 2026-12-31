# Stage 5.5 · R2 asset consolidation

## Execution status

Publication is complete and the local consolidated-origin preview is ready for manual acceptance. The production deployment still uses its existing configuration.

| Bucket | Final objects | Final bytes | Verified transfers |
| --- | ---: | ---: | --- |
| `orchestra-atlas-private` | 454 | 92,900,214 | 433 objects, 84,859,750 bytes. The unchanged Flute GLB, 11 historical provenance sidecars, superseded Violin GLB, and all 420 historical Opus chunks. |
| `orchestra-atlas-public` | 607 | 286,212,293 | 531 objects, 262,037,473 bytes. The 501-object legacy runtime set plus 30 recovered Trumpet chunks. All 76 existing illustration objects remain in place. |
| `portfolio-media` | 1,336 | 494,553,556 | Read only. The `orchestra-atlas/` prefix has 1,002 entries including 27 zero-byte markers, totaling 343,340,383 bytes. All 334 entries under `menhir/` were excluded. |

The final pass copied 478 approved legacy objects, published the 30 reviewed Trumpet chunks, then published the unchanged AAC manifest. A signed inventory verified 450 AAC chunks at the manifest paths. The two Brotli profiles decoded successfully and agree on the source analysis, 15-second steps and all 14 focus-stem masks. The full-orchestra bed is the fifteenth manifest stem and plays without a focus mask. A fresh signed listing confirmed all previously existing objects were unchanged.

The [migration script](../scripts/migrate-r2-assets.py) defaults to a signed dry run. The stage-specific `--approved-publication` mode ties its scope to the approved legacy snapshot. `--apply` enables conditional creates after reconciliation. `--publish-manifest` runs the separate manifest gate after all chunks and profiles exist. Conditional transfers preserved content metadata and verified stored-byte sizes and checksums. The 16 public runtime GLBs also matched the canonical SHA-256 records before upload. The 30 recovered files passed a destination byte-for-byte SHA-256 comparison against the local candidates. No destination conflicts or transfer failures remained. [R2 conditional requests](https://developers.cloudflare.com/r2/api/s3/conditional-operations/)

The private Opus copy used the owner's existing bucket-scoped credentials, one temporary file per transfer in the bounded worker pool, and verified all 420 destination objects. Its archive prefix remains separate from authoritative originals.

## Exact proposed key mapping

In the table, `L` is the legacy key prefix `orchestra-atlas/`, and `E` is `audio/beethoven-7th-2nd/`. Relative paths below those prefixes and filenames stay intact as shown. Existing illustration keys are preserved.

| Legacy source key or prefix | Destination | Objects | Bytes | Disposition |
| --- | --- | ---: | ---: | --- |
| `L/E/stems/chunks/<stem>/<index>.m4a` | public `assets/E/stems/chunks/<stem>/<index>.m4a` | 420 | 51,750,007 | Current AAC for 14 stems. The 30 recovered Trumpet AAC files were published separately and are included in the 450-chunk manifest verification. |
| `L/E/stems/chunks/manifest.json` | public `assets/E/stems/chunks/manifest.json` | 1 | 526 | Published last after the referenced chunk set and both profile masks validated. |
| `L/E/activity/` | public `assets/E/activity/` | 5 | 7,532,392 | Detailed JSON, gain runtime JSON, visual runtime JSON, and visual Brotli and gzip sidecars. Keep the existing canonical URL encodings. |
| `L/E/stems/opus/{stem}.{m4a,opus}` | public `assets/E/stems/opus/{stem}.{m4a,opus}` | 30 | 111,668,953 | Whole-file derivatives for the activity-review fallback. |
| `L/audio/instruments/violin/*.m4a` | public `assets/audio/instruments/violin/*.m4a` | 7 | 3,846,421 | Technique recordings. Owner confirmed public redistribution. |
| `L/3d/<instrument>/<instrument>.glb` | public `assets/3d/<instrument>/<instrument>.glb` | 16 | 76,671,324 | Selected GLBs for 17 slots. Violin and Viola share a URL. None of the 16 GLBs declares an external image or buffer URI. |
| `L/licenses/optimized/*.json` | public `assets/licenses/optimized/*.json` | 17 | 39,845 | Canonical attribution and provenance sidecars. All match the checked-in records by byte size and single-part ETag compared with the local MD5. The app already bundles these records. |
| `L/videos/atmosphere/strings/` | public `assets/videos/atmosphere/strings/` | 5 | 9,015,695 | Production and lightweight MP4 and WebM, plus the poster. |
| `L/3d/flute/flute.glb` | private `assets/3d/originals/flute/flute.glb` | 1 | 14,864,312 | Available unchanged source copy. Authenticated SHA-256 matches the provenance record. The same bytes also serve as the public derivative above. |
| `L/E/stems/chunks/<stem>/<index>.opus` | private `assets/archive/legacy/E/stems/chunks/<stem>/<index>.opus` | 420 | 53,021,897 | Superseded chunk exports, including Trumpet. Archived apart from masters. |
| `L/3d/<instrument>/<instrument>.json` | private `assets/provenance/legacy/3d/<instrument>/<instrument>.json` | 11 | 27,557 | Historical sidecars differ from the canonical records. Keep them separately as provenance. |
| `L/3d/violin/violin-web-anchors.glb` | private `assets/archive/legacy/3d/violin/violin-web-anchors.glb` | 1 | 16,945,984 | Superseded re-export with added anchors and unverified provenance. Archived for private retention. |
| `L/images/instruments/<name>.webp` | existing private `assets/images/originals/instruments/<name>.webp` | 21 | 8,040,464 | All 21 pairs match size and single-part ETag. Skip the copy, with checksum confirmation before retirement. |
| `L/images/instruments/<name>-sm.webp` | existing public `assets/images/generated/neutral/<name>-sm.webp` serves the corresponding role | 21 | 4,779,318 | Legacy resized variants differ from the current generated variants. Preserve the current public files. Leave legacy sized copies in place for rollback. |

Existing public `assets/images/generated/neutral/` and `assets/images/generated/` keys require no migration. The earlier HTTP metadata and authenticated legacy listing show that none of the 42 legacy illustration variants matches its current public counterpart by size and ETag. This is expected for generated variants, so the plan leaves the existing public objects in place rather than putting legacy bytes at those keys.

The source mapping covers 501 public objects and 433 private objects, totaling 345,384,913 bytes. The 30 recovered Trumpet candidates add 1,512,310 bytes to the public mapping at `assets/audio/beethoven-7th-2nd/stems/chunks/trumpet/{000..029}.m4a`. The 21 existing private illustration targets are outside the copy set.

### Trumpet is a cutover blocker

The legacy manifest declares 15 stems, 30 chunks per stem, 15-second chunks and a 44.1 kHz AAC timeline. The authenticated listing confirms 420 AAC chunks across the other 14 stems and no Trumpet AAC chunks anywhere in the bucket. It also reveals a complete historical Opus set at `L/E/stems/chunks/trumpet/{000..029}.opus`, 30 files totaling 1,743,868 bytes, plus whole-file Trumpet AAC and Opus encodes. The rest of the historical Opus set has no `full_orchestra` chunks.

The served gain profile marks 14 Trumpet chunks audible at indices `007–012`, `015`, `018–019` and `022–026`. The current manifest and Safari playback path expect AAC. Preserve the historical Opus exports as recovery evidence and locate the matching AAC export before publishing the manifest. No substitution, regeneration or mask edits are included in this migration.

### Recovered Trumpet candidates

The supplied file has SHA-256 `fed2038ac4a972b4ccaeef94463c754fecd98c78fa20887c37d2c5578be92090`. Its 1,473,849-byte size and MD5 `46e450f92aae8437fcd5b17b6a41cb1e` match the legacy whole-file AAC object's single-part ETag. FFprobe reports AAC-LC, 44.1 kHz stereo, approximately 25.3 kb/s average coded audio, 19,035 packets, a 1,024-frame priming skip, and 954 frames of terminal padding to discard. FFmpeg decoded exactly 19,489,862 stereo frames, or 441.946984 seconds. The supplied file is the existing whole-file AAC derivative. The legacy whole-file Opus object is a separate 1,734,449-byte derivative. No raw WAV or matching AAC export was located. The supplied file was left unchanged and was not placed under private `assets/audio/originals/`.

The source decoded to the exact excerpt timeline. Both checked-in profiles identify the same source analysis, have the same 30 Trumpet mask flags and retain 28 Trumpet onsets. Measured source peaks matched all 30 mask flags at the original threshold. The 10 ms source RMS envelope correlated with the gain profile at 0.8571 and with the 20 ms visual profile at 0.8575. These comparisons check activity alignment rather than equality to the original master.

After approval of the additional lossy encode, FFmpeg decoded the supplied file to temporary float PCM. The existing `audio:chunks` script then ran in an isolated workspace with the manifest's 96k setting and 15-second chunk duration. It preserved stereo, 44.1 kHz, the existing `atrim` sample indices, per-chunk timestamp rebasing and `000.m4a` through `029.m4a` filenames. This adds one AAC generation. The original source, application loaders, scheduler, activity profiles and production manifest stayed untouched.

The [local candidates](../reports/recordings/trumpet-recovery) total 1,512,310 bytes. The [validation record](../reports/recordings/trumpet-recovery/validation.json) contains individual SHA-256 values and frame counts. Every candidate declares AAC-LC stereo at 44.1 kHz. FFmpeg decoded the first 29 chunks to 661,500 frames each and the last to 306,362 frames, for exactly 19,489,862 frames. Each chunk has a 1,024-frame priming skip. Terminal discard padding is four frames for full slots and 838 frames for the final slot. All 30 decoded peaks agreed with the existing gain and visual masks. At 10 ms resolution, the source and recovered RMS envelopes had 0.999964 correlation with no detected lag. The maximum measured sample step across a join was 0.02350 full scale at the start of chunk 009, versus 0.01344 at that position in the supplied derivative. Audibility of that difference was not assessed.

Chromium and native Safari decoded all 30 candidates to the same exact sample counts. A local Web Audio fixture used the scheduler's explicit duration and offset semantics to play the end of chunk 007 into chunk 008 and seek to an active window at 176.75 seconds. It measured a nonzero signal after seeking in both browsers. This was an isolated Trumpet test with output muted after analysis, without a full-orchestra mix. The listening runtime suite separately passed scheduler, seek and activity checks. The owner accepted the listening test before the separate publication step. The per-chunk record is also preserved in the repository. [Recovery validation record](trumpet-recovery-validation.json)

### Integrity, source provenance and rights

The source probes recorded sizes, ETags, content types, cache headers, CORS responses and encoding where present. The manifest contains a relative `{stemId}/{index}.m4a` template and no absolute legacy URL. Its SHA-256 is `daef55e056a1260e1d24361c396102b01c317b98dc1c87f22aefc8c60193bc98`. The decoded gain JSON SHA-256 is `417a284f079ad78bc6c1666258567d5326159c55598313559abae08887c25d36`. The optimized model records provide expected SHA-256 values. HTTP ETags alone do not prove content equality. Copy verification should compare stored bytes and sizes using verified SHA-256 or equivalent checksums, explicitly checking compressed object metadata and avoiding multipart ETag assumptions.

The recorded performance, stems and demonstrations need source and redistribution records. The presence of whole-file encodes does not establish access to their lossless masters. Optimized GLBs are delivery derivatives even where the upstream file was reused unchanged. The checked-in attribution records flag human review, including the piano's noncommercial and share-alike terms. The Flute source copy matches SHA-256 `b9b98b53a6ca4f3330cacded1dd68c624989f6572535c5452abd73cda5c5dfca` and is a verified copy of the unchanged file documented in the checked-in source record. The signed legacy listing has no WAVs, production score files, DAW project, source textures, or other identified donor model originals. The score and raw stem prefixes contain only folder markers. Technique and atmosphere masters remain unlocated. The historical Violin GLB is a modified export; its source and license are unresolved. Keep its private archive entry separate from master provenance. Existing YouTube performances are external embeds. They remain external pending separate rights and owner-provided masters if self-hosting is intended.

## Publication rights and attribution

| Media | Publication basis |
| --- | --- |
| Beethoven recording, associated mix and isolated stems, including recovered Trumpet | The owner confirmed permission for the recording, stems and recovered dataset. The source or rights-holder name was not supplied in that confirmation. |
| Seven Violin technique recordings and five atmosphere assets | The owner confirmed public redistribution for both groups. Separate source paperwork was not supplied. |
| Eleven purchased CGTrader instrument models | The owner confirmed permission for browser-downloadable GLB delivery. The existing provenance records retain the purchase-source references and prior review notes. Interactive presentation and standalone downloadable bytes were considered separately in the owner question. |
| Flute, Harp, Marimba, shared Violin/Viola model | Creator listings matched the Flute, Harp and Marimba credits and linked to CC BY 4.0. The shared Violin record identifies the museum's CC0 scan and its adaptation; third-party credits corroborate the exact source ID, while the original model page was unavailable during review. All public GLBs matched the stored provenance hashes and the corresponding published credit records were preserved. [Flute](https://sketchfab.com/3d-models/basic-flute-8eb90edf4b6a44e8a400bfd565b37483), [Harp](https://sketchfab.com/3d-models/school-project-harp-55bcec23e1b34f0d9d748b4dcc3ea123), [Marimba](https://sketchfab.com/3d-models/marimba-f0829ad13fb4423b9539cc3ba0d13b9e), [Violin source corroboration](https://github.com/marcelpadilla/splats/blob/main/data/violin/meta.json) |
| Piano | The owner confirmed the deployment is noncommercial and that the adapted GLB can be distributed under the applicable share-alike terms. The published record retains the creator, adaptation and CC BY-NC-SA 4.0 link. The specified terms govern this model's distribution. [CC BY-NC-SA 4.0 legal code](https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode.en) |

The historical provenance records remain intact. Existing YouTube performance embeds remain external and unchanged.

## Runtime configuration and delivery

The current public base is `https://pub-b1bf77b1de4041058ea711624e25791a.r2.dev/assets`. Local development uses this value in `.env.local`. `VITE_MEDIA_URL` is the only public asset base. Audio, GLB and video keys and the generated illustration directories are relative to it. The resolver accepts the base with or without trailing slashes. The existing Vite media proxy remains available for development. Leaving the base unset uses local media, and `VITE_LOCAL_MODELS=true` or the development-only same-origin artwork override can select local files independently. Vite exposes only public media settings and local overrides to browser code.

The production-origin build and browser network trace contained no active legacy media requests. Historic provenance entries still contain legacy source URLs. Head checks returned anonymous HTTP 200 and expected content types for the manifest, audio, GLB, illustration and atmosphere paths. The gain and visual runtime JSON retained `Content-Encoding: br`. Published GLBs retained `Cache-Control: public, max-age=300, must-revalidate`; tested audio and video retained their existing default delivery cache behavior. Trumpet AAC, GLB and MP4 ranges returned HTTP 206. Anonymous access to the private Flute object at its S3 endpoint was denied.

At `https://orchestra-atlas.vercel.app`, the public bucket returned the expected CORS origin on the manifest GET, AAC byte-range GET and model HEAD. A preflight for a Range GET returned 204 and allowed the Range header. The existing bucket also allowed the built Chromium test using `http://localhost:5173`. The Vite proxy handles the separate review origin. Bucket CORS and deployment configuration were left untouched.

## Local verification and manual acceptance

- **[Consolidated preview](http://127.0.0.1:4175/brass/trumpet).** Open Trumpet, play the recording, and seek just before 2:15. Chromium and native Safari both used the real public audio, crossed the recovered boundary and reported ready Trumpet focus. Chromium also exercised Brass selection, full-orchestra lock and live activity. A separate Chromium production-build test played using direct R2 CORS rather than the Vite proxy.
- The owner accepted the temporary local Trumpet audition before publication. For repeat listening, open Trumpet in the regular app and seek just before 2:15 to hear the join between chunks 008 and 009 through the normal Audio Engine. The [recovery validation record](trumpet-recovery-validation.json) preserves the candidate checksums and test results.
- Chromium loaded the published Violin GLB, focused an authored hotspot, played the actual technique recording in a direct browser media check, and decoded the 1280 × 720 atmosphere video. Native Safari loaded the published Trumpet GLB and showed its Bell, Mouthpiece and Valves hotspots. The independent Chromium Inspector loaded the published Violin without mounting the transport. Generated illustrations decoded in both browsers. Chromium passed the existing navigation performance regression, including rapid navigation settling, artwork transform parity and asset-event recording.
- The current Violin hotspot configuration uses custom IDs, while its techniques are keyed to the legacy GLB anatomy anchors. The tested authored hotspot exposed only Discover. The asset itself played, but contextual launch from that hotspot still requires a separate binding fix. No Inspector or audio loader behavior changed in this cutover.
- Production build, lint, module-boundary checks, map, spatial and listening-runtime tests passed. The browser checks above use real published or local recovered assets. The known artwork URL, composition footer and Timpani preset baseline assertions remain documented in Stage 5.

## Publishing workflow, missing masters and rollback

1. Keep authoritative originals and their provenance in the private bucket or an approved local source. Preserve existing source bytes. The recording WAVs and project, original technique and atmosphere footage, and most donor model originals are still unlocated. The supplied Trumpet M4A is the verified legacy derivative and remains outside the originals prefix.
2. Run the existing media-specific preparation scripts against authorized sources. Record source and output checksums, attribution, exact timeline where applicable, and encoding metadata. Keep historical derivatives separate from originals.
3. Reconcile the approved keys before writing. Copy exact runtime outputs to public `assets/` with conditional creation. Verify stored bytes, metadata, anonymous delivery, ranges and CORS. For a chunk set, publish the manifest only after every referenced chunk and profile validates. The Stage 5.5 script and frozen approval cover this migration's inventory. Reassess rights for new assets.
4. After manual acceptance, a deployment can build with the consolidated `VITE_MEDIA_URL` and preserve existing local development overrides. Rollback uses the previous deployment and prior asset base. Retain the legacy objects through integration testing. No production deployment settings changed and no legacy objects were deleted. Stage 6 has not started.


## Future custom-domain cutover

The current public R2 development URL is operational and the custom domain is optional. When an approved domain is ready, keep the same public bucket and object keys. Set only `VITE_MEDIA_URL=https://<approved-host>/assets` and rebuild. Leave development-only overrides as needed. The manifests contain relative asset names, so their contents and keys stay the same.

Before deploying the rebuilt application, verify the custom host's HTTPS certificate and anonymous access. From the actual app origin, test CORS for manifest/profile fetches, GLB fetches, and media GET/HEAD and Range behavior, including any preflight that the browser sends. Inspect representative response headers and a cold and warm load. Keep the existing MIME types, Brotli content encoding on runtime profiles, range responses and intentional cache lifetimes. Confirm CDN cache behavior for content-hashed illustrations and for manifests that reference mutable datasets. Check that the production bundle and browser requests use the new origin for all runtime media and that no authenticated S3 endpoint appears. For rollback, restore the current R2 development base and rebuild. No DNS, custom domain, deployment configuration or bucket-wide settings were changed.
