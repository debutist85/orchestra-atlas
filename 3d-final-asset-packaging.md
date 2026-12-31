# Stage 7.1 — Final asset packaging and protected delivery

The active inventory, private package location and runbook are now in [Stage 7.2 publication readiness](3d-publication-readiness.md). The records below describe the Stage 7.1 checkpoint.

The Stage 6.2 collection is ready for local integration review. Nine protected envelopes and five public GLB publication entries are prepared. Horn retains its verified pilot object and Piano stays in the local staging collection. Publication still requires owner approval. Cloudflare, Vercel and the live catalogue received no changes.

## Packaging and inventory

Run `node scripts/protected-assets/package-collection.mjs /canonical/private/package-directory` from the repository root with an owner-only output directory outside the checkout. The packer reads the [Stage 6.2 manifest](reports/experiment-6.2-final-textures/final-collection-v1.json), verifies the pinned SHA-256 and length of all 16 staged GLBs, and writes the following.

- [Publication manifest](reports/stage-7.1-final-asset-packaging/publication-v1.json) records exact object keys, checksums, sizes, policy, source provenance and publication conditions. The same ignored reports directory contains the five attribution sidecars. Public GLB upload sources are the canonical staged files.
- [Catalogue routes](scripts/protected-assets/collection-routes-v1.json) and [Worker allowlist](scripts/protected-assets/collection-allowlist-v1.json) are versioned source files with no secrets. The nine new protected identities incorporate the plaintext and ciphertext hash prefixes. The manifest preserves the full hashes.
- The owner-only working package is at `/private/tmp/atlas-final-assets.A15be9x5`. It contains the nine envelopes, their verification records and the Worker secret input. The output directory is mode `0700` and the private files are mode `0600`. Preserve the directory in owner-controlled storage before temporary-directory cleanup. A rerun against that directory independently decrypts and verifies existing packages and retains their object keys.
- The envelopes retain the pilot's OA55 format with AES-256-GCM and authenticated headers. Each new asset gets an independent random key and each encryption a fresh random nonce. A separate Web Crypto implementation verified the decrypted bytes against the original SHA-256 for all nine new envelopes. Horn's staged plaintext matches the historical pilot pin. Its existing object key and verified ciphertext SHA-256 are retained from the pilot record. The original Horn envelope was unavailable locally, so its verification is historical. [Horn adoption evidence](3d-protected-asset-delivery-adoption.md)

| Asset | Proposed delivery | Geometry | GLB bytes |
| --- | --- | --- | ---: |
| Bassoon | Protected | Uncompressed | 2,002,324 |
| Cello | Public | Uncompressed | 1,761,924 |
| Clarinet | Protected | Meshopt | 929,816 |
| Contrabass | Protected | Uncompressed | 3,227,336 |
| Flute | Public | Meshopt | 7,683,364 |
| Harp | Public | Meshopt | 1,912,448 |
| Horn | Protected, existing pilot object | Meshopt | 3,210,796 |
| Marimba | Public | Meshopt | 4,199,888 |
| Oboe | Protected | Meshopt | 4,089,760 |
| Snare Drum | Protected | Meshopt | 4,849,664 |
| Timpani | Protected | Uncompressed | 3,588,956 |
| Trombone | Protected | Meshopt | 2,920,780 |
| Trumpet | Protected | Meshopt | 1,284,328 |
| Tuba | Protected | Uncompressed | 2,036,208 |
| Violin / Viola | Public, shared identity | Meshopt | 4,868,408 |
| Piano | Local only pending rights review | Meshopt | — |

The five public GLBs total 20,426,032 bytes. The nine new encrypted files total 24,929,460 bytes, or 28,140,288 bytes with the retained Horn object. Public sidecars preserve the recorded credits, licence versions and modification history. Delivery classification is a publication proposal subject to the [asset licence review](3d-asset-licence-review.md).

## Worker and application

The existing Worker accepts the exact versioned collection routes from the allowlist and retains the pilot Horn route. Session claims bind the asset identity and variant and expire after 120 seconds. Requests require the configured exact origin and valid authorization before the read-only `PROTECTED_ASSETS` binding is accessed. CORS, the existing rate-limit hook and `private, no-store` are preserved. The sole binding remains the existing private runtime bucket. The archival bucket is outside the Worker's access. `ATLAS_COLLECTION_KEYS` supplies the nine new keys through Worker secrets.

The proposed catalogue is a build-time opt-in through `VITE_FINAL_ASSET_DELIVERY=true`. The current default keeps the existing catalogue. An opt-in remote build needs `VITE_MEDIA_URL` and defaults to the existing protected Worker origin. Each public asset uses ordinary GLB acquisition. Each protected asset uses the existing session and decryption pipeline before GLTFLoader parses the result. Meshopt is selected by the GLB extension independently of delivery. The decoded cache, Inspector lifecycle and shared Violin/Viola resource identity remain in use. Local development continues to use the unencrypted staged files.

