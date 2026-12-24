# Instrument Inspector

[The Atlas entry](index.ts) exposes the instrument explorer. [Content](content) holds instrument availability, model and license references, anatomy, and authored hotspots. [Rendering](rendering) and [scene](scene) adapt the renderer and controls to Atlas. [Typography](typography), [media](media) and [diagnostics](diagnostics) contain the instrument-specific presentation and tools.

The generic [model inspector library](../../lib/model-inspector/README.md) is a separate dependency. Its [standalone example](../../../examples/model-inspector/index.html) exercises the library without the Atlas shell.

Atlas mode and contextual layout stores are temporary dependencies of this adapter. The application still owns the Explore screen and the map still owns the current handoff. Stage 5 addresses Inspector isolation.
