# Local asset setup

After `npm install`, copy `.env.example` to `.env.local` and set
`VITE_MEDIA_URL` to the project's public R2 media base URL, currently
`https://pub-b1bf77b1de4041058ea711624e25791a.r2.dev/assets`. Downloads use public HTTP access; R2 API tokens and S3 credentials
are unnecessary.

Choose the categories you need:

```sh
npm run assets:download -- --images
npm run assets:download -- --audio
npm run assets:download -- --3d
npm run assets:download -- --images --audio --3d
npm run assets:download -- --all
```

`--videos` downloads the configured atmosphere videos and posters, plus any
configured technique video files. `--all` includes all four categories.
YouTube performances remain external embeds.

Preview the selection or refresh existing files:

```sh
npm run assets:download -- --all --dry-run
npm run assets:download -- --images --force
```

The script reads the application's current catalogue and configuration, then
writes each asset to its local runtime path under `public/`. Remote neutral
illustrations, including the responsive variants, map from
`images/generated/neutral/` into the existing local `images/instruments/`
directory. For example,
`3d/harp/harp.glb` becomes `public/3d/harp/harp.glb`. No ignored report or local
asset inventory is required on a new machine.

- Images: the instrument, family and orchestra illustrations used by identity layouts.
- Audio: playable technique recordings, excerpt activity JSON, the remote chunk
  manifest, and every playback chunk it lists. Source WAVs, whole-file encoding
  derivatives, review files and compressed activity sidecars are excluded.
- 3D: the selected runtime models, with the shared violin/viola file downloaded
  once. Checked-in optimized license records provide SHA-256 checksums. Model
  staging copies and earlier models are excluded.
- Videos: the configured atmosphere variants and posters, and technique videos
  if configured. Source footage and unused instrument videos are excluded.

Hotspot descriptions, license JSON, fonts and other committed assets already
arrive with the checkout and are not replaced by this script. Downloads do not
approve rights or modify licensing metadata.

Existing nonempty files are skipped. Models with known hashes are checked and
replaced if stale. Use `--force` to refresh images or audio already on disk.
Downloads use four workers, stream to temporary files and rename only after
success; a failed request or checksum mismatch leaves the previous file intact.
Failed files are reported and the command exits unsuccessfully. Rerun to resume:
completed files are skipped, but interrupted individual files start again.
`--dry-run` writes nothing; audio planning fetches its small remote manifest.

This prepares local files without changing delivery settings. `VITE_LOCAL_MODELS=true`
selects local GLBs in development and preview. Images and audio continue to use
`VITE_MEDIA_URL` when configured (through Vite's media proxy in development).
To use downloaded assets throughout the app, clear `VITE_MEDIA_URL`, keep
`VITE_LOCAL_MODELS=true`, and restart/rebuild. Set the media URL again when
running the downloader.

Validate the downloader with `npm run test:assets-download`. These tests use
fixtures and mocked HTTP responses rather than downloading the media library.
