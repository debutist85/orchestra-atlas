# Orchestra Atlas — Stage A.1 local 3D optimization toolchain

## Executive summary

The local toolchain is installed and ready for controlled experiments. Native Blender 4.5.17 LTS ran in background mode and through the registered Blender MCP connection. glTF Transform, gltfpack, KTX-Software and the Khronos validator completed synthetic capability checks. A pinned Violin copy completed a Blender round trip without modifiers. It retained its triangles, spatial bounds and embedded image bytes, but the export added 115 stored vertices.

The application’s loader and runtime dependencies were untouched. Meshopt, Draco and Basis KTX2 assets still need their respective loader setup before production evaluation. No instrument optimization or Stage B benchmark was run. [Stage A inventory](3d-asset-inventory.md) · [Stage 1 measurement and cache conditions](3d-benchmark-infrastructure.md)

## Initial environment and installed tools

The host reported macOS 27.3 (26C62), arm64, Apple M1 Pro and 32 GiB RAM. Homebrew 7.0.21, Node 22.23.5, npm 10.9.9, Apple Python 3.9.6 and Homebrew CPython 3.13.18 were present. Node/npm and the newer existing Python were reused. Homebrew also listed CMake, but its recorded keg had no executable and this setup did not require a build. Blender, uv/uvx, gltfpack and KTX commands were absent on PATH, with no existing Blender app or addon found at the checked standard locations. The prior Codex MCP list contained the Safari entry. [Stage 0 tooling audit](3d-benchmark-audit.md) · [Existing model pipeline](docs/instrument-model-exports.md)

| Tool | Installed version | Executable inside the project |
|---|---|---|
| Blender | 4.5.17 LTS, ARM64 | `reports/3d-optimization/tools/Blender.app/Contents/MacOS/Blender` |
| glTF Transform | 4.5.1, ARM64 Node host | `scripts/3d-toolchain/node_modules/.bin/gltf-transform` |
| gltfpack | 1.3, ARM64 | `reports/3d-optimization/tools/gltfpack-1.3/gltfpack` |
| KTX-Software | 4.4.2, ARM64 | `reports/3d-optimization/tools/ktx-4.4.2/local/bin/{ktx,toktx}` |
| uv and uvx | 0.14.0, ARM64 | `reports/3d-optimization/tools/uv-0.14.0/{uv,uvx}` |
| MCP for Blender | 2.7.1, ARM64 CPython host | `reports/3d-optimization/tools/blender-mcp/bin/mcp-for-blender` |
| Khronos glTF Validator | 2.0.0-dev.3.10, JavaScript | `scripts/3d-toolchain/validate-glb.mjs`, invoked with Node |

The absolute Blender executable is `/Users/matyasgerocs/Projects/orchestra-atlas/reports/3d-optimization/tools/Blender.app/Contents/MacOS/Blender`. The [toolchain inventory](scripts/3d-toolchain/toolchain.json) records version pins, sources, dependencies and verified capabilities. The verifier prints resolved paths and checks versions and native tools with `file`.

### Installation record

