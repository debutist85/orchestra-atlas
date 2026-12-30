# Orchestra Atlas — Experiment 5.5 · Lightweight protected asset delivery

## Decision

**Use variant B for a dedicated Horn pilot, conditional on live infrastructure checks and owner review.** It removes the public bucket URL from the new runtime path and puts a short-lived access check ahead of the R2 read. Once authorized, the visitor still receives a reusable GLB. Variant C adds a real barrier to opening the asset response directly and requires a separate key in the session response. A visitor with access to that session can still recover the GLB. The existing public Horn remains available. This is a delivery experiment and supplies no legal clearance.

## Implementation and scope

No Experiment 5.4 checkpoint was found in the repository or current branch history. The existing Meshopt collection changes were retained. All three builds use the verified exact Meshopt Horn from Experiment 5.3, a 3,210,796-byte file pinned at SHA-256 `c3cf15470a1ce6c6889ebaa48ec383c0a8b3d236573a294bb848db718ee45f86`. A is a locally served equivalent of public delivery with the existing public cache policy. The deployed public Horn uses a different, uncompressed representation, so a direct timing comparison against it would conflate encoding and delivery. B streams the exact GLB through the Worker. C streams an AES-256-GCM envelope. [Source pin and exact verification](3d-meshopt-collection.md) · [Licence review](3d-asset-licence-review.md)

The experiment-only build flag selects the Horn URL and enables the existing Meshopt decoder. The shared acquisition cache still uses a stable, versioned asset URL. Authorization and decryption happen on a cold model acquisition. Parallel callers reuse the existing in-flight resource. Failed entries leave the cache and can be requested again after returning to the Map. A 401 can refresh the session once. No model or session request was added to startup. The renderer, studio environment, texture scheduling, audio-first policy and transition entry points retain their existing ownership. The ordinary production build passed and its output contained no experiment endpoint, versioned Horn path or protected key handling. No production catalogue paths, licence records or public objects changed. [Acquisition](src/lib/model-inspector/experimental-asset-delivery.ts) · [Existing resource owner](src/lib/model-inspector/model-resource.ts) · [Build gate](vite.config.ts)

The Worker accepts a session POST and an asset GET for explicitly allowlisted B/C routes. It issues a stateless, variant- and version-scoped HMAC token valid for two minutes. It validates tokens before accessing the native R2 binding, rejects extra query strings, and never derives an R2 key from user input. Session and protected asset responses are no-store. There is one allowed origin and an optional rate-limit binding. Origin checks are browser restrictions and can be supplied by a non-browser client. An anonymous token can be obtained by clients that meet the request conditions. The Worker has no persistent session state. [Worker source](scripts/protected-assets/worker.mjs) · [R2 binding reference](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/)

C uses a four-byte format marker, 12 random IV bytes, ciphertext and a 16-byte tag. The header is authenticated. The offline tool verifies the pinned input and round-trips the output against the same SHA-256, producing plaintext and ciphertext hashes. The application imports the key with Web Crypto as non-extractable, decrypts the payload and passes plaintext to the existing GLTFLoader. The encrypted buffer is scoped to the acquisition and becomes eligible for collection after decryption. For C, the predictable temporary payload peak is at least 6,421,624 bytes across the simultaneously live encrypted and decrypted buffers, versus one 3,210,796-byte response buffer for A/B. This is an estimate based on payload sizes. Browser network staging, cryptographic implementation allocations, parsing and GPU allocations were not measured. [Encryption utility](scripts/protected-assets/encrypt.mjs)

## Focused benchmark

Eighteen cold trials passed using Chromium 159, hardware WebGL, paused playback, 1200×800 at DPR 1 and the offline 128 px studio environment. The three repetitions per variant used rotating variant order. The constrained profile was 10 Mbps with 80 ms latency. The same-origin loopback matrix isolates session and decryption overhead from public R2 and Worker edge latency. All entries reached visible readiness, returned with renderer disposal, and had no instrument request before startup readiness.

| Network | Variant | Session ms | Asset request to response ms | Response body ms | Asset body bytes | Decrypt ms | GLTFLoader parse ms | Explore to ready ms | Max pending frame gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary | A | — | 8.2 | 7.6 | 3,210,796 | — | 24.3 | 169.9 | 16.7 |
| Ordinary | B | 10.4 | 3.7 | 4.0 | 3,210,796 | — | 25.1 | 161.2 | 16.7 |
| Ordinary | C | 9.9 | 3.6 | 5.2 | 3,210,828 | 2.0 | 24.8 | 168.8 | 16.6 |
| 10 Mbps, 80 ms | A | — | 82.7 | 2,595.9 | 3,210,796 | — | 28.5 | 2,818.1 | 24.9 |
| 10 Mbps, 80 ms | B | 86.1 | 84.7 | 2,576.0 | 3,210,796 | — | 23.4 | 2,899.4 | 16.7 |
| 10 Mbps, 80 ms | C | 83.4 | 86.0 | 2,578.3 | 3,210,828 | 2.6 | 28.9 | 2,901.1 | 16.7 |

