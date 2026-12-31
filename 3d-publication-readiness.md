# Stage 7.2 — Final publication readiness

The proposed release contains **six public GLBs and ten protected GLBs for seventeen instrument identities**. Violin and Viola share one GLB. The proposed catalogue now opens the debranded Piano through ordinary public GLB loading and the debranded Trombone through protected delivery. The live catalogue and Worker remain unchanged.

## Reconciled package

- The private package moved from temporary storage to `/Users/matyasgerocs/.orchestra-atlas-private/final-publication`. Its directories are owner-only (`0700`) and its private files are `0600`. After relocation, all nine archived Stage 7.1 envelopes were independently authenticated and decrypted against their historical SHA-256 pins. The eight unchanged envelopes and their routes were reused.
- The [debranding report](3d-instrument-debranding.md) records the matched Chromium and Safari visual gates. Stage 7.2 reran the independent geometry and texture checks and verified all sixteen GLB hashes and lengths against the [final local collection](reports/instrument-debranding/final-collection-v2.json).
- The final Trombone has a new independent AES-256-GCM key and random nonce. The new OA55 envelope independently decrypts to SHA-256 `c2d072aa0567a1d7f2f18fe0f46085a80e0e643b1a570cf855c436bbd123bffd`. The envelope hash is `0efbc3e4d8ff245e67cd16259cbbe80a89d2e094e46a00df03c83de73ae3b9fa`. Its versioned route replaces the historical Trombone route in the active proposal. The previous envelope, key and Stage 7.1 secret input remain privately available for rollback.
- The Horn is the existing verified pilot object. Its Stage 6.2 plaintext pin still matches. This stage checked read access to that object with signed HEAD and used the previously verified ciphertext checksum. It did not download or replace the live object.
- The [publication manifest](reports/stage-7.2-publication-readiness/publication-v2.json) holds every exact source path, destination key, hash and credit. The [Worker allowlist](scripts/protected-assets/collection-allowlist-v2.json) and [application routes](scripts/protected-assets/collection-routes-v2.json) use the same inventory. The active v2 Worker secret input is `worker-secrets-v2.json` in the private package. It has nine active keys alongside the existing deployed Horn key managed separately.

| Delivery | Unique models | Count | Transfer bytes |
| --- | --- | ---: | ---: |
| Public GLB | Cello, Flute, Harp, Marimba, Piano, Violin / Viola | 6 | 25,791,660 |
| Protected OA55 envelope | Bassoon, Clarinet, Contrabass, Horn, Oboe, Snare Drum, Timpani, Trombone, Trumpet, Tuba | 10 | 28,142,984 |

The byte counts exclude attribution sidecars. Public GLB sources remain in local staging. The publication manifest and its six sidecars define the public upload inputs.

## Piano rights decision

The owner approves a noncommercial-use interpretation for Orchestra Atlas as a standalone, free educational experience with no product or service sales, advertisements, affiliate links or paywalls. The site may identify its creator and link to the creator’s personal website, and may appear in a professional job-seeking portfolio. This is the owner’s interpretation of the intended use. The original source-time evidence and residual uncertainty about applying NonCommercial to portfolio use remain part of the rights record.

