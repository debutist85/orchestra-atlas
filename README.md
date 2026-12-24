# Orchestra Atlas

Orchestra Atlas is an interactive map of the symphonic orchestra with synchronized recordings and a 3D instrument explorer.

## Run locally

```sh
npm ci
npm run dev
```

See the [asset setup guide](docs/asset-downloads.md) for recording chunks, profiles, models, and illustrations. Run `npm run build` for the production build and `node tests/module-boundaries.mjs` to check imports and module boundaries.

## Where to work

| Area | Source |
| --- | --- |
| Orchestra Map | [Map module](src/modules/orchestra-map/README.md) for selection, Three.js rendering, composition, artwork, ensemble and map diagnostics |
| Audio Engine | [Audio module](src/modules/audio-engine/README.md) for transport, mixing, scheduling, asset resources and activity sampling |
| Instrument Inspector | [Atlas Inspector module](src/modules/instrument-inspector/README.md) for instrument content, rendering adapters, anatomy and contextual media |
| Application | [Composition root](src/app/App.tsx) and [production shell](src/app/ProductionExperience.tsx) for routing, listening policy, shared layout and module integration |
| Shared code | [Components](src/components), [domain](src/domain), [technical utilities and styles](src/shared), and [generic libraries](src/lib) |
| Project support | [Tests](tests), [asset scripts](scripts), [runtime assets](public), [examples](examples), and [documentation](docs/README.md) |

## Development routes

- `/?standalone-map` mounts the map on its own. Use the existing calibration and diagnostics shortcuts in the [map specification](specs/orchestra-map.md).
- `/?audio-engine` runs the headless engine lab.
- `/?composition-editor` and `/?composition-preview` open the legacy authoring and preview tools.
- `/dev/activity-review`, `/dev/liquid-orb`, and `/?style-preview` open research and style views.
- `/examples/model-inspector/` runs the generic model inspector example.

The [Stage 4.5 report](docs/modular-architecture-stage-4.5.md) maps the previous layout to the current source tree.
