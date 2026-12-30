# Orchestra Atlas — Experiment 5.4 · Meshopt production integration

The ordinary production build can now decode exact Meshopt and original GLBs through the same Inspector. The verified mixed collection is the local baseline. The live Vercel application, remote catalogue URLs, protected Worker and R2 objects were left untouched. [Compression study](3d-meshopt-compression.md) · [Decoder readiness](3d-meshopt-adoption.md) · [Collection verification](3d-meshopt-collection.md) · [Protected pilot](3d-protected-asset-delivery-adoption.md)

## Decoder and startup

The loader uses the Three.js r186 main-thread Meshopt decoder. A shared document-level promise handles lazy loading and WebAssembly initialization. Startup asks for the decoder through existing optional Explore preparation after essential audio is ready. It shares the existing 700 ms optional budget with the Explore feature and studio environment. No startup code acquires an instrument model.

GLTFLoader only calls the adapter for a Meshopt buffer view. Original GLBs keep the same parsing path and can load after a decoder initialization error. Decoder and acquisition errors on compressed loads reach the existing Inspector return path and failed acquisitions are evicted. A full reload can recover when the browser has retained a failed decoder module for the current document. Model cache identity, concurrent promise sharing, cancellation, visibility barriers, texture scheduling, renderer ownership and disposal stay on their existing paths. The old worker mode remains isolated to its explicitly selected benchmark. [Decoder adapter](src/lib/model-inspector/meshopt-decoder.ts) · [Resource cache](src/lib/model-inspector/model-resource.ts) · [Explore preparation](src/app/transitions/explore-feature.tsx)

The ordinary production build emits one dynamically imported decoder chunk of **26,486 B raw and 7,248 B gzip**. Both the decoder and Explore remain outside the static bootstrap graph. The production distribution excludes the mixed stage and its routing map. Three production-mode loopback launches recorded decoder readiness 21–24 ms after audio readiness, including the opportunity to prepare the shared feature and studio environment in parallel. Each run admitted the Map and showed no startup model request. The small synthetic-audio sample does not establish a production startup regression or improvement. [Production build](reports/experiment-5.4-meshopt/build-production.log) · [Bundle isolation](reports/experiment-5.4-meshopt/test-isolation.log) · [Browser startup traces](reports/experiment-5.4-meshopt/overview/trials.json)

## Verified local baseline

The staging command checks all 16 source lengths and SHA-256 values against the Stage A pins and verifies the 11 selected derivative checksums against the independent reconstruction and validation evidence. It copies assets into `public/3d/instrument-pack-staging/meshopt-mixed/` using create-only copies, verifies the staged files, and writes the local routes map. An existing staged file must match its pin. No derivative was regenerated.

| Local representation | Instrument slots |
| --- | --- |
| Exact Meshopt | Flute, Horn, Harp, Piano, Marimba, Violin and Viola sharing one file, Trombone, Oboe, Trumpet, Snare Drum, Clarinet |
| Original GLB | Tuba, Timpani, Contrabass, Bassoon, Cello |

The 16 unique staged files total **55,033,760 B**, a **28.2%** reduction from the 76,671,324 B source collection. The local stage is selected in ordinary development local mode or in a build with `VITE_LOCAL_MODELS=true`. With remote model delivery selected, the application resolves the existing URLs. [Staging command](scripts/3d-toolchain/stage-meshopt-mixed.mjs) · [Collection pins](reports/experiment-5.3-meshopt/collection.json) · [Independent verification](reports/experiment-5.3-meshopt/independent-verification.json)

The Cello credits now match the checksum-pinned Sketchfab runtime file, **Cello Sketchfab**, Limpskin (`edtom59`), CC BY 4.0. The runtime hash and `requires-review` status remain in place. The notice records that modifications were unverified. The historical pack export retains its separate record. All other licence records remain unchanged. [Current Cello credits](public/licenses/optimized/cello.json) · [Licence review evidence](3d-asset-licence-review.md)