Values are medians, with ranges in the raw results. B and C took about 81–83 ms longer than A under throttling, consistent with one added session round trip. Ordinary runs varied by a similar amount to the small differences between medians. No long tasks were reported. Chromium recorded 3,211,098, 3,211,238 and 3,211,277 transfer bytes for the A, B and C asset exchanges, including response headers. Median B and C session exchanges added 471 and 524 bytes. C adds 32 bytes to the model body and does not issue a separate key request. The loopback matrix was same-origin and incurred no CORS preflights. [Raw timing, frame, and HTTP results](reports/experiment-5.5-protected-delivery/results.json)

All three variants reused the decoded model on a second same-document visit. That visit made no session or model request and did no parse or decrypt. A separate A warm-document run was a decoded-cache miss and an HTTP disk-cache hit with zero model transfer bytes. B and C responded with `Cache-Control: private, no-store` on each protected exchange. The B/C cold results therefore describe a network acquisition even when the versioned URL is unchanged.

## Safari and protection checks

Native Safari 27.3 on macOS rendered C using separate loopback app and Worker origins. Before Explore, the browser had made zero protected requests. The server recorded session POST 200, Authorization preflight OPTIONS 204 and asset GET 200. The browser reported successful decryption and visible readiness. Scripted pointer rotation and wheel zoom changed Horn's marker projections, the Valves hotspot opened, and returning to the Map disposed the renderer. The second entry hit the decoded cache with no added protected requests and no second decryption. This confirms native browser compatibility in the local fixture. A separate injected session 503 produced a recoverable model error in the Inspector. Returning to the Map and reopening Horn succeeded on a fresh acquisition. Live HTTPS edge behavior, mobile Safari and remote R2 remain unverified. [Safari interaction and recovery record](reports/experiment-5.5-protected-delivery/safari-results.json) · [Safari screenshot](reports/experiment-5.5-protected-delivery/safari-horn-valves.png) · [Worker HTTP trace](reports/experiment-5.5-protected-delivery/safari-worker.log) · [Envelope checksums](reports/experiment-5.5-protected-delivery/envelope-safari.json)

The automated local check passed pinned A/B/C content equivalence, fresh IVs, token signature integrity and expiry, variant scope, missing authorization, forbidden origins and methods, query and path rejection, the optional limiter's 429 path and preflight headers. The R2 test double recorded zero reads from rejected requests. Separate tests exercised missing key and failed session responses, a bounded refresh after a 401, and successful reacquisition. Altered ciphertext failed Web Crypto authentication. The C response body starts with the envelope marker and cannot be opened directly as a GLB. B's successful response body is the GLB. The local equivalent of the A route is disabled for B/C runs. [Executable checks](scripts/protected-assets/check.mjs) · [Check output](reports/experiment-5.5-protected-delivery/protection-checks.log)

Tokens expire at the Worker. Expiration does not revoke a key or a previously downloaded asset. C's header and ciphertext are observable in network tools and its asset key is delivered in a separate JSON response as part of the session. A recipient can retain both, capture the decrypted model in the browser or extract data after decoding. B offers the smaller implementation and operational surface. C adds payload handling and key rotation for limited additional protection against casual retrieval.

## Infrastructure, cost and live verification

