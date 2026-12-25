# Stage 6.5.3 · Inspector model position calibration

The Inspector previously fitted the authored opening pose to a symmetric frame and centered its exact perspective bounds using the camera’s view offset. Position calibration now adds an authored image-plane translation to that same projection. It uses the centered fit as its scale reference. The model, pivot, camera orientation, distance, and full-screen WebGL canvas remain in the existing coordinate system. Hotspots project through the same shifted camera. Anatomy close-ups retain their own framing and restore the authored overview projection on return.

## Calibration

Press **C** in the Inspector, then drag to rotate, **Shift-drag** to move, or choose **Move** for a modifier-free mouse or touch drag. **Rotate** restores orbit. The wheel still adjusts model scale, and caption dragging remains separate. **Center model** resets only the current instrument and orientation’s model offset. The full Composition Editor also exposes **Model X offset** and **Model Y offset** fields.

The existing Inspector composition stores the optional pair as `model.position: [x, y]`. X and Y are fractions of the symmetric model frame’s width and height. Positive values move right and down. Missing values read as centered without rewriting definitions or prior drafts. Release saves the authored pair to the existing workspace for that instrument and profile. Copy, export and reset use that same schema. Viewer resize recomputes the allowed translation without writing to storage.

The horizontal and vertical constraints are calculated independently from the difference between the initial projected footprint and the fitting frame. Translation stops at the frame edge at the original perspective and size. The stored preference can exceed that limit and stays available for viewports with more space. Neither caption nor miniature placement participates in this calculation.

## Implementation and diagnostics

- `composition/definitions.ts`, `overview-fit.ts` and `overview.ts` parse the optional position, resolve the translation, and reuse the centered perspective fit for unchanged pose, scale and viewport.
- `rendering/InstrumentModel.tsx` and `scene/model-position-drag.ts` capture editor-only drags before orbit controls. The renderer updates the projection and invalidates its existing on-demand render pass. A canceled gesture restores the starting projection.
- `InspectorCalibration.tsx`, `InspectorEditor.tsx` and `InspectorCompositionPreview.tsx` connect the tools and numeric fields to the existing persistence. `InspectorGuides.tsx` draws a displacement from the default center and marks the requested center when clamped. The editor reports preferred and resolved offsets, correction, available travel, model dimensions, and fit validity. Hotspot guide outlines stay off.
- `ProductionExperience.tsx` supplies the saved development opening composition before the optional calibration bundle loads. Production authored values are resolved when the model is configured before the first rendered frame.

No extra render loop, geometry fit or React update is scheduled for a translation pointer move. It reads canvas geometry once per gesture and requests redraws through the existing renderer. The position-only numeric commit also reuses the fitted dimensions and distance.

## Pitched Percussions, portrait 390 × 844

| Measurement | Before | After |
| --- | ---: | ---: |
| Projected model left / top | 39.20 / 310.71 px | 51.29 / 238.34 px |
| Projected width / height | 311.61 / 222.58 px | 311.61 / 222.58 px |
| Rotation | 0°, 0°, 0° | 0°, 0°, 0° |
| Relative scale | 0.85 | 0.85 |
| Caption left / top | 42.90 / 593.40 px | 42.90 / 593.40 px |

The temporary fixture saved `[0.031, -0.098]`, moving the model approximately 12 px right and 72 px up. The authored compositions and the user's existing drafts were untouched.

[Before](assets/stage-6.5.3/pitched-percussions-portrait-before.webp) · [After](assets/stage-6.5.3/pitched-percussions-portrait-after.webp) · [Positioned Trombone in the numeric editor](assets/stage-6.5.3/trombone-positioned.webp) · [Raw measurements](assets/stage-6.5.3/measurements.json)

## Validation

- Chromium verified live mouse and emulated touch movement, fixed projected dimensions and caption bounds, hotspot displacement, opening anatomy focus, return from focus, reload restoration and Center model. The same test checked that the landscape draft remained unchanged while editing portrait.
- The numeric editor browser check verified that changing Y preserves rotation, scale, projected dimensions, caption position and the existing fit revision. The editor tests also exercised saved drafts, reset, reload and orbit editing.
- Unit tests checked backward-compatible parsing, storage round trips, independent clamping, perspective invariance at different vertex depths, orbit persistence of the position, and the nine requested viewport sizes with representative geometry. The build, module boundary checks, composition suite, and lint with repository warnings passed.
- A 44-case Chromium regression covered centered playback frames and resizing on 12 representative instruments. Native desktop Safari at 1024 × 664 mounted the Pitched Percussions Inspector and exposed all three calibration controls, including switching to Move. Native drag and physical touch were not tested.
- Browser tests used local fixture drafts. Physical touch devices, actual performance-media playback, clipboard and download interaction, and frame-time profiling were not exercised. Export uses the existing authored-composition serializer and the new pair is covered by its data round trip.
