# Map illustration delivery audit

The original production map assigned `img.src` when a group entered navigation, then revealed its layer using camera progress even if the image had not decoded. Hidden layers could accumulate per group and orientation. The composition preview used a separate width-based `srcSet` that the production map did not use. These are DOM images composited by the browser. The app allocates no Three.js illustration textures.

The configured public media origin returned 21 originals and 21 small WebPs. All 42 responses had `Content-Type: image/webp` and an ETag. None returned `Cache-Control`, `Age`, or `CF-Cache-Status`. The requests in this audit took 84–620 ms including the response body and four concurrent readers. The new bucket's authenticated inventory contained 21 originals and zero small variants. Its public delivery and cache behavior were not measured. The configured `r2.dev` endpoint is a development endpoint. Cloudflare documents edge caching through a custom domain. [Cloudflare R2 caching](https://developers.cloudflare.com/cache/interaction-cloudflare-products/r2/)

All source and existing small variants have an alpha channel. Originals total 7.67 MiB transferred and 90.50 MiB estimated decoded RGBA. Existing small variants total 4.56 MiB and 54.71 MiB respectively. Nine small variants reduce dimensions and save at least 15% in bytes.

## Inventory and local encoding experiment

Each variant column gives pixel dimensions and compressed KiB. Decoded memory is estimated at four bytes per pixel and excludes browser overhead and compositor allocations. The experiment encodes at WebP quality 78 with full alpha quality and a longest edge of 768 or 1920 pixels. These encodes were made from the original R2 WebPs and remain local evaluation artifacts. The script accepts matching PNG or TIFF masters through `--masters` to avoid generation loss where masters are available. Runtime uses the existing encodes.

| Illustration | Original | Existing small | Existing saving | Decoded MiB original / small | Trial small | Trial large |
|---|---:|---:|---:|---:|---:|---:|
| bass-drum | 1143×1185 / 681.0 | 1143×1185 / 666.1 | 2.2% | 5.17 / 5.17 | 741×768 / 363.5 | 1143×1185 / 653.8 |
| bassoon | 335×1421 / 98.1 | 335×1421 / 89.5 | 8.8% | 1.82 / 1.82 | 181×768 / 28.8 | 335×1421 / 88.1 |
| brass | 1478×1064 / 550.5 | 320×230 / 34.4 | 93.8% | 6.00 / 0.28 | 768×553 / 199.3 | 1478×1064 / 531.1 |
| celesta | 992×1022 / 479.2 | 992×1022 / 469.3 | 2.1% | 3.87 / 3.87 | 745×768 / 320.5 | 992×1022 / 461.5 |
| cello | 523×1516 / 224.1 | 262×759 / 56.0 | 75% | 3.02 / 0.76 | 265×768 / 55.1 | 523×1516 / 213.9 |
| clarinet | 270×1401 / 98.1 | 270×1401 / 89.3 | 9% | 1.44 / 1.44 | 148×768 / 30.2 | 270×1401 / 87.6 |
| contrabass | 847×1857 / 364.7 | 424×930 / 93.8 | 74.3% | 6.00 / 1.50 | 350×768 / 62.1 | 847×1857 / 349.4 |
| flute | 202×1448 / 84.7 | 202×1448 / 76.0 | 10.2% | 1.12 / 1.12 | 107×768 / 25.9 | 202×1448 / 74.9 |
| harp | 898×1752 / 510.4 | 898×1752 / 498.2 | 2.4% | 6.00 / 6.00 | 394×768 / 103.5 | 898×1752 / 490.1 |
| horn | 1149×1039 / 355.5 | 575×520 / 114.8 | 67.7% | 4.55 / 1.14 | 768×694 / 196.3 | 1149×1039 / 340.7 |
| marimba | 1509×894 / 387.1 | 1509×894 / 377.3 | 2.5% | 5.15 / 5.15 | 768×455 / 108.3 | 1509×894 / 371.9 |
| oboe | 212×1428 / 96.0 | 212×1428 / 86.9 | 9.5% | 1.15 / 1.15 | 114×768 / 31.0 | 212×1428 / 84.7 |
| percussions | 1086×1448 / 562.2 | 320×427 / 60.1 | 89.3% | 6.00 / 0.52 | 576×768 / 202.0 | 1086×1448 / 546.5 |
| strings | 1086×1448 / 763.5 | 543×724 / 252.5 | 66.9% | 6.00 / 1.50 | 576×768 / 282.2 | 1086×1448 / 723.8 |
| timpani | 1025×1360 / 525.0 | 1025×1360 / 512.8 | 2.3% | 5.32 / 5.32 | 579×768 / 216.6 | 1025×1360 / 506.8 |
| trombone | 1086×1448 / 131.0 | 1086×1448 / 122.2 | 6.8% | 6.00 / 6.00 | 576×768 / 45.3 | 1086×1448 / 121.2 |
| trumpet | 1774×587 / 258.9 | 1774×587 / 250.9 | 3.1% | 3.97 / 3.97 | 768×254 / 56.0 | 1774×587 / 246.7 |
| tuba | 937×1679 / 604.8 | 937×1679 / 591.5 | 2.2% | 6.00 / 6.00 | 429×768 / 130.9 | 937×1679 / 584.5 |
| viola | 588×1397 / 297.7 | 294×698 / 90.8 | 69.5% | 3.13 / 0.78 | 323×768 / 107.3 | 588×1397 / 287.4 |
| violin | 522×1403 / 282.7 | 261×702 / 81.1 | 71.3% | 2.79 / 0.70 | 286×768 / 99.1 | 522×1403 / 270.3 |
| woodwinds | 1086×1448 / 496.8 | 320×427 / 54.0 | 89.1% | 6.00 / 0.52 | 576×768 / 177.5 | 1086×1448 / 476.4 |

