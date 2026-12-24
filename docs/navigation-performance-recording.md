# Safari navigation recording

Open the production map route on the Vite **development** server in Safari. Press **M** to open the monitor. The panel is available here because its controls and recorder are excluded from the production build.

## Manual comparison

1. Set **Expected refresh rate** to the display rate you want to test, such as 60 Hz. Keep Safari's Reduce Motion setting off when investigating camera travel.
2. With defaults enabled, click **Start recording** before entering Strings. Visit Cello, return to Strings, visit Violin, and repeat the same route. Include a rapid reversal and a few seconds at rest. For first-visit comparisons use a fresh page or browser profile, and keep DPR, viewport and route the same between runs. First visit and cache readiness are independent because a destination can be preloaded.
3. Click **Stop recording**, then **Export JSON**. Run the same route again while changing one isolation control. Start with **Illustration presentation → No rendered box**, then try masks, crossfades, camera updates, or bloom individually. Use **Restore defaults** between runs. Hide the panel with **M** while recording if you want to remove its own text updates. The recording continues to sample browser animation callbacks, even when the map stops drawing idle frames.
4. Sort exported frame intervals by duration. Compare a spike's timestamp with the matching navigation, asset events, projected dimensions and isolation settings. Repeat a finding before ascribing a cause. An overlapping event shows timing coincidence only. Capture a Safari Web Inspector rendering timeline alongside a run if you need actual paint, compositor or GPU data.

## Isolation controls

| Control | What the comparison changes |
| --- | --- |
| Illustration presentation | **Visible** is the default. **Hidden, geometry retained** uses visibility while preserving image boxes and projection updates. **No rendered box** removes the artwork subtree from layout and visible compositing using display, while keeping it mounted and preserving asset loading, decoding, and logical projection updates. |
| Illustration masks | Removes the CSS mask during the test. Alpha in the original image, filters, and transform stay active. |
| Illustration navigation crossfades | Switches group visibility immediately while camera travel continues. The independent fade for a late decoded image stays active. The outgoing illustration is released when it is hidden. |
| Illustration camera transform updates | Freezes the projection of each mounted image. A newly mounted image gets an initial projection. The WebGL camera, navigation, and caption positioning still move. |
| Mounted illustration variant upgrades | Holds an already mounted variant through the test. Variant selection, loading, and decoding are still allowed so they can be measured separately from the visible swap. |
| WebGL bloom | Disables the bloom pass and its source draw. Node discs and other shading continue to render. |
| Idle node animation | Pauses the ambient animation clock and idle node effects. Navigation and audio-driven updates remain available. |
| Caption and action visibility | Hides caption and action painting and interaction while retaining their measurements and camera framing. |
| Speculative illustration loading and decoding | Stops scheduling new parent, child, and pointer-intent preparation. Current destination requests continue, and in-flight work may finish. Existing decoded entries remain cached. |

Defaults are enabled on reload. Settings can change within a recording, and those changes are timestamped.

## JSON schema, version 2

All timestamps ending in `Ms` are on the page's monotonic clock unless otherwise noted. Add `timeOriginMs` to an event timestamp for Unix epoch milliseconds. The recorder stops at 36,000 frame samples, and the export contains the individual samples it recorded.

| Field | Contents |
| --- | --- |
| `schemaVersion`, `timeOriginMs`, `startMs`, `endMs`, `expectedRefreshHz`, `userAgent` | Recording metadata. The expected rate sets the budget and is fixed for the recording. |
| `initialPath`, `initialIsolation`, `isolationChanges` | Starting state and timestamped changes. |
| `frames` | Browser animation callbacks sampled by the recorder, with the original rAF timestamp, recorder callback start, interval from the preceding browser callback, route, and latest eased travel progress. The first interval is null. A gap can reflect a backgrounded or paused browser. The GSAP ticker delta uses its frame counter and does not add a ticker listener. Map render callback count and artwork/caption JS totals cover the period since the previous sample, including synchronous draws. Zero map renders is valid when the scene has nothing to update. These are **not display presentation timings or compositor dropped-frame counts**. |
| `summary`, `transitions[].summary` | Median, p95, p99, max, sample count, average callback rate, and counts above one and two expected intervals plus a 1 ms timestamp tolerance. At 60 Hz this avoids counting a 17 ms quantized interval as late. Percentiles use nearest rank. |
| `transitions` | Source, destination, observed first visit in the page session and in the recording, start and end, result, isolation settings, DPR, readiness before navigating, and an inclusive/exclusive frame index range. Starting a recording mid-transition captures its frame samples, but cannot recover the earlier navigation event. |
| `transitions[].readinessAtStart` | Destination mounted status, mounted variant, and known original/small asset states. Downloaded means the browser load event completed, which can include HTTP-cache hits. Decoded/ready means the asset manager's explicit decode succeeded. A null value means no destination illustration. |
| `cadenceEvents`, `transitions[].cadence` | Timestamped changes to the camera pose, scene render entries, completed WebGL submission batches, and illustration projection writes. WebGL batches include the Three.js draw-call counter, measured in development across the full composer pass sequence. A batch or draw call is a CPU submission, not GPU completion or display presentation. Transition rates divide counts by measured wall duration and can include boundary draws. |
| `assetEvents` | Timestamped download starts, load completions, decode completions, errors, mounts, and visible variant upgrades. Includes asset URL and available inventory dimensions, request priority for preparation events, and group/previous asset for mounts or upgrades where applicable. Events before recording are represented by readiness, not replayed. |
| `geometrySamples`, `geometryPerRender` | Schema 3 adds the artwork group, computed transform matrix and opacity, and sums of visible artwork bounds before and after viewport intersection. By default this records at recording boundaries, settled transitions and about four periodic samples per second. The optional geometry pass records at every scene render during the transition. Use a separate recording for timing because DOM measurement can force style and layout. Device-pixel bounds and viewport intersections are **estimates** based on rectangles and DPR. They include transparent areas and do not account for mask coverage, tile allocation, internal raster scale, or actual GPU memory. Decoded RGBA bytes assume four bytes per intrinsic pixel. `measurementJsMs` exposes the cost of the geometry sample itself. |
| `spikes` | Frame indices for intervals over twice the expected budget plus the timestamp tolerance and indices of asset events whose timestamps fell inside those intervals. Empty event lists do not rule out delayed raster or GPU work. |

If a fresh Safari recording shows reproducible spikes, share the default and one-variable comparison files. This monitor leaves existing artwork, glow quality, navigation geometry, and the production build intact.

Schema 3 adds `transitions[].readinessAtStart.experiment` for armed recipients. It records the local filename, intrinsic dimensions, decode state and time of successful decode. The mounted layer uses the recipient’s authored box and mask and bypasses responsive variant upgrades while the probe is active. See the [illustration investigation](navigation-illustration-investigation.md) for the reciprocal and resolution test procedure.

The artwork rendering selector is recorded as `initialIsolation.artworkMode`, `isolationChanges[].settings.artworkMode` and `transitions[].isolation.artworkMode`. When the animated wrapper is selected, the recorded image transform and opacity include the wrapper. A `transition-resolution` asset event records atomic swaps for travel and original-size restoration. See the [rendering mode procedures](navigation-illustration-rendering-experiments.md).
