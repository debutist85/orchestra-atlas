# Read-only model inventory

Run `npm run audit:models` to inspect every model under
`public/3d/instrument-pack-staging`, including alternate files absent from the
original export manifest. The directory scan is combined with that manifest,
the existing application catalogue and public model records; there is no second
hardcoded instrument list. Known missing manifest assets are reported too.

Reports are generated outside the source directory:

- [Comparison table and recommendations](../reports/3d/inventory/instrument-models.md)
- [Sortable CSV](../reports/3d/inventory/instrument-models.csv)
- [Detailed JSON](../reports/3d/inventory/instrument-models.json)

For an independent sample cross-check:

```sh
npm run audit:models -- --verify-three
npm run test:audit-models
```

`--verify-three` parses up to three distinct leaders (transfer, default-scene
triangles, image footprint) with the installed Three.js GLTFLoader and compares
scene triangle counts. Its Node image shim reads Sharp headers only; no browser,
GPU draw or full pixel-decoding measurement is implied. Only self-contained,
uncompressed GLBs are eligible for that check. Use `--verify-all-three` to
cross-check every eligible GLB and record scene-space bounds and material
texture object counts. This check uses header-only image loading and runs
without a renderer. Twelve original exports also
have independent Blender triangle/byte counts in the manifest.

Optional paths:

```sh
npm run audit:models -- --input public/3d/instrument-pack-staging --output-dir reports/3d/inventory --verify-three
```

The tool supports GLB/glTF 2.0 metadata, embedded/data-URI/local external
resources, and common image headers via the existing Sharp dependency. KTX2/DDS
headers are inspected conservatively without transcoding. Other model formats
are reported as unsupported. It does not download remote dependencies: those
remain explicitly unknown/partial. This avoids network requests and requires
no remote cache for the current self-contained collection.

File sizes and image dimensions are measured. Vertex counts sum unique POSITION
accessors; unique geometry and scene-instance triangle counts are separate.
RGBA memory, mip/upload configurations and primitive draw counts are estimates,
with assumptions in every report. Native/GPU memory, material pass multiplication,
visual quality and device performance require a later runtime audit.

Alternate file names are variants, not evidence of authored LODs. A shared folder
can identify an instrument without establishing a variant's provenance or rights.
The reports do not approve or alter licensing records. URL credentials/query
strings and data-URI bodies are excluded. Source models/images are never written,
and output paths resolving inside the asset directory are rejected.

Reports omit timestamps for reproducibility. Repeating a run with the same files,
metadata, options and tool version should produce identical results. A nonzero
exit code signals failed/unsupported assets; partial results and remaining valid
models are still written. Regenerate after adding/changing assets.

No new dependency was added. glTF Transform was considered; its full I/O and
extension stack is unnecessary for metadata-only counting. Installed Node,
Sharp, Vite (to resolve the actual catalogue) and optional Three.js inspection
cover this baseline. Full glTF conformance and decoder-backed compressed-geometry
validation are explicitly outside this tool's current scope.

With runtime objects in a separate staging directory, retain their `3d/…`
paths beneath that directory. The inventory can then associate the files with
the runtime catalogue and verify published hashes against public license
records. See the [runtime asset inventory](../reports/3d/inventory/3d-asset-inventory.md) for the
retrieval evidence and measured payloads. BIN totals partition overlapping
physical view ranges once. The declared geometry-view sum is separately useful
for inspecting references and does not represent allocated or transferred
bytes.
