# Orchestra map module

Import the public Vite entry from a React host. The entry loads its Tailwind stylesheet and shared design tokens. Run the existing Vite and Tailwind configuration and serve the map's public fonts and artwork.

```tsx
import { OrchestraMap } from './features/orchestra-map'

export function MapPanel() {
  return <OrchestraMap height="640px" />
}
```

With no navigation props, each map instance has independent navigation. Pass `initialNavigation` to open a particular family or instrument, or pass `navigation` and `onNavigate` for controlled navigation. The app uses that boundary to handle browser history and deep links. Older instrument URLs ending in `/explore` open the corresponding instrument on the map.

The module owns the Three.js scene and its lifecycle, constellation rendering, map labels, keyboard navigation, and camera transitions. The map experience is silent and ends at the instrument view.

## Composed Atlas host

`src/features/atlas-composition/AtlasExperience.tsx` mounts the map, the Personal Ensemble, and playback. The canvas fills the entire viewport, including behind the transparent playback controls. Framing excludes the playback height and safe-area insets, plus the ensemble strip on the right in landscape or the top in portrait. In landscape, an equal-width reserve on the left keeps the focus centered. The ensemble strip is reserved throughout exploration, including when empty.

The map reuses the original projection, heading typography and caption edge/alignment. During camera travel, the caption follows the projected bounds of its group and crossfades with the departing caption. Before calculating a destination, the renderer measures the parent control, title, and pin action together in CSS pixels. It solves the zoom against the space left after the caption, then centers the union of the projected nodes and caption in the padded focus area. Both pin states occupy the same space, so switching between them leaves framing steady. The artwork follows the caption using its original responsive placement and stays outside the measured text bounds used for camera fitting.

To adjust an anchor, edit its landscape or portrait entry in `identity-layout/families/` or `identity-layout/instruments/`. Edges and alignment come from the original entries. The composed view moves inside captions to the outside of the same edge to clear the lights. It bounds unusually large gaps and falls back from a side anchor to the top if its caption would use most of the available height. This leaves the standalone renderer's existing placement rules intact.

Open `?composition` on the Vite development server for live tuning and guides for rendering, ensemble, playback, focus, selected seats, caption, and their combined fit. Edit `compositionDefaults` in `utils/composition.ts` to change the defaults. Run `npm run test:composition` to verify deterministic framing and ensemble behavior.

### Files for the two-zone layout

- `src/features/atlas-composition/AtlasExperience.tsx`, `atlas-composition.css`, and `CompositionDebug.tsx` own the two-zone layout and guides. The dedicated `InstrumentPortrait.tsx` was removed.
- `components/OrchestraMap.tsx`, `orchestra-map.css`, and `identity-layout.ts` restore spatial headings and host the pin action.
- `three/OrchestraScene.ts`, `three/navigation-motion.ts`, and `utils/composition.ts` fit and animate the combined bounds.
- `tests/atlas-composition.mjs` covers the revised rectangles and label-aware framing.

## Development Composition Editor

Run the Vite dev server and open `/?composition-editor`. Select a family or instrument, choose an editing orientation, and use **Preview profile** to force either endpoint or preview automatic interpolation. The iframe simulates the device viewport with the real Atlas centered inside it. The editor displays the full rendering size and virtual framing size and can overlay the virtual frame. The landscape framing controls adjust the preferred ratio and maximum letterbox thickness, or switch back to fixed-aspect framing. Free-aspect preview fills the iframe for comparison. The surrounding control panel and its visibility do not resize it. Use **Preview drag** in a forced profile to reposition artwork, text, or an ellipse, or to scale or rotate artwork. Switch back to **Explore map** to use the normal canvas interactions.

Composition definitions use `family:<id>` and `instrument:<id>` keys. An optional `default` entry supplies inherited settings. Each key can define shared `treatment` and sparse `landscape` and `portrait` sections. Empty definitions use the original illustration and anchor settings. The cinematic canvas uses the landscape endpoint across all landscape viewport sizes. Portrait and free-aspect previews use the existing resolver, which interpolates continuous values between aspect ratios 0.85 and 4:3 using shortest-path angle interpolation. Ensemble and playback layout still use the real preview orientation.

**Save Settings** stores all composition definitions and restores the selected group, viewport, profile, guides, and drag mode on reload. Composition drafts also autosave locally. Undo and redo apply within the open editor session. To publish a definition in the app, export the JSON, review it, and replace `art-direction/definitions.json` with that file. Production reads only this checked-in configuration. The editor and its guides are loaded only in development.

Artwork filters and masks operate on the original image, including its source alpha. The two optional node masks attenuate inactive seats in composition space and skip the highlighted seats. Their guides follow the camera. Typography movement is constrained to keep clearance from the selected nodes, and narrow focus settings are bounded to leave room for the label. Camera Focus Width and Height control the fit. Center X and Center Y move the fitted group and caption through the remaining safe space.

The editor’s **Typography** section contains an arrangement transform and separate Title, Parent navigation, Ensemble action, and Description controls. The individual sections are stored alongside `typography` in each orientation profile. Anchor offsets use the group’s longer world-space dimension. Landscape titles use a shared responsive font size and shrink when their measured width exceeds the slot. Portrait titles scale with the group’s longer world-space dimension. Parent navigation aligns above the title’s left edge and scales with the shorter canvas dimension. Descriptions use a viewport-based type scale. Authored font multipliers apply to each text role’s base size. The **Instrument Actions** section configures the pin and exploration buttons as one element. Instrument actions sit right-aligned 8px below the title. The family pin sits 32px to the right of the title with their top edges aligned in both orientations. Landscape action surfaces and spacing use responsive screen sizes, with at least 44px of touch area per button. The editor exposes global text and action sizing controls. Typography suppression can target the action group directly or include it in the full typography bounds. Both sets of illustration offset fields use that dimension, including legacy offsets saved as `x` and `y`. Cyclic dependencies fall back to the typography block at the first recursive edge encountered. Descriptions start hidden and are available for instruments with existing description content.

Artwork starts at the selected group's center with zero offsets and rotation. Choose another nine-point anchor under **Illustration composition** and drag the image to edit its group-relative offset. When enabled, illustration suppression follows the image by default. Choose **Group** to anchor the ellipse independently of the image.

Both suppression masks use the highlighted group's longest world-space dimension as one unit. Their two dimensions, offsets, and padding use that same unit. Softness is a fraction of the ellipse radius. Image anchors follow the transformed artwork, with optional inheritance of authored scale and rotation. Text anchors support measured automatic sizing or manual dimensions. The suppression guide's solid ellipse shows the outer edge, and its dashed ellipse shows where feathering starts.

For a legacy mask, select the target and force its saved orientation. Match the viewport the mask was authored at, then choose **Convert at this viewport** in its suppression section. This samples the old viewport- or artwork-relative ellipse and saves equivalent group-relative dimensions, position, and rotation. The conversion retains strength and softness and uses the group as the anchor to preserve the sampled placement. You can then change the anchor and save or export the result.

**Spatial diagnostics** displays the resolved world geometry and camera transform. Legacy viewport-based illustration sizes are evaluated once in profile reference coordinates (1440 × 900 for landscape and 390 × 844 for portrait). The camera fits the group and caption into the available stage, and the illustration can extend past its edges.
