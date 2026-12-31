# Stage 6 · Shared instrument caption and information

The production shell mounts a single instrument caption in the map's measured host and keeps that instance through Explore and return. The standalone map uses the shared caption markup through its existing local binder, and the standalone Inspector keeps its self-contained typography and media controls. The asset configuration and published keys follow [Stage 5.5](modular-architecture-stage-5.5.md).

## A · Shared caption and ownership

[InstrumentCaption](../src/components/instrument-caption/InstrumentCaption.tsx) renders the existing title, breadcrumb and action row, with the original CSS, title-fit function and responsive circle and touch-target dimensions. The map publishes the caption view and its DOM slot through its mount contract. The shell renders a portal into that slot. The map still measures the same element for protected framing, steers authored composition motion and owns its selection and ensemble controller. The orchestra overview retains its dedicated wordmark. Departing map captions remain inert visual layers during navigation.

In production Explore, the Inspector's typography remains measurable for the existing model framing but is invisible and inert. The shared caption supplies the visible identity and controls. The same heading remains mounted on entry and return. No authored composition JSON changed.

## B · Actions and transition

On the map, the shared caption preserves the Pin, Read about and Explore slots. The map supplies the existing pin subscription and toggle. Read about is available where the instrument has information or attribution. Explore keeps the map's existing availability rule and shell route request.

In Explore, the Pin button is absent. Read about retains its identity in the action row. The former Explore slot presents Watch performance where media is configured. The action invokes the public Inspector handle and the current Inspector performance panel. That panel emits the existing media intents. Caption actions are inert during the existing handoff and hidden while a contextual media panel covers the stage. An individual action keeps its semantic key across the mode change where applicable, preparing the action row for Stage 8 choreography. The static miniature and existing camera handoff remain in service.

## C · Placement and interaction bounds

The map supplies the authored projection and the caption's attachment fractions in map-local CSS pixels. For Explore resizing, the map publishes its existing recomputed layout while the miniature remains static. The shell measures the caption, clamps to safe bounds and the measured playback footer, and reserves the actual Back control and settled miniature. The Inspector reports its stage origin in viewport CSS pixels. The shell adds that origin to each stage-local target rectangle, then subtracts the map slot's viewport origin before comparing bounds.

The solver first keeps the authored position if it clears the exclusions. Otherwise it tests the combinations of the clamped anchor and the edges of the expanded exclusions. It prefers structural clearance, then the least covered hotspot area, then the shortest squared distance. If the caption itself exceeds the safe area, it stays pinned to its safe origin and preserves its typography and controls. The policy has no per-instrument exploration presets. Append `?caption-layout` in development for preferred and resolved boxes and the protected regions.

Placement is updated on host, caption or footer resize, miniature layout changes, or a requested initial settled Inspector sample. The Inspector notifies through its existing camera settle and bounded occlusion pass. Ordinary orbit, focus and zoom draw work do not invalidate placement. The resolved caption rectangle is passed back as a generic Inspector-stage exclusion. During existing marker projection, a 44 px interaction box overlapping the exclusion makes the marker hidden and inert. It becomes visible and interactive again when clear and unoccluded. The computation adds no continuous DOM measurements to marker drawing.

## D · Information and contextual media

The nonmodal [InformationOverlay](../src/components/information-overlay/InformationOverlay.tsx) is independent shell presentation state. It opens from Read about and uses existing descriptions, selected hotspot notes, and model credits. It opens on the left in landscape and as a scrolling bottom sheet above the transport in portrait. It overlays the existing canvas. It keeps playback and the current scene active.

Opening focuses Close. Escape and explicit dismissal restore focus to the book button. Changing the instrument or switching mode dismisses the information and leaves focus with the existing navigation or Explore transition. Credits keep the existing labeled model dialog and provenance. Key handling gives a nested credits dialog its own Escape behavior before handling the instrument information pane.

The current Violin's authored Fingerboard, Bridge and Bow hotspot IDs now resolve to the three corresponding existing technique groups. The alias lookup is scoped to the Violin and keeps the original part ID for focus, camera presets, notes and editor persistence. The actual published technique recording paused and resumed orchestral playback through the existing shell media coordinator during Chromium verification.

## E · Verification

### Navigation visuals

Chromium captured matching committed Stage 5.5 and working Stage 6 screenshots at 1024 × 768, 844 × 390 and 390 × 844. The audited selections were the overview, Strings, Brass, Contrabass, Trombone, Horn, Violin and multiline Pitched percussions. All 24 measured heading rectangles and font sizes matched exactly. An example desktop pair shows the newly enabled book control within the unchanged Violin caption. [Before](../reports/assets/inspector-art/stage-6/before/1024--strings-violin.png) and [after](../reports/assets/inspector-art/stage-6/after/1024--strings-violin.png)

Native Safari loaded the published Trumpet GLB with the shared caption, both exploration actions and the actual Bell, Mouthpiece and Valves markers. At its 390 × 740 available portrait viewport, the information sheet ended at the transport's top edge of 687.2 px. The model remained mounted after the viewport change. [Safari portrait capture](../reports/assets/inspector-art/stage-6/safari-trumpet-portrait.png)

### Runtime and performance

- Chromium with the consolidated public base passed navigation information and Escape focus restoration, ensemble pinning and return, heading instance identity, actual Violin readiness, authored hotspot selection, contextual information, fixed caption during mouse orbit and anatomy focus, technique playback pause and resume, portrait caption bounds and sheet placement, emulated touch activation, performance panel opening, and the existing Explorer return focus. A portrait calibration drag moved the portal caption as a single unit and persisted the authored override in the existing local storage. Opening information kept both the playback session and WebGL canvas. The external performance iframe was blocked for the playback test; the check exercised panel and media-intent behavior without playing the third-party performance.
- The existing Chromium navigation performance regression passed its asset events, transform parity, rapid settle, isolation and recording checks. The production transition regression passed miniature travel, portrait resize, focus, history, deep link and reduced-motion checks. The standalone map regression passed isolated mounting and ensemble persistence. The standalone Inspector fixture passed final loading, replacement, idle, geometry, media and disposal checks. Earlier retries showed an extra idle draw or remount timeout, neither of which reproduced on the final unchanged run.
- Build, lint, module boundaries, map, spatial and listening-runtime tests passed. The focused caption solver and Inspector tests passed. Measurements cover browser behavior and layout coordinates. Physical touch devices, long-running renderer resource profiles and GPU performance were outside the available checks.

### Baseline issues

The composition suite still reports the virtual-frame and footer alignment assertion. The broad listening suite reaches an absent local legacy activity fixture. The Timpani preset expectation remains a Stage 5 baseline mismatch. The portrait framing regression also reports the 375 × 667 balanced-frame assertion on the committed baseline. These cases are separate from the matched navigation caption geometry.

## Stage 7 and Stage 8 seams

The map's caption host and contextual-map layout callback preserve existing frames and let the shell continue consuming the miniature rectangle after a future rendering change. The stable action slots, shell presentation state and Inspector readiness and geometry contract are available to a later coordinated transition. The existing miniature remains static. No live miniature, final choreography, deployment change or asset migration was performed in this stage.
