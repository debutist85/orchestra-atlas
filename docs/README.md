# Documentation

Agents should read these in order: `vision.md` → `AGENTS.md` → the relevant feature specification → this folder → the current code.

## Local reports

The repository’s gitignored `reports/` directory holds local 3D optimization reports, benchmark evidence and other visual and recording studies. See the [local report index](../reports/README.md) in a workspace that contains these artifacts.

## Product and process

| Document | Role |
|---|---|
| [vision.md](vision.md) | Product purpose, audience, and experience principles |
| [architecture.md](architecture.md) | Technical foundations and accepted stack decisions |
| [Modular architecture audit](modular-architecture-audit.md) | Stage 0 findings, state ownership and proposed contracts |
| [Incremental refactoring roadmap](modular-refactoring-roadmap.md) | Implementation stages, dependencies and regression gates |
| [Stage 1 implementation](modular-architecture-stage-1.md) | Current domain, shell and module entry points |
| [Stage 2 implementation](modular-architecture-stage-2.md) | Standalone production map, ensemble controller, and measured panel layout |
| [Stage 3 implementation](modular-architecture-stage-3.md) | Headless audio sessions, shell listening policy, and audible activity contract |
| [Stage 4 implementation](modular-architecture-stage-4.md) | Production transport, map activity, framing, and playback validation |
| [Stage 4.5 repository organization](modular-architecture-stage-4.5.md) | Source ownership, migration map, and verification |
| [Stage 5 implementation](modular-architecture-stage-5.md) | Standalone Inspector, projected geometry and shell media policy |
| [Stage 5.5 consolidation](modular-architecture-stage-5.5.md) | R2 inventory, copy results and cutover prerequisites |
| [Stage 6 implementation](modular-architecture-stage-6.md) | Persistent caption, information overlay, adaptive Explore placement and browser verification |
| [Stage 6.5 implementation](modular-architecture-stage-6.5.md) | Centered Inspector framing, independent compositions, editor and verification |
| [Stage 6.5.1 implementation](modular-architecture-stage-6.5.1.md) | Caption-only adaptive map framing, diagnostics and resize validation |
| [Stage 6.5.2 implementation](modular-architecture-stage-6.5.2.md) | Symmetrical Inspector model fitting and viewport-center validation |
| [Stage 6.5.3 implementation](modular-architecture-stage-6.5.3.md) | Inspector model position tools, projection offsets, and persistence |
| [Stage 6.5.4A implementation](modular-architecture-stage-6.5.4a.md) | Simplified hotspot focus, legacy camera calibration, and visual verification |
| [Stage 6.5.4B implementation](modular-architecture-stage-6.5.4b.md) | Adaptive close-up compositions, reversible camera poses, and runtime calibration contract |
| [Stage 6.5.4C implementation](modular-architecture-stage-6.5.4c.md) | Unified live calibration across Map, Inspector, and anatomy close-ups |
| [Stage 6.5.4D implementation](modular-architecture-stage-6.5.4d.md) | Hotspot description, interactive overview restoration, and shared Back spacing |
| [Stage 6.5.5 implementation](modular-architecture-stage-6.5.5.md) | Development isolation, production bundle measurements, and regression validation |
| [Conductor playback introduction](conductor-playback-introduction.md) | Conductor projection, first-play scheduling, and playback footer reveal |
| [Musical work identification](recording-caption.md) | Excerpt metadata, responsive footer marquee, and browser validation |
| [Symmetrical landscape navigation framing](landscape-navigation-framing.md) | Mirrored playback reservation and centered cinematic frame |
| [styling.md](styling.md) | Styling ownership, design tokens, and migration rules |
| [agent-workflow.md](agent-workflow.md) | How humans and agents collaborate |
| [instrument-model-exports.md](instrument-model-exports.md) | Blender instrument pack export workflow and validation limits |
| [asset-downloads.md](asset-downloads.md) | Download runtime images, audio, models and videos on a fresh checkout |
| [illustration-loading.md](illustration-loading.md) | Map illustration inventory, loading diagnostics, and local WebP experiments |
| [navigation-performance-audit.md](navigation-performance-audit.md) | Production navigation traces, targeted optimizations, and development monitor |
| [navigation-illustration-investigation.md](navigation-illustration-investigation.md) | Decoded asset inventory, composition geometry and Safari experiments |
| [navigation-illustration-rendering-experiments.md](navigation-illustration-rendering-experiments.md) | Development rendering modes, timing comparison and Safari test procedure |
| [navigation-pre-tinted-artwork.md](navigation-pre-tinted-artwork.md) | Offline tint preparation, staged production build and Safari validation |
| [Asset optimization results](../reports/assets/model-optimization.md) | Staged model texture optimization, measurements, backups and remaining mobile risks |
| [Shared string model](../reports/assets/shared-scanned-strings.md) | Optimized photographed violin temporarily used for Violin and Viola |
| [Directional Ensemble gestures](ensemble-gestures.md) | Input ownership, thresholds, manual testing and validation |
| [Compact Personal Ensemble](compact-personal-ensemble.md) | Landscape sizing, canonical membership, migration and verification |
| [Stage 6.6D · Ensemble spatial transformations](ensemble-spatial-transformations.md) | Layout and reveal, family seat motion, live illumination, and browser validation |
| [Stage 6.6D.4 · Ensemble scroll overflow](ensemble-scroll-overflow.md) | Edge fades, viewport layering, and browser comparisons |
| [Stage 10A · Personal ensemble listening](personal-ensemble-listening.md) | Listening priority, source coverage, transition behavior, and validation |
| [Stage 10B.1 · Musical bloom](musical-bloom.md) | Rendering audit, hover separation, screenshots, and verification |
| [Stage 10B.1 · Illumination refinement](musical-illumination.md) | Legacy hover comparison, measured input dynamics, and calibration |
| [Stage 10B.2 · Audible mix-aware illumination](audible-mix-illumination.md) | Scheduled source coverage, gain synchronization, and browser validation |
| [Stage 10B.3 · Personal Ensemble illumination](ensemble-musical-illumination.md) | Shared Map activity, SVG calibration, browser comparisons, and performance |
| [Export All calibration](art-direction-export.md) | Development shortcut, archive contents, draft handling and verification |

