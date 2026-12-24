# Chromium navigation timing controls

Two warmed round trips per group and condition at 1512×807 CSS pixels and DPR 2. Conditions were applied independently. Each row pools callback intervals from the two transitions for that group and direction. Cadence columns are medians of the two per-transition rates with counts divided by wall time. Artwork transform writes are per layer, so overlapping artwork can produce more writes than scene submissions. Over-budget counts use a 60 Hz budget with a 1 ms timestamp tolerance. Browser rAF and WebGL batch cadence measure callbacks and CPU submissions. Safari compositor timings remain unmeasured.

Baseline had all features enabled. Crossfade, camera and masks each disabled only the named illustration setting. Hidden used **No rendered box** and continued scene updates and illustration preparation. The pinned probe conditions retained the recipient composition and used fully decoded local variants with recipient upgrades bypassed. The tables exclude navigation between families to set up a round trip.

## Independent switches

| Condition | Group | Direction | Transitions | p50 / p95 / p99 / max (ms) | > budget / > 2× budget | Browser / pose / scene / WebGL / transform writes per s | Median duration (ms) |
|---|---|---|---:|---:|---:|---:|---:|
| baseline | Horn | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.8 / 57.1 / 60.8 / 60.8 / 114.1 | 806 |
| baseline | Horn | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.8 / 60.6 / 60.6 / 113.7 | 809 |
| baseline | Contrabass | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.9 / 60.9 / 114.4 | 804 |
| baseline | Contrabass | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.9 / 60.9 / 114.3 | 805 |
| baseline | Trombone | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.3 / 60.3 / 113.9 | 812 |
| baseline | Trombone | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.8 | 809 |
| baseline | Trumpet | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.5 | 810 |
| baseline | Trumpet | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.7 | 809 |
| baseline | Cello | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.4 / 56.7 / 60.4 / 60.4 / 113.4 | 812 |
| baseline | Cello | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.7 / 60.3 / 60.3 / 113.3 | 812 |
| baseline | Violin | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 113.2 | 812 |
| baseline | Violin | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.7 | 809 |
| crossfade | Horn | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.4 / 55.5 / 59.2 / 59.2 / 56.7 | 811 |
| crossfade | Horn | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.4 / 56.7 / 60.4 / 60.4 / 58.0 | 811 |
| crossfade | Contrabass | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.8 / 60.6 / 60.6 / 58.1 | 809 |
| crossfade | Contrabass | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.0 / 60.7 / 60.7 / 58.3 | 807 |
| crossfade | Trombone | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.1 / 60.9 / 60.9 / 58.4 | 805 |
| crossfade | Trombone | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.4 / 56.7 / 60.4 / 60.4 / 57.9 | 812 |
| crossfade | Trumpet | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 61.1 / 57.4 / 61.1 / 61.1 / 58.6 | 802 |
| crossfade | Trumpet | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 58.0 | 810 |
| crossfade | Cello | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.1 / 60.7 / 60.7 / 58.3 | 815 |
| crossfade | Cello | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.2 / 56.5 / 60.2 / 60.2 / 57.7 | 814 |
| camera | Horn | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.8 / 57.1 / 60.8 / 60.8 / 1.2 | 806 |
| camera | Horn | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 1.2 | 812 |
| camera | Contrabass | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.4 / 56.7 / 60.4 / 60.4 / 1.2 | 811 |
| camera | Contrabass | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 1.2 | 813 |
| camera | Trombone | in | 2 | 16.7 / 16.8 / 33.3 / 33.3 | 1 / 0 | 60.2 / 57.1 / 60.2 / 60.2 / 1.2 | 806 |
| camera | Trombone | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.8 / 57.1 / 60.8 / 60.8 / 1.2 | 806 |
| camera | Trumpet | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.9 / 60.9 / 1.2 | 804 |
| camera | Trumpet | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 1.2 | 813 |
| camera | Cello | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.0 / 60.7 / 60.7 / 1.2 | 807 |
| camera | Cello | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.2 / 56.5 / 60.2 / 60.2 / 1.2 | 815 |
| masks | Horn | in | 2 | 16.7 / 16.8 / 216.7 / 216.7 | 1 / 1 | 52.8 / 49.2 / 52.8 / 52.8 / 98.3 | 813 |
| masks | Horn | out | 2 | 16.7 / 16.7 / 33.3 / 33.3 | 1 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 113.2 | 804 |
| masks | Contrabass | in | 2 | 16.7 / 16.7 / 33.2 / 33.2 | 1 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.6 | 810 |
| masks | Contrabass | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.0 / 60.0 / 113.9 | 817 |
| masks | Trombone | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.9 / 60.9 / 114.3 | 805 |
| masks | Trombone | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 113.3 | 812 |
| masks | Trumpet | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.9 / 60.9 / 114.3 | 805 |
| masks | Trumpet | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.4 / 56.7 / 60.4 / 60.4 / 113.4 | 811 |
| masks | Cello | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.6 | 810 |
| masks | Cello | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 61.1 / 57.4 / 61.1 / 61.1 / 114.8 | 801 |
| hidden | Horn | in | 2 | 16.7 / 16.7 / 33.3 / 33.3 | 1 / 0 | 59.7 / 56.0 / 59.7 / 59.7 / 112.0 | 813 |
| hidden | Horn | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.3 / 60.0 / 60.0 / 112.7 | 816 |
| hidden | Contrabass | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 59.7 / 56.0 / 59.7 / 59.7 / 112.1 | 812 |
| hidden | Contrabass | out | 2 | 16.7 / 16.8 / 33.3 / 33.3 | 1 / 0 | 60.2 / 57.1 / 60.2 / 60.2 / 114.3 | 805 |
| hidden | Trombone | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.8 | 808 |
| hidden | Trombone | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.0 / 60.7 / 60.7 / 113.9 | 807 |
| hidden | Trumpet | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.2 / 56.5 / 60.2 / 60.2 / 113.1 | 814 |
| hidden | Trumpet | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.9 / 60.9 / 114.4 | 804 |
| hidden | Cello | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.6 | 810 |
| hidden | Cello | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.7 | 809 |

