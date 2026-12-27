# Export All calibration

In the development experience, press **C** to activate calibration, then **Command+Option+Shift+E** on macOS or **Ctrl+Alt+Shift+E** on Windows and Linux. The shortcut works from the orchestra, a family, an instrument group, the Inspector overview, and an anatomy hotspot. **E** copies the current composition and **Shift+E** exports its layer.

The extra modifier avoids Firefox’s Network Monitor shortcut on Windows and Linux. Chrome and Safari’s published shortcut lists were also checked. [Firefox shortcuts](https://support.mozilla.org/en-US/kb/keyboard-shortcuts-perform-firefox-tasks-quickly), [Chrome shortcuts](https://support.google.com/chrome/answer/157179?hl=en), [Safari shortcuts](https://support.apple.com/guide/safari/keyboard-shortcuts-and-gestures-cpsh003/mac)

## Archive contents

```text
orchestra-atlas-compositions-YYYY-MM-DD-HHmmss.zip
├── manifest.json
└── src/modules/
    ├── instrument-inspector/composition/
    │   ├── hotspot-compositions.json
    │   └── inspector-compositions.json
    └── orchestra-map/
        ├── art-direction/definitions.json
        └── composition/compositions.json
```

| Configuration | Merge rule |
|---|---|
| Orchestra Map | The existing camera export overlays draft camera and caption fields on the committed orientation, including the same camera-coordinate limits. The live session supplies pending edits before its save timer runs. |
| Inspector overview | The existing export overlays the whole authored draft orientation. Untouched instruments and orientations come from the committed file. |
| Anatomy hotspot | The existing merge overlays authored properties for the same instrument, hotspot, and orientation. It retains canonical vectors and leaves inherited cameras implicit. The snapshot includes pending saved gestures and current authored placement or target patches. Reset orientations fall back to their committed entries. Legacy compatible camera drafts are recovered by the existing migration. |
| Illustration authoring | The saved draft is the authoring workspace’s complete definitions snapshot, with absence representing removal or inheritance. With no saved snapshot, the export uses committed definitions. Edits in a separate workspace tab enter the archive after using **Save Settings** there. |

The archive includes previously saved, unvisited entries. It excludes media, anatomical attachments, and workspace preferences. Export All reads the browser drafts without writing them or changing active calibration. An unreadable or unsupported draft makes the export fail with the affected layer’s name.

The three spatial files are production configuration replacements. The illustration definitions replace the separate authoring configuration. Production artwork reads placement and treatment from Map compositions. Apply approved illustration settings there before using `node scripts/prepare-tinted-illustrations.mjs --source path/to/neutral/assets` to regenerate affected baked tints. The manifest flags illustration changes for review. It also retains brightness and contrast from older drafts under `legacyIllustrationTreatment`, since the current editor no longer applies those controls. [Illustration generation workflow](navigation-pre-tinted-artwork.md)

## Manifest example

```json
{
  "formatVersion": 1,
  "timestamp": "2026-12-27T15:00:00.000Z",
  "configurations": [
    {
      "layer": "map",
      "path": "src/modules/orchestra-map/composition/compositions.json",
      "authoredEntries": 46,
      "draftEntries": 2,
      "draftSchemaVersion": 1
    }
  ],
  "warnings": []
}
```

The example shows one record. The full manifest lists all four files. Spatial counts are orientation entries. Illustration counts are definitions keyed by target, including the default definition when present. Inspector and illustration draft counts measure differences from committed configuration.

## Verification

Run `node tests/art-direction-export.mjs` to generate and extract an archive with temporary drafts and load the extracted files through the three production composition resolvers and the illustration resolver. Set `ATLAS_EXPORT_ARCHIVE` to retain the ZIP. Run `node tests/composition-browser.mjs --art-direction-export` against the loopback Vite server on port 4174 to verify the shortcut and downloads. Run `npm run test:isolation` to verify that the export code is absent from production chunks.