## Performance checkpoints

- [3D production adoption and benchmark baseline](../reports/3d/startup/3d-production-adoption.md)

## Visual experiments

- [Activity analysis review](activity-review.md): raw audio measurements, onset audition, annotations and offline master reports.

- [Liquid light orb](liquid-orb.md): isolated development shader study, controls, and review status.

- [Identity typography](identity-typography.md): stage heading placement, motion, and styling.
- [Styling audit and incremental plan](styling-audit.md): current styling ownership, cascade risks, and proposed design-system migration.

## Feature specifications

Living approved behavior lives in `/specs`. Implementation notes that support those specs stay here.

| Specification | Supporting notes |
|---|---|
| [specs/orchestra-map.md](../specs/orchestra-map.md) | [navigation-motion.md](navigation-motion.md), [map-annotations.md](map-annotations.md), [orchestra-map/COMPOSITION-REFINEMENT.md](orchestra-map/COMPOSITION-REFINEMENT.md), [orchestra-map/ghost-twins.md](orchestra-map/ghost-twins.md) |
| [specs/spatial-layout.md](../specs/spatial-layout.md) | [Spatial layout usage](../src/lib/spatial-layout/README.md) |
| [specs/model-inspector.md](../specs/model-inspector.md) | [Module usage guide](../src/lib/model-inspector/README.md), [architecture.md](architecture.md) |
| [specs/listening.md](../specs/listening.md) | [listening-selection.md](listening-selection.md), [audio-assets.md](audio-assets.md) |

`orchestra-map/SPEC.md` is the historical Prototype 01A design record. Do not treat it as the current production contract.