- Downloaded `blender-4.5.17-macos-arm64.dmg` and Blender’s official `.sha256` file from the 4.5 release archive. Verified the checksum with `shasum -a 256 -c`, mounted read-only with `hdiutil attach -nobrowse -readonly -mountpoint`, copied the app using `ditto`, verified its code signature using `codesign --verify --deep --strict` and detached the image. No global Blender install or preference migration was required. [Blender 4.5 LTS](https://www.blender.org/releases/4-5/) · [Official downloads](https://download.blender.org/release/Blender4.5/)
- Retrieved the upstream assets `gltfpack-macos.zip`, `KTX-Software-4.4.2-Darwin-arm64.pkg` and `uv-aarch64-apple-darwin.tar.gz`. Checked SHA-256 values against their GitHub release metadata. Used `unzip -n` for gltfpack and `tar -xzf … --strip-components 1` for uv. Used `pkgutil --expand-full` for KTX and copied its CLI files and the packaged libktx symlinks/libraries into one local `bin/../lib` tree for the existing runtime search path. The installer package was not run and required no administrator permission. Basis encoding came with KTX-Software. [Meshoptimizer release](https://github.com/zeux/meshoptimizer/releases/tag/v1.3) · [KTX release](https://github.com/KhronosGroup/KTX-Software/releases/tag/v4.4.2) · [uv releases](https://github.com/astral-sh/uv/releases/tag/0.14.0)
- Installed the locked npm tools with `npm --prefix scripts/3d-toolchain install --ignore-scripts`. Reinstall with `npm --prefix scripts/3d-toolchain ci --ignore-scripts`. The separate [package lock](scripts/3d-toolchain/package-lock.json) does not affect production dependency resolution. npm reported a deprecated transitive `glob` package in this tool-only dependency tree. No package scripts ran during installation. [glTF Transform CLI](https://gltf-transform.dev/cli) · [Khronos validator](https://github.com/KhronosGroup/glTF-Validator)
- Downloaded the official `mcp_for_blender-2.7.1-py3-none-any.whl` from PyPI, verified SHA-256 `b2e3746c5de95d8bc240799bc0952d3522188648b345617836c3457f97ef06fe`, and used the newly available `uv venv --python /opt/homebrew/opt/python@3.13/bin/python3.13` and `uv pip install --python <local-venv>/bin/python <verified-wheel>`. The packaged addon matched the source file from reviewed upstream commit `b4b723bbe1f26c3c24ac14802c31eabddc50b0d9`. The [resolved Python packages](scripts/3d-toolchain/mcp-requirements.txt) can be installed from the version list in a fresh venv. Neither an unpinned `uvx` command nor the upstream remote shell installer was needed. [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) · [Pinned addon source](https://github.com/ahujasid/mcp-for-blender/blob/b4b723bbe1f26c3c24ac14802c31eabddc50b0d9/addon.py)

## Workspace and reproducibility

The local workspace is under Git-ignored `reports/3d-optimization/`, outside `public/` and the Vite asset graph. The `baseline/` Violin copy is SHA-256 checked against Stage A and mode 0444. `masters/` is reserved for owner-provided sources and remains empty. `working/` holds the dedicated Blender profile and disposable fixture inputs. `derivatives/` contains separate synthetic and round-trip directories. Preview images are colocated with the corresponding round-trip run. `previews/`, `validation/`, `benchmarks/` and `manifests/` are separate destinations for future work. Local tools and original installers live in `tools/` and `downloads/`. Nothing in this workspace has an automatic upload or asset-catalogue path. The Python and npm tooling files can be version-controlled separately from generated binaries.

Each future experiment should create a fresh derivative directory and record its input path/SHA-256, tool and version, exact command or script revision, parameters, output path/SHA-256, input/output bytes, validator summary and spatial measurements. Keep the validation reports and preview references alongside that manifest. Use an explicit new output path and keep baseline and master directories out of output arguments. No optimization pipeline was added.

## Blender MCP and background workflow

The upstream integration is a community MCP server for Blender. The verified wheel’s stdio server connects to its matching addon over IPv4 loopback. `codex mcp add blender-atlas` added a single entry pointing at the local venv executable with `--host 127.0.0.1 --port 19876`. The existing Safari entry was preserved. The addon was loaded into a dedicated factory-startup GUI profile via the [session launcher](scripts/3d-toolchain/start-blender-mcp.sh). `lsof` confirmed an IPv4 listener on **127.0.0.1:19876**. No manual GUI interaction was required. A fresh Codex session may be needed for the new tool list to appear in the client.

The addon’s TCP listener has no authentication or encryption. Local processes can reach it while it runs, and Blender Python operators can read and write files. The entry sets `BLENDER_MCP_SAFE_MODE=1` and `BLENDER_MCP_DISABLE_TELEMETRY=1`. The launcher verifies the bundled addon checksum, disables addon startup update checks, leaves remote connections and optional providers off, and uses `--disable-autoexec` for scene-file scripts. Safe mode validates code sent through the MCP server and does not sandbox Blender or protect the raw loopback socket. Use a fresh dedicated profile for each repeat and quit that Blender window when the connection is no longer needed. [Codex MCP configuration](https://developers.openai.com/codex/mcp/)

The [MCP smoke client](scripts/3d-toolchain/blender-mcp-smoke.py) read the actual Codex registration, initialized that stdio MCP transport and invoked real tools. It queried the initial and imported scenes, created a dedicated scene, imported the pinned local GLB, inspected meshes, texture nodes, image color spaces, transforms and world bounds, exported a GLB, and obtained a two-angle material preview. A second invocation reimported its own export and captured matching views. [Scene inspection](reports/3d-optimization/derivatives/mcp-violin/scene-after.json) · [Interactive JSON](reports/3d-optimization/derivatives/mcp-violin/interactive.json) · [Baseline preview](reports/3d-optimization/derivatives/mcp-violin-visual/baseline-preview.png) · [Round-trip preview](reports/3d-optimization/derivatives/mcp-violin-visual/roundtrip-preview.png)

The standalone [background script](scripts/3d-toolchain/blender-inspect.py) ran before the GUI or listener was started. It identified ARM64 Blender, 107,634 imported vertices, 132,278 triangles, two meshes, one material and three images. Interactive and background mesh counts, world transforms and bounds matched. Blender’s Z-up measured extents were **0.283014 × 0.084946 × 0.611137**. A Decimate modifier was created and removed without application. The glTF import/export, UV unwrap and texture bake operators were available. No UVs were changed and no texture was baked. The default sandboxed Blender launch crashed during its hardware initialization. The same signed binary successfully ran with local execution approval. [Background JSON](reports/3d-optimization/validation/blender-background.json)

### Violin round trip

| Measure | Pinned runtime GLB | First clean-session Blender export |
|---|---:|---:|
| Bytes | 6,896,928 | 6,900,328 |
| Stored POSITION vertices | 107,634 | 107,749 |
| Stored indices | 396,834 | 396,834 |
| Triangles | 132,278 | 132,278 |
| Nodes / meshes / primitives | 2 / 2 / 2 | 2 / 2 / 2 |
| Materials / textures / images | 1 / 3 / 3 | 1 / 3 / 3 |
| GLB extents X × Y × Z | 0.283014 × 0.611137 × 0.084946 | Same |
| Validator errors / warnings | 0 / 2 | 0 / 2 |

The first export retained the Violin and Bow root names, hierarchy, transform values, scale, GLB origin-relative bounds, all three image hashes and dimensions, material texture-slot bindings and `KHR_materials_specular`. The input and output checksums differ. The exact reason for the extra stored vertices was not isolated. Both validator warnings concern generated tangent space on the normal-mapped primitives and were already present in the input.

The second same-session export was 6,900,344 bytes. Existing scene objects caused Blender to suffix reused names, so this run has its own output checksum. Its matching preview pairs showed the same visible silhouette and material response in the tested views. Of 406,800 sampled pixels, 68 changed by at most one channel value. This is a local Blender preview comparison, with no claim about every renderer, pose or light setup. No differences were repaired. [Round-trip comparison and hashes](reports/3d-optimization/validation/violin-comparison.json)

## Command-line capability checks

| Capability | Verified result |
|---|---|
| Reference inspection and validation | glTF Transform inspected the pinned Violin and the Khronos validator wrote JSON with zero errors and its existing two tangent-space warnings. |
| Meshopt and Draco | glTF Transform encoded the disposable two-triangle GLB and emitted `EXT_meshopt_compression` and `KHR_draco_mesh_compression` respectively. The validator had zero errors and disclosed unsupported extension internals. |
| Quantize, resize, WebP, dedup, prune and weld | Each command completed on the synthetic fixture. Quantize emitted `KHR_mesh_quantization`. Resize used 32 × 32 and WebP emitted `EXT_texture_webp`. The no-op cases only verify the CLI calls on this fixture. |
| Native gltfpack compression and simplification | The native binary encoded an `EXT_meshopt_compression` GLB. On a disposable 16 × 16 grid, `-si 0.5` reduced 512 triangles and 289 vertices to 255 triangles and 148 vertices. The same flag kept both triangles on the two-triangle square. |
| ETC1S and UASTC | Both glTF Transform commands encoded the color and metallic–roughness textures. The four extracted KTX2 payloads passed `ktx validate --gltf-basisu`. KTX metadata showed seven mip levels, sRGB for color and linear for data in both encodings. |
| UASTC normal-map payload | Standalone `toktx` with linear transfer and unspecified primaries generated a seven-level RGB normal texture that passed the KTX glTF profile check. The initial `--normal_mode` attempt produced an RRRG descriptor and BT.709/linear primaries rejected by that profile. The rejected synthetic file and diagnostics were retained separately. |
| Validator negative control | A disposable GLB with out-of-range material and POSITION accessor references produced two `UNRESOLVED_REFERENCE` errors and a nonzero script exit. |

The Khronos GLB validator wrote zero errors for the compressed outputs but explicitly reported unsupported extension internals. For the ETC1S and UASTC GLBs it also emitted four warnings each. The independent Khronos KTX profile check validated the five conformant payloads, with no conclusion about browser transcoding. The offline checks exercise encoders and inspect format metadata. They are untimed and provide no instrument performance data. [GLB and KTX validation logs](reports/3d-optimization/validation) · [KTX profile checker](https://github.khronos.org/KTX-Software/ktxtools/ktx_validate.html)

glTF Transform is the targeted rewrite tool for a specific operation such as welding, pruning or resizing. gltfpack overlaps on Meshopt and quantization and provides an integrated native processing pass that reorders geometry for GPU cache/fetch locality, simplifies and can repack the scene. The native run verified import, export, compression and simplification. Cache efficiency was not measured. Its broader rewriting can affect primitive boundaries and node identity, so later asset-specific use needs explicit anatomy, material and transform checks. A separate Basis or Draco executable was unnecessary for these checks. [Meshoptimizer and gltfpack](https://github.com/zeux/meshoptimizer/tree/v1.3/gltf)

### Reproducing the checks

Run from the repository root. Start the dedicated Blender GUI once, then run the test client from another terminal. If macOS prompts on launch, approve the unchanged, signed Blender app through the normal macOS prompt. The launcher loads the matching bundled addon. There is no separate GUI addon installation step. To start over, quit the dedicated Blender window and relaunch with the same command.

```sh
node scripts/3d-toolchain/verify.mjs
sh scripts/3d-toolchain/start-blender-mcp.sh
```

```sh
base="$PWD/reports/3d-optimization"
run=$(mktemp -d "$base/validation/check.XXXXXX")
"$base/tools/Blender.app/Contents/MacOS/Blender" --background --factory-startup \
  --disable-autoexec --python-exit-code 1 \
  --python scripts/3d-toolchain/blender-inspect.py -- \
  "$base/baseline/violin.glb" "$run/blender-background.json"

codex mcp get blender-atlas
"$base/tools/blender-mcp/bin/python" scripts/3d-toolchain/blender-mcp-smoke.py \
  "$base/derivatives/mcp-$(basename "$run")"
round="$base/derivatives/mcp-$(basename "$run")"
node scripts/3d-toolchain/validate-glb.mjs "$round/violin-roundtrip.glb" "$run/roundtrip-validator.json"
npm run audit:models -- --input "$base/baseline" --output-dir "$run/baseline" --verify-all-three
npm run audit:models -- --input "$round" --output-dir "$run/roundtrip" --verify-all-three
```

The Codex entry was created with the following supported command. Rerun only if the named entry is absent.

```sh
codex mcp add blender-atlas \
  --env BLENDER_MCP_DISABLE_TELEMETRY=1 --env BLENDER_MCP_SAFE_MODE=1 -- \
  "$PWD/reports/3d-optimization/tools/blender-mcp/bin/mcp-for-blender" \
  --host 127.0.0.1 --port 19876
```

For the CLI checks, use new local working, output and validation paths. The original smoke outputs are preserved under `derivatives/synthetic/`.

```sh
base="$PWD/reports/3d-optimization"
out=$(mktemp -d "$base/derivatives/synthetic.XXXXXX")
export PATH="$base/tools/ktx-4.4.2/local/bin:$PATH"
gt="$PWD/scripts/3d-toolchain/node_modules/.bin/gltf-transform"
node scripts/3d-toolchain/synthetic-fixture.mjs "$out/fixture.glb"
node scripts/3d-toolchain/synthetic-fixture.mjs "$out/grid.glb" 16
"$gt" inspect "$base/baseline/violin.glb" > "$out/violin-inspect.txt"
for action in meshopt draco quantize webp weld dedup prune; do
  "$gt" "$action" "$out/fixture.glb" "$out/$action.glb"
done
"$gt" resize "$out/fixture.glb" "$out/resize.glb" --width 32 --height 32
"$gt" etc1s "$out/fixture.glb" "$out/etc1s.glb" --jobs 1
"$gt" uastc "$out/fixture.glb" "$out/uastc.glb" --jobs 1
"$base/tools/gltfpack-1.3/gltfpack" -i "$out/grid.glb" -o "$out/gltfpack-grid.glb" -c -si 0.5 -v
for asset in "$out"/*.glb; do
  node scripts/3d-toolchain/validate-glb.mjs "$asset" "${asset%.glb}.validator.json"
done
toktx --encode uastc --assign_primaries none --assign_oetf linear --genmipmap \
  "$out/normal-rgb.ktx2" "$base/working/synthetic-normal.png"
ktx validate --gltf-basisu "$out/normal-rgb.ktx2"
ktx info --format json "$out/normal-rgb.ktx2"
```

The KTX checks on the two encoded GLBs were run on the image bufferViews extracted byte-for-byte using the existing `parseContainer` helper. `ktx info` recorded the color model, transfer function and level count. The normal PNG came from the disposable fixture, never from Violin.

## Three.js runtime compatibility

Installed Three.js is **0.186.0**. The production library directly constructs `new GLTFLoader().parse(...)` after fetching and consuming the GLB body. It does not configure any external decoder. Raw sizes below are for files in the installed Three.js distribution, before Vite/AOT bundling or transfer compression. They describe potential changes, not a measured payload increase. [Current loader](src/lib/model-inspector/model-resource.ts#L56) · [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)

| Capability | Current support and future wiring | Cold-first-use considerations |
|---|---|---|
| `EXT_meshopt_compression` | Loader recognizes it. A required compressed asset needs `setMeshoptDecoder(MeshoptDecoder)`. The installed decoder module has embedded WASM, about 29 KB raw. An optional extension with a valid uncompressed fallback may load without decoding. | Module load/evaluation, WASM readiness and buffer decoding. Workers depend on the chosen decoder configuration. Verify native Safari/device behavior and compressed-vs-fallback classification in an isolated benchmark. |
| `KHR_draco_mesh_compression` | Required compression needs a reused `DRACOLoader`, a decoder asset path and `setDRACOLoader`. Installed payload is about 192 KB WASM plus 58 KB JS wrapper, or the approximately 512 KB JS decoder for the fallback path. This excludes the loader module. | Decoder fetch, worker creation, WASM compilation/instantiation and geometry decoding affect the first compressed model. Safari must independently verify WASM and worker/CSP behavior. [Three.js DRACOLoader](https://threejs.org/docs/pages/DRACOLoader.html) |
| `KHR_mesh_quantization` | Supported by the current loader with no companion decoder. Validate compatible accessor types, normalized vertex attributes, transforms, bounds and raw-space anatomy coordinates on candidates. | No separate startup fetch. Vertex precision, alignment, transform handling and renderer interoperability still need actual visual checks. |
| `KHR_texture_basisu` and KTX2 transcoding | Required textures need a configured `KTX2Loader`, `setTranscoderPath`, `detectSupport(renderer)` and `setKTX2Loader`. Installed Basis transcoder is about 527 KB WASM plus 58 KB JS wrapper, excluding the loader module. | Worker setup, transcoder fetch/instantiation and format-dependent transcoding enter the first-use path. Depending on device support and Basis mode, selected targets can include ASTC, ETC or BC families, or uncompressed fallback. Measure format, resulting footprint, time and normal-map quality on native Safari and Chromium. [Three.js KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html) · [WebGL ASTC extension](https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_compressed_texture_astc) |
| `KHR_materials_specular` and `KHR_materials_clearcoat` | Built-in material extensions. Stage A already parsed the instrument models using these features. No external decoder or transcoder is required for their existing PNG/JPEG maps. | Material features can change shader variants and texture work. Preserve texture color-space semantics and compare rendered behavior in both browsers. |

A future integration should benchmark module/decoder cold start separately from a warm decoder, using the existing request-scoped observer and distinguishing worker scheduling, aggregate parse, texture preparation and first successful frame. Browser cache state for decoder/transcoder files is separate from GLB HTTP cache. Native Safari WebGL support is determined by the actual renderer’s format capability checks and should not be inferred from WebKit automation or user-agent alone. No browser decoder or WebGL KTX2 transcode smoke was run in this checkpoint.

## Validation and readiness

The non-installing verifier passed for all nine tool entries. Inventory tests, Python syntax checks and `git diff --check` passed. Lint completed with existing project warnings. No production application code, root dependency lock, assets, model URLs, compositions, hotspots, caches or deployment were changed during A.1. The dedicated loopback Blender session was left running for the configured connection. It can be closed without unregistering the tool, then restarted with the launcher.

The workspace is ready for local, controlled Blender and glTF processing experiments. The verified round trip is a diagnostic artifact. Production codec selection, application wiring, browser/device measurements and acceptance of any derivative remain for later checkpoints.
