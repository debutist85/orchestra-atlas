# Stage 7.4 — Final Worker deployment

**Deployed.** Worker version `d3ae0a6f-77fa-47d7-b52c-4fdca1f8d6d4` serves 100% of traffic under deployment `fb118483-443d-4e48-ac73-05ae2ad8411c`. Version `7175365d-f979-4f91-82af-7fe156693f19` is the recorded Horn-compatible rollback target.

## Deployment and rollback

| Setting | Verified value |
| --- | --- |
| Worker | `orchestra-atlas-protected` |
| HTTPS endpoint | `https://orchestra-atlas-protected.debutist85.workers.dev` |
| Pre-deployment ID | `c1c02b95-23aa-45e4-98c3-326d56a3d381` |
| Pre-deployment version and rollback target | `7175365d-f979-4f91-82af-7fe156693f19` at 100% |
| Sole R2 binding | `PROTECTED_ASSETS` → `orchestra-atlas-protected` |
| Exact allowed origin | `https://orchestra-atlas.vercel.app` |
| Existing secrets | `ATLAS_TOKEN_SECRET` and `ATLAS_HORN_KEY` |
| Worker credential | Active, expires January 6, 2027 at 23:59:59 UTC |

The archival bucket is absent from the active bindings and the local Wrangler configuration. The dry run resolves the same Worker, bucket, exact origin and variant C. The owner-only `worker-secrets-v2.json` contains just `ATLAS_COLLECTION_KEYS`, with exactly one key per approved non-Horn identity. Independent local tests authenticated all nine envelopes against their pinned plaintexts. Horn retains its separately configured key and pilot route. [Read-only Worker metadata](reports/stage-7.4-worker-deployment/remote-preflight.json) · [Local Worker checks](reports/stage-7.4-worker-deployment/local-worker.log) · [Dry run](reports/stage-7.4-worker-deployment/dry-run.log)

## Active protected inventory

| Identity | Exact R2 object key | Worker route |
| --- | --- | --- |
| `bassoon-0fa55dd0d5f69158-1c2391dec99e9c49` | `assets/runtime/final-v1/bassoon-0fa55dd0d5f69158-1c2391dec99e9c49.aesgcm` | v2 collection route |
| `clarinet-e7dac0b664da12c7-4df3fd6fda66c76b` | `assets/runtime/final-v1/clarinet-e7dac0b664da12c7-4df3fd6fda66c76b.aesgcm` | v2 collection route |
| `double-bass-49f79687b5b80dda-17309eaa0e13bbfb` | `assets/runtime/final-v1/double-bass-49f79687b5b80dda-17309eaa0e13bbfb.aesgcm` | v2 collection route |
| `horn-c3cf15470a1ce6c6` | `assets/runtime/experiment-5.5/horn-c3cf15470a1ce6c6.aesgcm` | Existing variant C pilot route |
| `oboe-bcf2903aadef9c79-3d00d5302e435d30` | `assets/runtime/final-v1/oboe-bcf2903aadef9c79-3d00d5302e435d30.aesgcm` | v2 collection route |
| `snare-drum-b3c29417d68d277c-89bd192217d79553` | `assets/runtime/final-v1/snare-drum-b3c29417d68d277c-89bd192217d79553.aesgcm` | v2 collection route |
| `timpani-73114f1d16b248b6-18f5fc7a25c3bbf2` | `assets/runtime/final-v1/timpani-73114f1d16b248b6-18f5fc7a25c3bbf2.aesgcm` | v2 collection route |
| `trombone-c2d072aa0567a1d7-0efbc3e4d8ff245e` | `assets/runtime/final-v2/trombone-c2d072aa0567a1d7-0efbc3e4d8ff245e.aesgcm` | v2 collection route |
| `trumpet-1c78842bfce3e104-c486019ee1901ea0` | `assets/runtime/final-v1/trumpet-1c78842bfce3e104-c486019ee1901ea0.aesgcm` | v2 collection route |
| `tuba-49e85bc517b0cdd8-fce4c5c4e9675dc9` | `assets/runtime/final-v1/tuba-49e85bc517b0cdd8-fce4c5c4e9675dc9.aesgcm` | v2 collection route |

The collection allowlist contains nine entries and the embedded pilot route supplies the tenth. The pre-debranding Trombone identity is excluded. [v2 allowlist](scripts/protected-assets/collection-allowlist-v2.json) · [Publication manifest](reports/stage-7.2-publication-readiness/publication-v2.json) · [Remote object verification](3d-remote-asset-publication.md)

## Live baseline

