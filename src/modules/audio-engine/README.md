# Audio Engine

[The public entry](index.ts) exposes the headless engine factory, the default session, activity sampling and the resolved listening selection type. Create an independent session with `createListeningEngine()`, or use the default session that the Atlas shell shares with playback controls and contextual media. The development lab is at `/?audio-engine`.

- [Playback](playback) defines transport and loading state.
- [Resources](resources) owns the excerpt catalog, chunk scheduling and asset lookup.
- [Mixing](mixing) resolves focus stems and handoffs from application commands.
- [Activity](activity) loads and samples gain and visual profiles. The engine provides audible time and the map applies visual lookahead.

The [engine](listening-engine.ts) owns the graph, transport origin, latency compensation and lifecycle. The [listening specification](../../../specs/listening.md) documents the behavior and asset contract.