The adapted Piano stays under **CC BY-NC-SA 4.0**. Its [attribution sidecar](reports/stage-7.2-publication-readiness/piano-58bdd607d98c9948.meshopt.glb.attribution.json) credits Amatsukast, retains the original Sketchfab link and licence evidence, and records the extraction, texture work and Flügel decal removal. It points to the exact debranded GLB with SHA-256 `58bdd607d98c99488e3b92e7184b07231a1a4b6031fb532667591714e43e7e6b`. The historical licence record keeps its existing review status. [Creative Commons licence deed](https://creativecommons.org/licenses/by-nc-sa/4.0/) · [Asset licence review](3d-asset-licence-review.md)

## Focused validation

- The local Worker rejected the old Trombone route, cross-asset authorization, expired or missing authorization and unknown identities. It verified exact recovery for all nine active local envelopes and retained the corruption and recovery checks.
- Chromium reached Inspector readiness for [public Piano](reports/stage-7.2-publication-readiness/final-delivery-piano.png) and [protected Trombone](reports/stage-7.2-publication-readiness/final-delivery-trombone.png). Trombone decrypted before GLB parsing. Both completed Meshopt decoding, returned to the Map and reused the decoded asset on re-entry without a new fetch, session or parse. The startup and corrupted-response recovery checks passed. [Chromium functional record](reports/stage-7.2-publication-readiness/final-delivery-functional.json)
- Native Safari 27.3 reached visible Inspector readiness and disposed both models on the mixed-delivery preview. It also loaded both models as ordinary unencrypted staged GLBs from the local-mode preview. The fixtures used synthetic audio. [Safari validation record](reports/stage-7.2-publication-readiness/safari.json)
- The standard application isolation test passed. The opt-in remote distribution and Worker dry-run output were scanned for GLB files, encrypted packages, private key material and the retired Trombone route. None were present. The Worker dry run resolved the existing private runtime bucket and exact production origin. Lint completed with existing warnings.

## Credential readiness

| Credential | Read-only result | Publication implication |
| --- | --- | --- |
| Worker deployment token | Cloudflare reported active. The exact account and existing Worker deployment list returned HTTP 200. Expires **2027-01-06 at 23:59:59 UTC**. | Recheck validity before the approved deployment. The existing token is approaching expiry. |
| Protected runtime R2 S3 pair | Signed HEAD of the existing Horn returned HTTP 200. The owner previously provisioned this credential as Object Read & Write scoped to `orchestra-atlas-protected`. The S3 response did not expose expiration. | Confirm expiry in the R2 dashboard before uploads. |
| Public R2 S3 pair | Signed HEAD of the existing studio atlas returned HTTP 200. The companion API token was active and derives the configured S3 pair. Verification returned no expiry field and the token policy lookup returned HTTP 403. | The existing pair works for reads. The earlier atlas upload demonstrates the project's prior write access, but the record does not identify the credential and the current read-only checks cannot establish write scope. The owner should confirm Object Read & Write for `orchestra-atlas-public` and check its expiry. Reuse it if those settings match. |

The checks used the existing purpose-specific credential files. No credential values were printed, stored in the report or bundled. A successful signed read does not prove a signed write is authorized. [Cloudflare token verification](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/) · [R2 credential scopes](https://developers.cloudflare.com/r2/api/tokens/)

## Publication runbook

1. **Owner · approve the exact inventory and notices.** Record the creator and usage decisions for the remaining assets, including purchased-model delivery and corrected Cello attribution. Retain the Piano decision and its same-licence sidecar.
2. **Owner · confirm credential readiness.** Check public bucket write scope and S3 expiry in the dashboard. Verify the Worker token remains active near the deployment date. Keep the existing scoped credentials separate.
3. **Create-only uploads after authorization.** Use the [v2 manifest](reports/stage-7.2-publication-readiness/publication-v2.json) for the six public GLBs and six notices and the nine protected envelopes. Read private inputs from the persistent package. Retain the existing Horn and omit the previous Trombone version. Use `If-None-Match: *` and verify any already-existing destination before proceeding. [R2 conditional operations](https://developers.cloudflare.com/r2/api/s3/conditional-operations/)
4. **Verify remote checksums.** Read back and hash each public GLB, notice and protected envelope. Check the existing Horn against its historical ciphertext pin. Authenticate and decrypt the protected readbacks against their final plaintext pins.
5. **Configure Worker secrets.** Use the owner-only v2 Worker input to add the active collection map while retaining the existing deployed session-signing and Horn secrets. Keep the v1 input available for private rollback.
6. **Deploy the existing Worker** with the established Wrangler wrapper after authorization. Confirm the exact origin, private bucket and retained Horn route.
7. **Validate live HTTPS.** Test the final Trombone and Horn, public Piano and its attribution notice, protected checksums, denied requests, exact-origin CORS and cache policy.
8. **Owner · approve the exact Vercel Preview origin** and enable it in the reviewed Worker configuration when needed. Deploy only the intended preview with the final catalogue opt-in. The current Worker configuration admits the production origin only.
9. **Validate physical mobile and real audio** in the approved preview, including Piano and Trombone Inspector entry/re-entry and audio continuity.
10. **Owner · authorize production cutover** through the final-catalogue build flag after the preview gates pass.
11. **Owner · authorize exact superseded public purchased-model deletes** after the approved observation period. Inventory the keys and their reachable aliases first.
12. **Invalidate stale caches and check anonymous access.** Verify legacy and direct URLs, public Piano and its notice, and private endpoint denials.
13. **Rollback privately if needed.** Use a matched catalogue, Worker revision and compatible owner-only key set with the retained envelopes. If private rollback cannot serve an affected model, disable that Inspector entry until fixed.

Local reconciliation is complete. Remote publication still needs the credential scope and expiry confirmations, rights and publication approval, exact preview-origin decision and subsequent live verification. This checkpoint performed no remote writes.