| Condition | Group | Direction | Transitions | p50 / p95 / p99 / max (ms) | > budget / > 2× budget | Browser / pose / scene / WebGL / transform writes per s | Median duration (ms) |
|---|---|---|---:|---:|---:|---:|---:|
| trumpet.webp (1774×587) | Horn | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 113.3 | 812 |
| trumpet.webp (1774×587) | Horn | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 61.1 / 57.4 / 61.1 / 61.1 / 114.7 | 802 |
| horn.webp (1149×1039) | Trumpet | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.1 / 60.9 / 60.9 / 114.3 | 805 |
| horn.webp (1149×1039) | Trumpet | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.6 | 810 |
| horn.webp (1149×1039) | Horn | in | 2 | 16.7 / 16.8 / 33.4 / 33.4 | 1 / 0 | 59.9 / 56.2 / 59.9 / 59.9 / 112.3 | 810 |
| horn.webp (1149×1039) | Horn | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.8 / 57.1 / 60.8 / 60.8 / 114.2 | 806 |
| horn-75.webp (861×779) | Horn | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.8 | 809 |
| horn-75.webp (861×779) | Horn | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 61.0 / 57.3 / 61.0 / 61.0 / 114.5 | 803 |
| horn-50.webp (575×520) | Horn | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 59.9 / 59.9 / 113.6 | 818 |
| horn-50.webp (575×520) | Horn | out | 2 | 16.7 / 16.7 / 33.3 / 33.3 | 1 / 0 | 60.0 / 56.3 / 60.0 / 60.0 / 112.6 | 808 |
| horn-25.webp (287×260) | Horn | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.0 / 60.7 / 60.7 / 114.1 | 807 |
| horn-25.webp (287×260) | Horn | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 113.3 | 812 |
| cello.webp (523×1516) | Contrabass | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.0 / 60.7 / 60.7 / 114.0 | 807 |
| cello.webp (523×1516) | Contrabass | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.5 | 810 |
| contrabass.webp (847×1857) | Cello | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.9 / 60.9 / 114.3 | 805 |
| contrabass.webp (847×1857) | Cello | out | 2 | 16.7 / 16.7 / 33.3 / 33.3 | 1 / 0 | 59.9 / 56.8 / 59.9 / 59.9 / 113.6 | 810 |
| contrabass.webp (847×1857) | Contrabass | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.9 / 60.9 / 114.4 | 804 |
| contrabass.webp (847×1857) | Contrabass | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 61.2 / 57.4 / 61.2 / 61.2 / 114.9 | 801 |
| contrabass-75.webp (635×1392) | Contrabass | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.4 / 56.7 / 60.4 / 60.4 / 113.4 | 811 |
| contrabass-75.webp (635×1392) | Contrabass | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.9 | 808 |
| contrabass-50.webp (424×929) | Contrabass | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.7 | 809 |
| contrabass-50.webp (424×929) | Contrabass | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.0 / 60.7 / 60.7 / 114.0 | 807 |
| contrabass-25.webp (212×464) | Contrabass | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.8 / 57.1 / 60.8 / 60.8 / 114.2 | 806 |
| contrabass-25.webp (212×464) | Contrabass | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.5 / 56.8 / 60.5 / 60.5 / 113.5 | 810 |
| trumpet.webp (1774×587) | Trombone | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.3 / 60.0 / 60.0 / 112.7 | 817 |
| trumpet.webp (1774×587) | Trombone | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.0 / 60.7 / 60.7 / 114.0 | 807 |
| trombone.webp (1086×1448) | Trumpet | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.8 | 808 |
| trombone.webp (1086×1448) | Trumpet | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.0 / 56.4 / 60.0 / 60.0 / 112.7 | 816 |
| trombone.webp (1086×1448) | Trombone | in | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.0 / 60.7 / 60.7 / 114.0 | 807 |
| trombone.webp (1086×1448) | Trombone | out | 2 | 16.7 / 16.8 / 16.8 / 16.8 | 0 / 0 | 60.8 / 57.0 / 60.8 / 60.8 / 114.1 | 806 |
| trombone-75.webp (814×1086) | Trombone | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.7 / 57.0 / 60.7 / 60.7 / 114.0 | 807 |
| trombone-75.webp (814×1086) | Trombone | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.2 / 56.5 / 60.2 / 60.2 / 113.0 | 814 |
| trombone-50.webp (543×724) | Trombone | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.3 / 56.6 / 60.3 / 60.3 / 113.3 | 812 |
| trombone-50.webp (543×724) | Trombone | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.9 / 57.2 / 60.9 / 60.9 / 114.4 | 804 |
| trombone-25.webp (272×362) | Trombone | in | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.4 / 56.7 / 60.4 / 60.4 / 113.4 | 811 |
| trombone-25.webp (272×362) | Trombone | out | 2 | 16.7 / 16.7 / 16.8 / 16.8 | 0 / 0 | 60.6 / 56.9 / 60.6 / 60.6 / 113.8 | 809 |
