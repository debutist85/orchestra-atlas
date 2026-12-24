# Navigation illustration asset inventory

The audit fetched and decoded all 21 deployed originals and all 21 deployed `-sm.webp` files from the default media origin. `node scripts/audit-navigation-artwork.mjs` repeats the scan and writes its JSON, the inspected files and the nine local test variants to the printed temporary directory. The script accepts an optional media directory URL and performs only HTTP reads.

Decoded MiB assumes four bytes per pixel. Alpha percentages refer to exact alpha values of 0, 1–254 and 255 before CSS masking, respectively. Bounding boxes use zero-based x/y and include every pixel whose alpha is above zero, including faint edges. Padding is the number of entirely transparent pixels outside that box on each side. Reduction is relative to each original. A small variant marked unused is deployed but the runtime manifest excludes it.

| Asset | Variant | Dimensions (px) | Compressed bytes | RGBA MiB | Alpha channel | Clear / partial / opaque (%) | Content x,y · w×h | Padding T/R/B/L (px) | Width / height / area reduction (%) |
|---|---|---:|---:|---:|---|---:|---:|---:|---:|
| bass-drum.webp | original | 1143×1185 | 697,372 | 5.17 | Yes | 48.25 / 49.94 / 1.80 | 18,26 · 1095×1117 | 26/30/42/18 | – |
| bass-drum.webp | small (unused) | 1143×1185 | 682,050 | 5.17 | Yes | 48.25 / 49.94 / 1.80 | 18,26 · 1095×1117 | 26/30/42/18 | 0.0 / 0.0 / 0.0 |
| bassoon.webp | original | 335×1421 | 100,498 | 1.82 | Yes | 79.74 / 19.87 / 0.39 | 33,33 · 264×1362 | 33/38/26/33 | – |
| bassoon.webp | small (unused) | 335×1421 | 91,688 | 1.82 | Yes | 79.74 / 19.87 / 0.39 | 33,33 · 264×1362 | 33/38/26/33 | 0.0 / 0.0 / 0.0 |
| brass.webp | original | 1478×1064 | 563,676 | 6.00 | Yes | 61.67 / 36.91 / 1.41 | 107,106 · 1364×958 | 106/7/0/107 | – |
| brass.webp | small | 320×230 | 35,202 | 0.28 | Yes | 46.50 / 53.50 / 0.00 | 23,23 · 296×207 | 23/1/0/23 | 78.3 / 78.4 / 95.3 |
| celesta.webp | original | 992×1022 | 490,698 | 3.87 | Yes | 50.93 / 48.55 / 0.52 | 46,51 · 910×923 | 51/36/48/46 | – |
| celesta.webp | small (unused) | 992×1022 | 480,524 | 3.87 | Yes | 50.93 / 48.55 / 0.52 | 46,51 · 910×923 | 51/36/48/46 | 0.0 / 0.0 / 0.0 |
| cello.webp | original | 523×1516 | 229,436 | 3.02 | Yes | 66.85 / 33.09 / 0.05 | 24,33 · 476×1461 | 33/23/22/24 | – |
| cello.webp | small | 262×759 | 57,382 | 0.76 | Yes | 62.95 / 37.05 / 0.00 | 12,16 · 238×732 | 16/12/11/12 | 49.9 / 49.9 / 74.9 |
| clarinet.webp | original | 270×1401 | 100,484 | 1.44 | Yes | 73.90 / 25.66 / 0.44 | 46,36 · 180×1314 | 36/44/51/46 | – |
| clarinet.webp | small (unused) | 270×1401 | 91,414 | 1.44 | Yes | 73.90 / 25.66 / 0.44 | 46,36 · 180×1314 | 36/44/51/46 | 0.0 / 0.0 / 0.0 |
| **contrabass.webp** | original | 847×1857 | 373,472 | 6.00 | Yes | 72.50 / 27.11 / 0.38 | 90,10 · 667×1793 | 10/90/54/90 | – |
| **contrabass.webp** | small | 424×930 | 96,000 | 1.50 | Yes | 67.98 / 32.02 / 0.00 | 45,5 · 334×898 | 5/45/27/45 | 49.9 / 49.9 / 74.9 |
| flute.webp | original | 202×1448 | 86,684 | 1.12 | Yes | 73.19 / 26.02 / 0.78 | 47,26 · 126×1399 | 26/29/23/47 | – |
| flute.webp | small (unused) | 202×1448 | 77,836 | 1.12 | Yes | 73.19 / 26.02 / 0.78 | 47,26 · 126×1399 | 26/29/23/47 | 0.0 / 0.0 / 0.0 |
| harp.webp | original | 898×1752 | 522,636 | 6.00 | Yes | 64.71 / 35.03 / 0.26 | 39,31 · 807×1721 | 31/52/0/39 | – |
| harp.webp | small (unused) | 898×1752 | 510,176 | 6.00 | Yes | 64.71 / 35.03 / 0.26 | 39,31 · 807×1721 | 31/52/0/39 | 0.0 / 0.0 / 0.0 |
| **horn.webp** | original | 1149×1039 | 364,028 | 4.55 | Yes | 68.75 / 30.55 / 0.70 | 24,27 · 1108×988 | 27/17/24/24 | – |
| **horn.webp** | small | 575×520 | 117,520 | 1.14 | Yes | 63.45 / 36.55 / 0.00 | 12,13 · 555×495 | 13/8/12/12 | 50.0 / 50.0 / 75.0 |
| marimba.webp | original | 1509×894 | 396,376 | 5.15 | Yes | 68.23 / 31.65 / 0.12 | 46,56 · 1411×813 | 56/52/25/46 | – |
| marimba.webp | small (unused) | 1509×894 | 386,366 | 5.15 | Yes | 68.23 / 31.65 / 0.12 | 46,56 · 1411×813 | 56/52/25/46 | 0.0 / 0.0 / 0.0 |
| oboe.webp | original | 212×1428 | 98,334 | 1.15 | Yes | 69.67 / 29.53 / 0.81 | 40,34 · 143×1355 | 34/29/39/40 | – |
| oboe.webp | small (unused) | 212×1428 | 88,954 | 1.15 | Yes | 69.67 / 29.53 / 0.81 | 40,34 · 143×1355 | 34/29/39/40 | 0.0 / 0.0 / 0.0 |
| percussions.webp | original | 1086×1448 | 575,740 | 6.00 | Yes | 61.65 / 36.78 / 1.58 | 0,244 · 1086×1204 | 244/0/0/0 | – |
| percussions.webp | small | 320×427 | 61,524 | 0.52 | Yes | 49.88 / 50.12 / 0.00 | 0,72 · 320×355 | 72/0/0/0 | 70.5 / 70.5 / 91.3 |
| strings.webp | original | 1086×1448 | 781,776 | 6.00 | Yes | 52.60 / 45.86 / 1.54 | 0,0 · 1086×1448 | 0/0/0/0 | – |
| strings.webp | small | 543×724 | 258,548 | 1.50 | Yes | 35.31 / 64.69 / 0.01 | 0,0 · 543×724 | 0/0/0/0 | 50.0 / 50.0 / 75.0 |
| timpani.webp | original | 1025×1360 | 537,632 | 5.32 | Yes | 58.91 / 39.26 / 1.83 | 35,63 · 964×1247 | 63/26/50/35 | – |
| timpani.webp | small (unused) | 1025×1360 | 525,136 | 5.32 | Yes | 58.91 / 39.26 / 1.83 | 35,63 · 964×1247 | 63/26/50/35 | 0.0 / 0.0 / 0.0 |
| **trombone.webp** | original | 1086×1448 | 134,186 | 6.00 | Yes | 91.93 / 7.88 / 0.18 | 48,124 · 1000×1208 | 124/38/116/48 | – |
| **trombone.webp** | small (unused) | 1086×1448 | 125,106 | 6.00 | Yes | 91.93 / 7.88 / 0.18 | 48,124 · 1000×1208 | 124/38/116/48 | 0.0 / 0.0 / 0.0 |
| trumpet.webp | original | 1774×587 | 265,074 | 3.97 | Yes | 74.65 / 24.56 / 0.80 | 0,0 · 1723×587 | 0/51/0/0 | – |
| trumpet.webp | small (unused) | 1774×587 | 256,934 | 3.97 | Yes | 74.65 / 24.56 / 0.80 | 0,0 · 1723×587 | 0/51/0/0 | 0.0 / 0.0 / 0.0 |
| tuba.webp | original | 937×1679 | 619,352 | 6.00 | Yes | 58.17 / 41.00 / 0.82 | 58,55 · 863×1570 | 55/16/54/58 | – |
| tuba.webp | small (unused) | 937×1679 | 605,744 | 6.00 | Yes | 58.17 / 41.00 / 0.82 | 58,55 · 863×1570 | 55/16/54/58 | 0.0 / 0.0 / 0.0 |
| viola.webp | original | 588×1397 | 304,802 | 3.13 | Yes | 59.69 / 39.91 / 0.40 | 0,0 · 588×1367 | 0/0/30/0 | – |
| viola.webp | small | 294×698 | 92,950 | 0.78 | Yes | 53.25 / 46.75 / 0.00 | 0,0 · 294×683 | 0/0/15/0 | 50.0 / 50.0 / 75.0 |
| violin.webp | original | 522×1403 | 289,448 | 2.79 | Yes | 58.99 / 40.55 / 0.46 | 17,32 · 489×1352 | 32/16/19/17 | – |
| violin.webp | small | 261×702 | 83,012 | 0.70 | Yes | 53.10 / 46.90 / 0.00 | 8,16 · 245×677 | 16/8/9/8 | 50.0 / 50.0 / 75.0 |
| woodwinds.webp | original | 1086×1448 | 508,760 | 6.00 | Yes | 66.11 / 33.42 / 0.46 | 0,0 · 1086×1448 | 0/0/0/0 | – |
| woodwinds.webp | small | 320×427 | 55,252 | 0.52 | Yes | 57.58 / 42.42 / 0.00 | 0,0 · 320×427 | 0/0/0/0 | 70.5 / 70.5 / 91.3 |