The repository documents an existing private R2 bucket and a prior successful anonymous-access denial on a private archival object. The dedicated test configuration binds that bucket and restricts reads to two explicitly named keys under `assets/runtime/experiment-5.5/`. Runtime objects and original archives remain in separate prefixes. A native R2 binding grants the Worker access to the bucket, so the exact allowlist is an application control. A runtime-only bucket would narrow that permission boundary if the architecture is adopted. No active Wrangler installation or Worker deployment configuration was present before this experiment, and the environment exposed R2-scoped credential settings. The network sandbox denied external DNS. Automatic approval review also rejected the read-only API capability check because it would transmit the existing R2 token to Cloudflare’s API without specific destination authorization. Live account permissions, test-object public denial, deployed CORS and edge rate limiting remain unverified. No remote objects, routes, Worker deployments or charges were created. [Existing R2 configuration and earlier checks](docs/modular-architecture-stage-5.5.md) · [Private bucket settings](https://developers.cloudflare.com/r2/buckets/public-buckets/)

Each cold B/C acquisition uses one session POST, one authenticated asset GET, and one R2 Class B read. C ships its key with the session and needs no third application request. A separate Worker origin adds a browser preflight for the Authorization header when the preflight cache is cold. That is one additional Worker invocation and no R2 read. Decoded-cache hits need none of these requests. A rejected request never reaches R2. The two test objects would use about 6.42 MB of Standard storage. At 10,000 cold entries per month, the pilot would use roughly 20,000–30,000 Worker requests and 10,000 Class B reads, excluding retries and rejected traffic. Published allowances include 100,000 Worker requests per day on Free, up to 10 GB-month Standard R2 storage and 10 million Class B reads per month before R2 overage. R2 egress is free. These allowances are shared at account scope. A paid Worker plan starts at US$5 per month, with request and CPU charges beyond included usage. Account limits and pricing at rollout require owner verification. The optional rate limiter is per Cloudflare location and approximate. [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [R2 pricing](https://developers.cloudflare.com/r2/pricing/) · [Rate limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

## Pilot, migration and rollback

1. The owner can authorize a separate Worker deployment credential for the test account and approve the Cloudflare destination for the capability check, or provision the dedicated Worker and bindings in the dashboard. Confirm account usage and keep the private bucket's public development URL and public custom domains disabled. Set the exact HTTPS test frontend origin and use Worker secrets for signing material and the C asset key. Keep credentials outside the repository and frontend environment.
2. Upload the two test representations with create-only conditions and immutable versioned keys. Verify R2 object identity and size through an authorized read and try the corresponding unauthenticated public endpoints to confirm denial. Test cross-origin authorization, cache headers, recoverable failures and rate limiting on the real Worker. Start with Horn. Keep the public catalogue unchanged during the pilot.
3. For an approved collection migration, stage Horn, Bassoon, Contrabass, Clarinet, Oboe, Snare Drum, Timpani, Trombone, Trumpet and Tuba. Confirm the purchase terms and attribution basis separately. Earlier migration documentation records owner confirmation for browser-downloadable pack use. The subsequent licence review identified the limits of the available purchase paperwork and a separate Cello attribution mismatch. Exclude Cello from the pack rollout while its record is reconciled. Preserve existing public Creative Commons delivery and the Piano review conditions.
4. After the approved cutover, inventory superseded public GLBs and all historical URLs. Confirm private, checksum-verified rollback copies, then remove public copies and purge applicable custom-domain/CDN caches under separate authorization. Recheck old bucket, custom-domain and legacy URLs. Prior browser or user copies can persist.
5. Roll back within the protected route to a prior approved private object or Worker version. Keep private copies available and verify first entry, cancellation, repeat entry and model return after switching. Restore a public path only if separately approved for that asset and delivery policy.

## Reproduction

```sh
node --experimental-strip-types scripts/protected-assets/check.mjs
sh scripts/protected-assets/benchmark.sh build
sh scripts/protected-assets/benchmark.sh timing
sh scripts/protected-assets/benchmark.sh reuse
sh scripts/protected-assets/benchmark.sh warm
node scripts/protected-assets/results.mjs
```

The benchmark uses loopback HTTP, the verified baked studio atlas, the same browser and Inspector configuration, and synthetic silence. Remote latency and deployment behavior require the approved test Worker.

To reproduce the separate-origin Safari smoke, build and start the two local origins in separate terminals. Open the Horn Map route, ensure the Safari tab is visible, and load [the interaction probe](scripts/protected-assets/safari-probe.js). Start Explore from the Map, then verify the first entry, interactions, Map return and re-entry.

```sh
VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=false VITE_ASSET_DELIVERY_VARIANT=c \
  VITE_ASSET_DELIVERY_ORIGIN=http://127.0.0.1:4177 \
  npm run build -- --mode asset-delivery-benchmark --outDir /tmp/atlas-protected-safari
node scripts/protected-assets/serve-worker-fixture.mjs c 4177
ATLAS_STARTUP_AUDIO=silent-http ATLAS_STARTUP_NATIVE_OBSERVER=1 \
  node scripts/studio-environment/preview-brotli.mjs /tmp/atlas-protected-safari \
  reports/experiment-2.1-studio/bake-128/studio-r186.rgba16f.br 128 4176
```
