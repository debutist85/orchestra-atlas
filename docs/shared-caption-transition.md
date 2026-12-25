# Shared caption transition checkpoint

## What changed

The navigation and Inspector already shared one portaled caption. Conditional pin removal reflowed the action row on mode changes, the right-aligned row changed its indentation, and replacing the breadcrumb text skipped the intermediate visual state. The original spatial transition also used a separate animation-frame loop. The first GSAP version slowed the entry with a 780 ms ease-in-out and could restart when caption measurements changed.

The stable caption DOM now includes the title, arrow, pin, book and a shared Explore/Performance button. Left-aligned instrument actions keep their measured slots throughout the handoff. The pin fades in place, the book and shared button translate by one slot, and the breadcrumb text and action icons crossfade within their existing containers. A missing performance keeps the destination action inert and visually absent. Pin fades change presentation only. The ensemble controller still owns the stored membership.

## Coordination and motion

| Phase | Coordinator signal | Caption response |
| --- | --- | --- |
| Navigation | Map mode | Family breadcrumb and map actions |
| Preparation | Explore request while caption readiness is false | Keep the map position and action slots. Fade the pin over 320 ms with the ensemble panel |
| Handoff | Existing coordinator marks the caption ready after the first model frame | Travel to the Inspector position over 420 ms with a power ease-out. Slide the action slots over 380 ms. Crossfade breadcrumb and icons over 240 and 300 ms, starting 60 ms into the handoff |
| Return | Map mode resumes | Travel back to the resolved map position, reverse slot and label changes, and fade the pin back with the returning ensemble |

Spatial travel uses the current rendered map position and the existing Inspector caption-placement calculation. It writes one transform property on the caption host per GSAP update. The caption and its children inherit the same translation. Measurements that only change the bounds’ size update the interaction exclusion without restarting travel. A real destination change during travel uses the time remaining in the current move. Layout listeners and tweens are cleaned up on interruption. Reduced-motion mode resolves to the corresponding endpoint.

The route coordinator still owns readiness, model failures, and forward and reverse transitions. The map and Inspector retain their own composition definitions, and the existing interaction gates block unavailable actions during real handoffs. No model-loading stages or miniature choreography were added.

## Preview and captures

On the development server, open an inspectable instrument with `?caption-transition`, such as `/brass/horn?caption-transition`. **Prepare** holds readiness, **Handoff** starts the transition without loading a model, and **Navigation** returns to the map caption. The controls drive the actual caption component and placement hook. They leave the surrounding scene in map mode.

[Navigation](assets/shared-caption-transition/horn-map.webp) · [Preparation](assets/shared-caption-transition/horn-preparation.webp) · [Forward travel](assets/shared-caption-transition/horn-handoff.webp) · [Inspector endpoint](assets/shared-caption-transition/horn-inspector.webp) · [Reverse travel](assets/shared-caption-transition/horn-return.webp)

## Validation and scope

- Chromium checked the real portrait and landscape handoff with delayed model readiness, Escape cancellation and re-entry, stable caption DOM identity and action geometry, and the reverse transition. An isolated failed-model fixture verified recovery under reduced motion.
- The model-independent Chromium preview covered Horn, Violin, Clarinet, Contrabass and Trombone at 1440 × 900, 1024 × 768, 844 × 390, 390 × 844 and 375 × 667. It included orientation change during handoff, interrupted travel, return to the source, action availability, and a long-caption smoke check.
- Native desktop Safari verified Horn preparation, handoff, and return at a 1024 × 664 content viewport. The same caption DOM returned to its original position with zero measured error.
- The build, lint with repository warnings, module boundaries, composition matrix, and caption-placement test passed. The focused performance review found no new frame loop, per-frame measurements, or React state updates from the tweens. Device frame-time profiling, physical touch, and active-playback visual coverage were outside these checks.
- Authored compositions and personal calibration data were untouched. Manual scrubbing and live editing of timing values are deferred. Stage 8 can drive the existing phase inputs from its coordinator and expose the centralized timing controls and source/destination guides in its calibration UI.

## Implementation files

- `src/components/instrument-caption` owns persistent controls, slot styles, and GSAP action timing.
- `src/app/layout/useCaptionPlacement.ts` owns transform travel, destination refresh, and interruption cleanup.
- `src/app/ProductionExperience.tsx` links readiness to the caption phase and provides the development preview.
- `src/modules/orchestra-map/explore-transition.ts` shares the pin fade timing with the existing ensemble slide.
- `tests/composition-browser.mjs` covers the real handoff, preview matrix and failed-model recovery.
