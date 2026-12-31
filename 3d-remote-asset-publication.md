# Stage 7.3 — Remote asset publication

**Status: published and verified.** Under owner approval, 21 versioned objects were created across the two existing R2 buckets. The deployed application, Worker and live catalogue are unchanged.

## Published inventory

### Public bucket `orchestra-atlas-public`

Six GLBs with content type `model/gltf-binary` and six attribution notices with content type `application/json`. Cache metadata is `public, max-age=31536000, immutable` for these versioned keys.

| Asset | GLB destination key | Attribution destination key and exact notice | Credit and licence |
| --- | --- | --- | --- |
| Cello | `assets/3d/runtime/final-v1/cello-602a6511663e0707.glb` | [`assets/3d/runtime/final-v1/cello-602a6511663e0707.glb.attribution.json`](reports/stage-7.2-publication-readiness/cello-602a6511663e0707.glb.attribution.json) | Limpskin (edtom59) · CC BY 4.0 |
| Flute | `assets/3d/runtime/final-v1/flute-688f1c22db3cb259.meshopt.glb` | [`assets/3d/runtime/final-v1/flute-688f1c22db3cb259.meshopt.glb.attribution.json`](reports/stage-7.2-publication-readiness/flute-688f1c22db3cb259.meshopt.glb.attribution.json) | Tealfox64 · CC BY 4.0 |
| Harp | `assets/3d/runtime/final-v1/harp-45f04fb999dd9a95.meshopt.glb` | [`assets/3d/runtime/final-v1/harp-45f04fb999dd9a95.meshopt.glb.attribution.json`](reports/stage-7.2-publication-readiness/harp-45f04fb999dd9a95.meshopt.glb.attribution.json) | Selkynae · CC BY 4.0 |
| Marimba | `assets/3d/runtime/final-v1/marimba-51923e2a05281ec1.meshopt.glb` | [`assets/3d/runtime/final-v1/marimba-51923e2a05281ec1.meshopt.glb.attribution.json`](reports/stage-7.2-publication-readiness/marimba-51923e2a05281ec1.meshopt.glb.attribution.json) | 3D Vault · CC BY 4.0 |
| Piano | `assets/3d/runtime/final-v2/piano-58bdd607d98c9948.meshopt.glb` | [`assets/3d/runtime/final-v2/piano-58bdd607d98c9948.meshopt.glb.attribution.json`](reports/stage-7.2-publication-readiness/piano-58bdd607d98c9948.meshopt.glb.attribution.json) | Amatsukast · CC BY-NC-SA 4.0 |
| Violin / Viola | `assets/3d/runtime/final-v1/violin-70d5ee3ff7dce3f6.meshopt.glb` | [`assets/3d/runtime/final-v1/violin-70d5ee3ff7dce3f6.meshopt.glb.attribution.json`](reports/stage-7.2-publication-readiness/violin-70d5ee3ff7dce3f6.meshopt.glb.attribution.json) | Virtual Museums of Małopolska · CC0 1.0 |

### Protected bucket `orchestra-atlas-protected`

Nine encrypted OA55 envelopes with content type `application/octet-stream` and private cache metadata. Horn is a retained object in the verification inventory.

| Asset | Ciphertext destination key | Action |
| --- | --- | --- |
| Bassoon | `assets/runtime/final-v1/bassoon-0fa55dd0d5f69158-1c2391dec99e9c49.aesgcm` | Created conditionally |
| Clarinet | `assets/runtime/final-v1/clarinet-e7dac0b664da12c7-4df3fd6fda66c76b.aesgcm` | Created conditionally |
| Contrabass | `assets/runtime/final-v1/double-bass-49f79687b5b80dda-17309eaa0e13bbfb.aesgcm` | Created conditionally |
| Horn | `assets/runtime/experiment-5.5/horn-c3cf15470a1ce6c6.aesgcm` | Retain existing pilot |
| Oboe | `assets/runtime/final-v1/oboe-bcf2903aadef9c79-3d00d5302e435d30.aesgcm` | Created conditionally |
| Snare Drum | `assets/runtime/final-v1/snare-drum-b3c29417d68d277c-89bd192217d79553.aesgcm` | Created conditionally |
| Timpani | `assets/runtime/final-v1/timpani-73114f1d16b248b6-18f5fc7a25c3bbf2.aesgcm` | Created conditionally |
| Trombone | `assets/runtime/final-v2/trombone-c2d072aa0567a1d7-0efbc3e4d8ff245e.aesgcm` | Created conditionally |
| Trumpet | `assets/runtime/final-v1/trumpet-1c78842bfce3e104-c486019ee1901ea0.aesgcm` | Created conditionally |
| Tuba | `assets/runtime/final-v1/tuba-49e85bc517b0cdd8-fce4c5c4e9675dc9.aesgcm` | Created conditionally |

