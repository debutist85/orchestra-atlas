# Orchestra Atlas — Experiment 5.5.1 · Protected Horn pilot

The local Wrangler configuration targets the existing `orchestra-atlas-protected` Worker and `PROTECTED_ASSETS` binding to the existing bucket of the same name. The deployed configuration enables only the variant C routes and allows the exact origin `https://orchestra-atlas.vercel.app`. The ordinary build and catalogue are outside this pilot. [Wrangler configuration](scripts/protected-assets/wrangler.toml) · [Worker implementation](scripts/protected-assets/worker.mjs)

## Authorization

Updating the existing Worker requires **Workers Editor** scoped to that Worker. Deployment and Worker secret management use this role. The native R2 binding needs no additional direct bucket permissions for deployment. Uploading and verifying the object uses a separate R2 S3 credential with **Object Read & Write** scoped to `orchestra-atlas-protected`. If temporary object-scoped credentials are available, restrict their actions to PutObject, HeadObject and GetObject on the single pilot key. The upload must use `If-None-Match: *` on S3 PutObject. Stop on 409 or 412 and verify the existing object before proceeding. No zone, DNS or account-admin permissions are needed for a scoped Worker deployment and object upload. [Workers authorization](https://developers.cloudflare.com/workers/authorization/workers/) · [R2 credentials](https://developers.cloudflare.com/r2/reference/cli-commands/) · [R2 conditional writes](https://developers.cloudflare.com/r2/api/s3/conditional-operations/)

## Prepared package and secret handling

[The preparation script](scripts/protected-assets/prepare-pilot.sh) creates an owner-only temporary directory and generates two independent 32-byte random values encoded as base64. `ATLAS_TOKEN_SECRET` signs short-lived sessions. `ATLAS_HORN_KEY` encrypts the pinned Horn. Use the same key file for upload preparation and Worker configuration. The directory contains the encrypted envelope and a manifest with plaintext and ciphertext hashes. The target key is `assets/runtime/experiment-5.5/horn-c3cf15470a1ce6c6.aesgcm`. The envelope is 3,210,828 bytes.

Keep the verified deployment credential in the gitignored `.env.cloudflare.local` as `ATLAS_WORKER_DEPLOYMENT_TOKEN`, with mode `0600`. Use the wrapper below with Wrangler on PATH, or set `ATLAS_WRANGLER_BIN` to an existing Wrangler executable. The wrapper supplies the token as `CLOUDFLARE_API_TOKEN` only in Wrangler’s child environment. It uses the project’s existing Cloudflare account ID and excludes the R2 S3 credentials from that environment. [Wrangler wrapper](scripts/protected-assets/wrangler.mjs)

```sh
node scripts/protected-assets/wrangler.mjs list
```

For a future authorized deployment, prepare an owner-only JSON secrets file containing only the two Worker secrets above. Populate it from the prepared key files without printing their contents. Set `pilot_secrets_file` to that private file path and use the deployment command below to send both secrets with the Worker version.

Upload the envelope as `application/octet-stream` through the private S3 endpoint with a conditional create-only write. The bucket name and key are explicit in the command below. Select the bucket-scoped credentials via the AWS CLI credential mechanism and set `r2_endpoint` to the account's private R2 S3 endpoint.

```sh
aws s3api put-object --endpoint-url "$r2_endpoint" \
  --bucket orchestra-atlas-protected \
  --key assets/runtime/experiment-5.5/horn-c3cf15470a1ce6c6.aesgcm \
  --body "$pilot_dir/horn-c3cf15470a1ce6c6.aesgcm" \
  --content-type application/octet-stream --if-none-match '*'
```

Verify the stored ciphertext against the local manifest. Then deploy only the existing Worker using `node scripts/protected-assets/wrangler.mjs deploy "$pilot_secrets_file"`. Preserve the existing workers.dev URL. Verify the private bucket has public endpoints disabled and verify unauthenticated direct object access fails. Keep the temporary package secure until deployment is confirmed and the needed rollback material is stored securely.

## HTTPS validation

Run `node scripts/protected-assets/live-check.mjs` after the upload, secret configuration and Worker deployment. It tests the exact deployed URL, disabled B routes, missing authorization, forbidden origins and paths, preflight response, no-store delivery, ciphertext format and exact decrypted hash. It holds the issued token and key in memory and prints only the test outcome.

The isolated Vite pilot build targets the workers.dev address and selects Horn only. For a full browser smoke without a production deployment, serve the pilot build through local browser response overrides for the existing Vercel origin. Keep its browser origin at the exact allowlisted HTTPS origin, serve the local synthetic-audio fixtures, and let the workers.dev session and asset requests reach Cloudflare. Do not authorize an arbitrary local or preview origin. Use the [Safari interaction probe](scripts/protected-assets/safari-probe.js) to check visible readiness, rotation, zoom, Valves, return and decoded repeat. Also verify the origin preflight, failed-session recovery, and absence of protected startup requests. The prior loopback Safari run supplies a baseline. [Experiment 5.5 baseline](3d-protected-asset-delivery.md)

```sh
VITE_LOCAL_MODELS=false VITE_ASSET_DELIVERY_VARIANT=c \
  VITE_ASSET_DELIVERY_ORIGIN=https://orchestra-atlas-protected.debutist85.workers.dev \
  npm run build -- --mode asset-delivery-benchmark --outDir /tmp/atlas-protected-live-pilot
```

The encrypted Horn was uploaded with a conditional create-only PUT and read back with the scoped S3 credential. The stored SHA-256 matched the local envelope: `19cb3ad6a197c1d3bb63c00c4faafcd38436b58098f7cb29c9a9bf784ea6d8f7`. Anonymous access at the S3 endpoint returned HTTP 400 `InvalidArgument` and no object. This tests the S3 endpoint only. Public bucket domains and live Worker delivery remain unverified.

The authentication regression came from two `CLOUDFLARE_API_TOKEN` definitions in the local gitignored file. Both passed Cloudflare's official user-token verification. The first could list deployments on the expected account and Worker, and the second returned error `10000` for that same request. The dotenv parser selected the second. Neither token was substituted with an S3 credential, and there were no inherited authentication variables. The deployment used the first verified definition. The subsequent cleanup renamed it to `ATLAS_WORKER_DEPLOYMENT_TOKEN` and preserved the second as `ATLAS_CLOUDFLARE_USER_TOKEN_UNVERIFIED_SCOPE`. No project script or configuration identifies the second token’s purpose. Its metadata lookup returned HTTP 403, so its scope remains unverified. The wrapper ignores it. The renamed deployment token successfully listed the existing Worker deployments.

Wrangler deployed variant C with both secrets in one operation. Active version is `7175365d-f979-4f91-82af-7fe156693f19`. Prior deployment ID is `c6bcb585-b426-4c2d-b255-0bcc8aed84d0`, with version `69023400-6881-4b4e-b5e3-c7e0a13eb9bc`. The uploaded object remained untouched.

The live HTTPS smoke passed authorization, preflight, private cache headers and verification of the decrypted Horn hash. Native Safari loaded a static JSON document at the exact allowlisted Vercel origin and used the deployed Worker to make a successful session POST and encrypted asset GET. Browser Web Crypto produced the exact pinned 3,210,796-byte GLB from the 3,210,828-byte ciphertext envelope. This checks live browser delivery and decryption. The full Inspector interaction smoke remains the earlier loopback validation. The production application was not deployed.
