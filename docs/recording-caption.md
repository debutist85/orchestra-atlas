# Musical work identification in the playback footer

The existing excerpt catalog identifies the active recording, its stems and its activity references. The chunk manifest and activity profiles continue to use the same excerpt ID. The catalog entry now carries structured composer, work, key, catalogue number, movement, and editorial display title fields. The application supplies the active excerpt's display title to the persistent footer. The Audio Engine uses the existing resource fields for scheduling.

The caption shares the transport controls' responsive width. It scrolls at 22 px per second with a 40 px gap and 22 px edge fades. A resize observer measures the viewport and title, then adds enough whole repetitions to cover the viewport at the end of one full translation. The title appears once to assistive technology and is styled uppercase in CSS. Reduced motion centers the static title and uses an ellipsis when needed. The CSS marquee pauses while the introduction hides the footer or the document is hidden.

The caption uses 10 px regular UI text, 0.12em tracking, 70% white, a 14 px line height, and a 3 px gap to the transport row. The existing footer observer measures the additional 17 px with the transport row and safe inset. The footer keeps the same mounted track through playback, seek, ensemble and navigation changes.

## Matched captures

| Viewport | Before | After |
|---|---|---|
| Desktop, 1080 × 640 | [Before](../reports/recordings/recording-caption-alignment/desktop-before.png) | [After](../reports/recordings/recording-caption-alignment/desktop-after.png) |
| Portrait, 390 × 844 | [Before](../reports/recordings/recording-caption-alignment/portrait-before.png) | [After](../reports/recordings/recording-caption-alignment/portrait-after.png) |

Chromium measured identical caption and transport widths of 464 px on desktop and tablet and 374 px in portrait. The transport control bounds matched the previous layout, and the marquee ran on all three viewports. The playback fixture checked the full title and a short synthetic title, including sufficient track coverage through the wrap point.

Chromium's production playback fixture checked the conductor reveal, full title accessibility markup, measured repetition distance, reduced motion, recording and ensemble controls, Inspector continuity, and footer reservation across viewport sizes. Native Safari exposed the title once in the accessibility tree and kept the same animation through Inspector entry, the Cello Bridge hotspot, and return. Before the continuous-marquee refinement, at 844 × 286 CSS px the Safari content area showed the static title in a roughly 74.8 px footer with a 48 px Play button. Browser playback used synthetic audio fixtures.

The production build, module boundaries, production isolation, listening runtime and production activity adapter checks passed.
