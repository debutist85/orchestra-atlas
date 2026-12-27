# Stage 6.6B.1–B.2 · Compact Personal Ensemble

## Landscape panel

The shared composition settings went from 12% of the cinematic width with 88–192 px limits to 9% with 66–144 px limits. Short landscape frames use a height-dependent minimum, with a 54 px floor. The frame supplies the panel width and mirrors the same amount on the opposite side. The existing observer still measures natural portrait panel height. Landscape width remains independent of panel contents.

The miniatures retain their seat geometry and the labels retain their font sizes. Landscape inline padding leaves space for the miniature, label, and touch target in short frames. Labels are centered, stay on one line, and show an ellipsis when needed. The button exposes the complete name. The existing scroll container and Inspector handoff are reused.

The before-and-after Chromium screenshots use the same root view and panel entries, with framing guides enabled. Values are CSS pixels.

| Viewport | Panel and each side reservation, before → after | Central available width, before → after | Horizontal center |
|---|---:|---:|---:|
| 1920 × 1080 | 192.00 → 144.00 | 1536.00 → 1632.00 | 960 |
| 1440 × 900 | 172.80 → 129.60 | 1094.40 → 1180.80 | 720 |
| 1024 × 768 | 122.88 → 92.16 | 778.24 → 839.68 | 512 |
| 844 × 390 | 81.56 → 61.17 | 516.60 → 557.38 | 422 |
| 640 × 480 | 76.80 → 57.60 | 486.40 → 524.80 | 320 |

The portrait screenshots cover 768 × 1024, 390 × 844, 390 × 740, and 360 × 640. The panel box and safe-frame geometry match the baseline at each size.

## Canonical membership

The [ensemble controller](../src/modules/orchestra-map/ensemble/ensemble.ts) previously stored separate pinned family and instrument records. It now stores one ordered list of unique instrument group IDs. The family relationships come from the domain catalog. Family membership and visible entries are projected together after each change. Standalone Map and the development preview use the same controller.

- `setPinned(group, true)` adds the selected instrument or all instruments in a family. `setPinned(group, false)` removes that selection. A family operation persists and publishes once. An unchanged operation keeps the existing snapshots.
- `toggle(group)` removes a selected instrument or full family, and adds an unselected instrument or fills a partial family. The shared caption uses the derived membership to label the existing action. The panel miniature continues to navigate to its group.
- Completing a family places the consolidated entry at its earliest member’s position. It keeps its instruments together in hierarchy order, so removing one expands the remaining groups in that slot. Unrelated entries keep their relative order.
- `getSnapshot()` returns the derived panel entries. `getSelectedInstrumentIds()` returns a frozen instrument ID snapshot for future listening features. The development stem helper maps those IDs via the excerpt catalog. The Audio Engine and active listening mix have no ensemble subscription.

The existing `orchestra-atlas.personal-ensemble` key now stores `{"version":2,"selectedInstrumentIds":["flute","oboe"]}`. The legacy entry array migrates under the same key after validation, family expansion, alias resolution, and deduplication. The previous mute flag has no effect on membership. Reloading a v2 ensemble avoids a migration write. Malformed storage opens as an empty ensemble and stays untouched until a user changes membership.

## Validation

- The focused controller test runs in `npm test` and covers canonical selection, ordered expansion, multiple families, percussion, aliases, invalid IDs, immutable snapshots, atomic notifications and persistence round trips.
- The composition suite verifies centered framing, portrait protection, and miniature geometry. The build, module-boundary checks, production isolation, and listening runtime tests passed. Lint reported existing warnings.
- Chromium verified the Woodwinds, Strings, Brass and Percussions flows, a legacy overlap reload, stable width with a scrolling list, history, Inspector return, and continuous playback through the conductor introduction. It also passed the standalone Map and live calibration/Export All regressions. Native Safari verified the Woodwinds expand/complete flow, a 92.16 px landscape panel at 1024 × 664, and the full-width portrait panel after resizing.
- The full suite stops at the missing local `public/audio/beethoven-7th-2nd/activity/beethoven-7th-2nd_legacy.json` fixture.
- To reproduce screenshot and measurement capture, run the development server at port 4174 and use `ATLAS_ENSEMBLE_CAPTURE=/tmp/ensemble node tests/composition-browser.mjs --compact-ensemble`. The browser fixtures use synthetic media. Physical mobile devices and recorded-performance playback were outside this test run.