The [v2 publication manifest](reports/stage-7.2-publication-readiness/publication-v2.json) identifies the exact approved candidates and their checksums. The private source is the persistent owner-only package at `~/.orchestra-atlas-private/final-publication`. The superseded Trombone package stays private for rollback.

## Rights assumptions for approval

The ten protected models are from the AmstadDigital Orchestra Instrument Pack, recorded as CGTrader Royalty Free (No AI). The purchase-time terms and permission for standalone redistribution remain unverified. The proposed use serves encrypted objects from private R2 through the existing application-bound Worker session. The model remains recoverable in the browser. Approving this inventory accepts the remaining distribution uncertainty for that protected use. [Asset licence review](3d-asset-licence-review.md)

The debranded Piano credits Amatsukast and retains CC BY-NC-SA 4.0, the source links, available historical licence evidence and modification history. The owner’s accepted interpretation covers a free standalone educational site with no sales, advertisements, affiliate links or paywalls. Creator identification, a link to the creator’s personal website and job-seeking portfolio use are part of that interpretation. The owner’s decision records the remaining uncertainty and is separate from formal legal clearance. [Stage 7.2 rationale](3d-publication-readiness.md) · [Creative Commons licence deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)

## Verification and release gate

The independent model verifier confirmed all sixteen local GLB pins and preserved debranding geometry. The nine active local envelopes independently authenticated and decrypted to their expected plaintext hashes. The persistent package permissions passed the owner-only check.

Each configured S3 pair authenticated against its intended bucket. The public pair could read the existing studio atlas, and that atlas also returned HTTP 200 without credentials through the known public delivery host. The protected pair could read the existing Horn envelope, and its 3,210,828 bytes matched the pilot ciphertext SHA-256. An anonymous request for that same object on the S3 endpoint was denied with HTTP 400 `InvalidArgument`. Signed HEAD returned HTTP 404 for all 21 proposed new destinations. [Read-only preflight and per-object SHA-256 ledger](reports/stage-7.3-remote-publication/preflight.json)

Before writes, the owner confirmed that the protected bucket’s public development URL is disabled and no public custom domain is enabled. Both credentials were used only for their intended buckets.

All 21 writes returned HTTP 200 with the signed `If-None-Match: *` precondition. No destination required reuse or overwrite. The write list contains only the six named GLBs, their six notices and the nine named envelopes. The existing Horn and superseded Trombone were excluded from the write list. [Cloudflare R2 conditional operations](https://developers.cloudflare.com/r2/api/s3/conditional-operations/)

| Verification | Result |
| --- | --- |
| Public GLBs and notices | All twelve returned HTTP 200 through both signed storage reads and the anonymous public delivery host. SHA-256 matched the approved source for every response. Content types and immutable cache metadata matched. |
| Protected ciphertext | All ten signed reads matched the recorded ciphertext SHA-256. Independent Web Crypto AES-GCM authentication and decryption matched all ten plaintext pins, including the retained Horn. |
| Anonymous protected requests | The R2 S3 endpoint denied all ten requests with HTTP 400 `InvalidArgument`. |
| Existing production | The live Vercel entry returned HTTP 200. The existing gzip studio atlas matched its prior production SHA-256. The Horn ciphertext matched its historical pin before and after the uploads. |

[Per-object write and verification ledger](reports/stage-7.3-remote-publication/verification.json) · [Published Piano GLB](https://pub-b1bf77b1de4041058ea711624e25791a.r2.dev/assets/3d/runtime/final-v2/piano-58bdd607d98c9948.meshopt.glb) · [Published Piano attribution](https://pub-b1bf77b1de4041058ea711624e25791a.r2.dev/assets/3d/runtime/final-v2/piano-58bdd607d98c9948.meshopt.glb.attribution.json)

The upload run completed without a failed write or object verification. The live studio probe first compared decoded bytes against the gzip pin. The raw gzip recheck matched the stored-byte pin. Remote asset verification is complete and the package is ready for the separately authorized Worker deployment stage. No Worker secrets, deployments, catalogue activation, deletions, cache invalidations or DNS changes occurred.