Piano is absent from both remote manifests. In the proposed catalogue, the Map, instrument details and audio remain available, and the Inspector presents its unavailable state with **Return to map**. The production build does not request the historical Piano GLB in this configuration. The existing remote object is untouched.

## Local verification

- The local Worker checks covered nine separate identities, cross-asset token rejection, expiry, unknown routes, disallowed methods and origins, CORS preflight, corrupted ciphertext, bounded session refresh and exact recovery. Denied requests did not read R2. The historical pilot check passed. A credential-free Wrangler dry run resolved the existing Worker name, exact application origin and private binding.
- Chromium reached Inspector readiness and verified renderer disposal with public Cello, public Meshopt Flute, protected Bassoon and protected Meshopt Clarinet. Bassoon and Clarinet re-entry and Violin-to-Viola alias navigation reused decoded resources without another model fetch.
- The Chromium fault run rejected corrupted Bassoon ciphertext before GLB parsing, then recovered on re-entry. No protected request occurred during startup. The Piano test reached the unavailable state and returned to the Map without a model request or Inspector renderer.
- Native Safari 27.3 reached visible Inspector readiness and verified renderer disposal in all four delivery modes. Clarinet decrypted before parsing and completed Meshopt decoding. Both production build distributions and the Worker dry-run bundle passed isolation scans for plaintext model files, encrypted packages and generated keys. Lint and the existing isolation test passed. Browser evidence is in the ignored [validation directory](reports/stage-7.1-final-asset-packaging/). This focused smoke test used synthetic audio and the existing 128 px studio fixture. Live collection, physical mobile and real-audio validation are publication gates.

## Publication runbook

1. **Owner · rights and attribution.** Approve the exact public and protected inventory and notices. Confirm distribution terms for the purchased models and the recorded Creative Commons conditions. Keep Piano excluded while its rights are unresolved. Browser-side encryption does not establish compliance.
2. **Owner · credentials.** Check expiry and exact account scope for `ATLAS_WORKER_DEPLOYMENT_TOKEN` using the existing Wrangler wrapper's `list` operation. Use `ATLAS_R2_ACCESS_KEY_ID` and `ATLAS_R2_SECRET_ACCESS_KEY` only for private runtime R2 operations. Confirm an independently scoped public-bucket uploader before public writes. Map S3 credentials in each operation's child environment and keep the gitignored credential file restricted.
3. **Create-only upload.** After approval, use conditional S3 writes with `If-None-Match: *` for the five public GLBs and notices and nine encrypted objects. Use the manifest's exact keys. For an existing destination, verify its bytes and stop on a mismatch. Retain the already-published Horn object. [Cloudflare R2 conditional operations](https://developers.cloudflare.com/r2/api/s3/conditional-operations/)
4. **Verify remote checksums.** Read back each public GLB and notice and compare with its local source. Hash every protected envelope, including retained Horn, against its ciphertext pin. Verify authorized decrypts against the plaintext pins before admission to the catalogue.
5. **Configure Worker secrets.** Use the owner-only `worker-secrets.json` through the existing Wrangler wrapper. Add `ATLAS_COLLECTION_KEYS` and preserve `ATLAS_TOKEN_SECRET` and `ATLAS_HORN_KEY`. Never print or pass the values as command-line arguments. Confirm the pre-deployment Worker version for rollback.
6. **Deploy the existing Worker.** After approval use `node scripts/protected-assets/wrangler.mjs deploy <owner-only-secrets-file>`. Confirm the Worker, runtime binding and exact origin. The existing Horn route must continue to work.
7. **Validate live HTTPS.** Test multiple identities, expected CORS, unauthorized and expired requests, unknown identities, protected checksums and visible Inspector readiness. Confirm private responses carry `private, no-store`.
8. **Owner · Vercel Preview.** Select the exact preview URL and approve scoped Worker support for that origin before deploying an opt-in preview. The current Worker configuration admits only `https://orchestra-atlas.vercel.app`. A separate preview origin needs an explicit reviewed change before protected loading can pass there.
9. **Owner · physical device validation.** Test on physical mobile with real audio, including Map startup, public and protected models, Inspector re-entry, Piano handling and audio continuity.
10. **Owner · catalogue cutover.** Approve the production opt-in and verify the live app with its exact origin, unchanged audio/studio resources and the expected per-asset routes. Retain the known-good private artifacts for rollback.
11. **Owner · superseded public objects.** After the approved observation period, authorize deletion of the exact superseded purchased-model public keys. Inventory their direct and legacy URLs first. Keep Piano's current object unless separately authorized.
12. **Cache and anonymous access.** Invalidate applicable superseded public URLs. Recheck direct storage and CDN/legacy URLs anonymously, along with expected public availability. Confirm private runtime objects and protected endpoints deny anonymous object reads.
13. **Private rollback.** Retain approved catalogue and Worker versions with compatible secrets and pinned private artifacts. Roll back to that matched set or disable the affected Inspector models if no private version is available. Do not revive superseded public purchased-model routes.

The remaining owner decisions are rights approval, preserving the temporary private package, confirming credentials and preview origin, and authorizing the ordered remote operations. No publication or deployment was performed in this stage.
