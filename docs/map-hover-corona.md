# Stage 10B.1 · Hover corona

The current hover uses a 3 CSS px outline at 94% opacity with the existing 85 ms fade. The white glow and its calibration controls were removed after the checkpoint below.

## Appearance and rendering

The former white activity corona drew a radius-relative rim and a radial glow in the visible and HDR bloom-source passes. Its proportional width grew with the projected disc. The prior hover treatment instead drew a 1 CSS px outline at 48% opacity in the visible pass, with no surrounding glow.

The refined hover reuses radial falloff around the node perimeter. The white rim is centered on that perimeter and uses a screen-space width with a bounded increase for larger discs. The glow rolls off outside the rim and composites mostly additively over the existing color. The HDR extraction pass continues to receive the instrument-colored source and musical emission only. Hover changes neither the musical brightness inputs nor their buffer revision.

| Hover setting | Final |
| --- | ---: |
| Nominal outline width | 2.5 CSS px |
| Adaptive outline width | 2.25–3.10 CSS px |
| Outline opacity | .94 |
| White glow intensity | .28 |
| White glow extent beyond the rim | Up to 5 CSS px |
| Fade duration | 85 ms |

The same per-instance hover attribute drives both components, with a smooth opacity curve over the existing fade. The vertex shader gives hovered billboards a little more room for the halo on small lights. Disc coordinates and their transforms stay the same. The change uses the same geometry, GPU buffers, passes, and render targets, and keeps the larger shaded area limited to the hovered instances during the fade. Idle scheduling and bloom cache inputs are unchanged.

The dev Orb study at `/dev/liquid-orb` exposes the rim width, rim opacity, white glow intensity, glow extent, and duration. Its hover toggle works with the manual maximum musical intensity preset.

## Matched captures

Chromium captured identical camera positions with zero or maximum synthetic musical activity. The Orchestra view tests a full Strings hover target. Strings and Cello show the corona around a darker saturated instrument, and Timpani shows it on a large pale core. The localized white edge stays distinguishable from the colored musical halo.

| View | Activity | Previous outline | Refined corona |
| --- | --- | --- | --- |
| Orchestra | Rest | [Before](../reports/map-illumination/stage-10b.1-hover/before/orchestra-rest.png) | [After](../reports/map-illumination/stage-10b.1-hover/after/orchestra-rest.png) |
| Orchestra | Maximum | [Before](../reports/map-illumination/stage-10b.1-hover/before/orchestra-maximum.png) | [After](../reports/map-illumination/stage-10b.1-hover/after/orchestra-maximum.png) |
| Strings | Rest | [Before](../reports/map-illumination/stage-10b.1-hover/before/strings-rest.png) | [After](../reports/map-illumination/stage-10b.1-hover/after/strings-rest.png) |
| Strings | Maximum | [Before](../reports/map-illumination/stage-10b.1-hover/before/strings-maximum.png) | [After](../reports/map-illumination/stage-10b.1-hover/after/strings-maximum.png) |
| Cello | Rest | [Before](../reports/map-illumination/stage-10b.1-hover/before/cello-rest.png) | [After](../reports/map-illumination/stage-10b.1-hover/after/cello-rest.png) |
| Cello | Maximum | [Before](../reports/map-illumination/stage-10b.1-hover/before/cello-maximum.png) | [After](../reports/map-illumination/stage-10b.1-hover/after/cello-maximum.png) |
| Timpani | Rest | [Before](../reports/map-illumination/stage-10b.1-hover/before/timpani-rest.png) | [After](../reports/map-illumination/stage-10b.1-hover/after/timpani-rest.png) |
| Timpani | Maximum | [Before](../reports/map-illumination/stage-10b.1-hover/before/timpani-maximum.png) | [After](../reports/map-illumination/stage-10b.1-hover/after/timpani-maximum.png) |

These screenshots are local artifacts under the ignored `reports/` directory. At the same Cello center pixel, both treatments measured RGB `255, 51, 150` at rest and `255, 195, 223` at maximum musical activity. The resting rim sample moved from `230, 170, 188` to `226, 225, 225`.

## Verification

The build, focused Map tests, module boundaries, production isolation, and Chromium GPU tests passed. The GPU fixture verified the brighter rim and its falloff, identical center and outer musical halo pixels with and without hover, and the same bloom buffer revision. Draw counts remained 16 for the overview case and 19 for the selected foreground case. Chromium also exercised camera transitions, rapid pointer movement, hover during activity and pause, pointer exit, emulated touch, and the dev Orb controls. The material tests verified that only the latest target stays lit after rapid switches.

The visual review used synthetic activity and software-rendered Chromium. Physical touch devices, hardware frame times, and recorded playback were outside this check.