The current Horn pilot passed its HTTPS authorization, CORS, private cache and exact plaintext checks. The production Vercel entry, existing audio manifest, studio atlas and published Piano all returned HTTP 200. Their response hashes are recorded for the post-deployment comparison. [Horn baseline](reports/stage-7.4-worker-deployment/live-horn-before.log) · [Production baseline](reports/stage-7.4-worker-deployment/production-before.json)

## Approval scope and verification plan

1. Deploy the existing Worker with the Wrangler wrapper using the persistent owner-only `worker-secrets-v2.json`. Upload the collection map alongside the new Worker version. Wrangler preserves the existing session-signing and Horn secrets when they are omitted from this file. [Wrangler deploy options](https://developers.cloudflare.com/workers/wrangler/commands/workers/)
2. Check the deployed version, binding metadata and secret names. Test all ten live HTTPS identities and independently verify ciphertext and plaintext pins, headers, rejection cases and CORS. Allow a genuine session to expire for the expiry check, without generating high traffic.
3. Use an isolated production build under the approved origin for focused Chromium and native Safari verification. Check the existing Vercel application and baseline assets again. Keep the final catalogue opt-in confined to the browser fixture.
4. If the deployment or verification exposes a regression, stop and restore the recorded Horn-compatible version at 100% if needed, using an explicit version rollback for this Worker. Then recheck the Horn pilot and record the failure. The previous R2 object and versioned secrets remain available. [Cloudflare rollback procedure](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/)

The optional rate-limit branch passed the injected local test with HTTP 429, `Retry-After: 60` and no R2 read. Neither the current Worker nor the planned configuration has an `ASSET_RATE_LIMIT` binding. The live check can verify that configuration without load testing. The local fixture can observe denied requests performing no reads. Live read counts will be reported only if observable with the existing access. [Rate-limit fixture result](reports/stage-7.4-worker-deployment/rate-limit.log)

## Live HTTPS verification

The deployed version exposes the same sole runtime R2 binding and exact application origin. The returned secret metadata confirms `ATLAS_COLLECTION_KEYS`, `ATLAS_HORN_KEY` and `ATLAS_TOKEN_SECRET`. The two existing values stayed in place. [Deployment log](reports/stage-7.4-worker-deployment/deploy.log) · [Deployed metadata](reports/stage-7.4-worker-deployment/production-after.json)

All ten identities, including the Horn pilot, acquired a session and returned the exact pinned OA55 ciphertext with `application/octet-stream` and `private, no-store`. Independent AES-GCM authentication and decryption matched all ten plaintext pins. Missing, invalid, genuinely expired and cross-asset authorization returned 401. Disallowed origin returned 403 without CORS approval. Unknown identities, retired Trombone and query strings returned 404. Unsupported methods returned 405. Session POST and model GET preflights returned 204 with the exact origin. Local denial tests observed no denied R2 reads. The live checks had no direct per-request R2 read counter. [Per-identity verification and rejection results](reports/stage-7.4-worker-deployment/live-verification.json)

## Browser and production isolation

Chromium ran the isolated production build under the allowed Vercel origin. The four models reached visible Inspector readiness. Trombone and Horn decrypted before parsing and completed Meshopt decoding. Bassoon decrypted and parsed as an uncompressed model. Piano loaded the published public GLB. All four returned to the Map and reused decoded resources without a new model fetch or protected session. Each startup had zero model requests. [Functional traces](reports/stage-7.4-worker-deployment/final-delivery-live-functional.json)

Native Safari 27.3 reached visible readiness and disposed the renderer for all four models at the exact Vercel origin. Each decoded-cache re-entry made no new acquisition. The three protected models used the actual HTTPS Worker with decryption before parsing. Piano used the public HTTPS object. Startup produced zero model requests. Safari blocked the first loopback asset attempt, so the isolated fixture loaded a single-file local production build into the browser document and supplied synthetic audio in memory. Chromium used the ordinary split production build. [Safari traces](reports/stage-7.4-worker-deployment/safari-live.json) · [Safari network checks](reports/stage-7.4-worker-deployment/safari-network.json)

The live Vercel HTML, audio manifest, decoded studio atlas and published Piano returned HTTP 200 after deployment and matched all pre-deployment response hashes. No Vercel deployment, catalogue activation, R2 write, cache invalidation or DNS change was made. The Worker did not require rollback. [Before](reports/stage-7.4-worker-deployment/production-before.json) · [After](reports/stage-7.4-worker-deployment/production-after.json)

Vercel Preview still requires an explicitly approved preview origin. Real-audio and physical mobile validation remain separate gates before production cutover.