## Focused validation

- Chromium reached visible readiness and verified renderer disposal for compressed Flute and Horn and uncompressed Bassoon. The compressed runs recorded three and 15 Meshopt buffer views respectively. Bassoon recorded zero. Local staged paths were observed in the network trace. [Overview traces](reports/experiment-5.4-meshopt/overview/trials.json)
- Violin repeat and Violin-to-Viola both reused the same decoded staged model without a further asset transfer. [Cache traces](reports/experiment-5.4-meshopt/reuse/trials.json)
- An injected model HTTP 503 offered the existing return action. Re-entry recovered. An injected WebAssembly rejection during optional startup admitted the Map, then showed the compressed-model recovery action. Uncompressed Bassoon reached readiness in the same failed-decoder document. A clean document rendered compressed Flute and passed hotspot, Map return and re-entry. [Failure and recovery traces](reports/experiment-5.4-meshopt/production-functional.json)
- An isolated Chromium build was served from loopback through browser interception at the allowlisted Vercel origin. The existing Worker serviced the actual HTTPS session and protected Horn request. Decryption finished before parsing. The Inspector decoded, displayed and focused the Bell hotspot, returned to the Map, and entered again from decoded cache without a second acquisition. The app used a synthetic audio fixture. [Live protected Horn trace](reports/experiment-5.4-meshopt/protected-live-functional.json)
- Native Safari 27.3 on macOS rendered the staged compressed Horn through the ordinary build. The trace showed 15 decoded views. Scripted rotation and zoom moved the anchor projections, Valves opened, Map return disposed the renderer, and repeat entry reused the decoded model without fetching, parsing or decoding again. [Safari trace](reports/experiment-5.4-meshopt/safari-horn.json) · [Valves screenshot](reports/experiment-5.4-meshopt/safari-horn-valves.png)
- Production and local builds, lint with existing warnings, module and production isolation, composition, spatial, focused model attribution, deduplication, preparation lifecycle, and Inspector lifecycle checks passed. The protected protocol checks also passed. [Focused checks](reports/experiment-5.4-meshopt/focused.log) · [Protected protocol checks](reports/experiment-5.4-meshopt/protected-local.log)

## Protected delivery and publication

The asset acquisition layer selects protected delivery by its configured endpoint. It supplies GLB bytes only after response authentication and, for encrypted delivery, successful AES-GCM decryption. Compression selection comes from the GLB extension and does not depend on the delivery policy or filename. This supports original and Meshopt GLBs through either public acquisition or protected acquisition. The current Worker continues to allow only the existing protected Meshopt Horn. Encrypted original GLB delivery was not a live Worker test. Protected delivery supplies an access deterrent and does not establish legal compliance. [Acquisition layer](src/lib/model-inspector/experimental-asset-delivery.ts)

Final publication requires the remaining targeted texture work, final immutable pins, rights and attribution review, and physical mobile validation. Keep purchased assets on an approved delivery path. Verify the approved objects, cache and origin policy, decoded cache behavior and rendering on the final domains, then review the publication and rollback sequence before changing remote catalogue paths. Production playback with real audio and the full collection browser matrix were outside this focused check.

## Reproduction

```sh
node scripts/3d-toolchain/stage-meshopt-mixed.mjs
VITE_LOCAL_MODELS=false npm run build -- --manifest --outDir /tmp/atlas-meshopt-production
VITE_MEDIA_URL=/__media VITE_LOCAL_MODELS=true npm run build -- --manifest --outDir /tmp/atlas-meshopt-local
npm run test:isolation
```

For browser traces, start the existing local studio preview with `ATLAS_STARTUP_AUDIO=silent-http`. Exercise Flute, Horn and Bassoon using the model benchmark's scenario A and Violin using D and alias. The functional runner's `production` and `protected-live` policies cover the injected failures and the live Worker respectively.