Trial small totals 2.77 MiB. Trial large totals 7.34 MiB. Review engraving, dark gradients and edges against the source before promoting either set. Generated filenames include content hashes suitable for long-lived cache headers after publication. Existing R2 objects and cache settings were left in place.

Run `npm run images:optimize -- --source /path/to/originals --output /path/to/experiment` to regenerate the files and JSON report. Place any existing `-sm.webp` files alongside the originals for the comparison. Pass `--inventory-output src/modules/orchestra-map/illustrations/illustration-variants.json` to refresh the runtime inventory from verified deployed files.

## Runtime delivery

Both map renderers load optimized neutral variants from public R2 under
`assets/images/generated/neutral/`. The directory contains 21 large and 21 small
full-frame WebPs, including neutral family artwork and fallbacks for instrument
artwork. The production navigation map uses published tint variants under
`assets/images/generated/` when the authored treatment matches.
Both generated illustration paths are relative to the same `VITE_MEDIA_URL`
used by audio, GLBs and video. With the base unset, the map uses local neutral
artwork and live tinting. A development server can use a same-origin local
directory such as `VITE_ILLUSTRATION_URL=/images/instruments`, or an empty
override to use the default local artwork paths. The S3 endpoint is for
authenticated storage access.

Press **I** in development to inspect the requested and displayed variants, download and decode timings, and decoded cache estimate. A ready asset has completed load and explicit browser decode. On late arrival, its DOM image is attached at zero opacity and revealed through a short fade. Camera movement starts independently of image readiness. The cache targets 40 MiB and 10 decoded entries in ordinary conditions, or 18 MiB and five entries on constrained devices. Visible artwork and current and parent assets can temporarily exceed the target. The browser manages its own HTTP cache and compositor resources separately.

The production layer keeps at most one incoming and one outgoing illustration.
The masked image carries both its projected transform and its fade opacity.
An already visible small variant stays in place during travel and is replaced
by the decoded original once the camera settles. No variant blend surface is
needed. The asset cache continues to protect connected images from eviction.

## Browser checks

The cold-cache Chrome test held the Strings response until the camera arrived.
The baseline revealed the loaded image at its authored opacity of 0.30. The
new loader mounted the decoded image at opacity 0 and ran its 180 ms fade.
The test also checks decoded reuse on return, rapid retargeting, and unchanged
bounds when the Woodwinds original replaces its small variant at DPR 3.
These are controlled response-delay and software-renderer checks. They do not
measure production frame times or simultaneous audio and image network traffic.
