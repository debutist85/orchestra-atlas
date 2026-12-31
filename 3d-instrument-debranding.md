# Instrument model debranding

The local Inspector now uses `meshopt-final-v2` for Trombone and Piano. The other fourteen unique assets retain their Stage 6.2 files and checksums. The existing remote catalogue, publication manifest, protected packages and Worker are unchanged.

## Markings and changes

| Instrument | Location and representation | Modification |
| --- | --- | --- |
| Trombone | The Yamaha name is mirrored in the UV atlas and reads correctly on the circular slide-brace badge. It appears in image 40 (base color) and in the specular-strength alpha of image 37, both on `Tromb_Rounded1.001`. The normal and ORM channels describe the badge and rim without lettering. | Replaced the lettering with adjacent black-face samples in the two affected channels, feathering the edges of the edit inside the face. The rim and the underlying geometry, normal, roughness, metallic and occlusion maps are preserved. |
| Piano | The side and the panel above the keyboard each use a planar decal from the same `piano_logo_mt.002` material. The Flügel name and feather emblem appear in the base-color/opacity image 13, with corresponding detail in normal image 11 and ORM image 12. The atlas also contains a circular arrangement of the emblem outside the two decal surfaces’ sampled UV area. | Cleared the decal’s opacity and removed the marks from its normal and ORM channels at their original dimensions. The original black lacquer beneath the decal supplies the visible surface and reflections. The decal geometry and material settings remain in place. |

I inspected the embedded image atlases, decal UVs, default Inspector compositions, rotated close-ups and relevant anatomical hotspots. I found no additional visible branding or apparent creator signatures on the inspected surfaces. The requested reference screenshots were unavailable in the workspace, so the pinned original GLBs provided the before views. Creator credits, copyright and source records are preserved. The Piano licence still requires review.

## Before and after

The pairs use the same Inspector lighting, viewport and camera pose. [Angled comparison sheet](reports/instrument-debranding/angled-comparison.png) Targeted angles were set in disposable local review builds using the camera fixture saved with the evidence. The application source has no capture hook.

| Surface | Chromium before | Chromium after | Angled comparison |
| --- | --- | --- | --- |
| Trombone badge | [Before](reports/instrument-debranding/chromium/trombone-baseline-brand-badge-face.png) | [After](reports/instrument-debranding/chromium/trombone-candidate-brand-badge-face.png) | [Before](reports/instrument-debranding/chromium/trombone-baseline-brand-badge-angled.png) · [After](reports/instrument-debranding/chromium/trombone-candidate-brand-badge-angled.png) |
| Piano above keyboard | [Before](reports/instrument-debranding/chromium/piano-baseline-brand-keyboard-face.png) | [After](reports/instrument-debranding/chromium/piano-candidate-brand-keyboard-face.png) | [Before](reports/instrument-debranding/chromium/piano-baseline-brand-keyboard-angled.png) · [After](reports/instrument-debranding/chromium/piano-candidate-brand-keyboard-angled.png) |
| Piano side | [Before](reports/instrument-debranding/chromium/piano-baseline-brand-side-face.png) | [After](reports/instrument-debranding/chromium/piano-candidate-brand-side-face.png) | [Before](reports/instrument-debranding/chromium/piano-baseline-brand-side-angled.png) · [After](reports/instrument-debranding/chromium/piano-candidate-brand-side-angled.png) |

Chromium reached visible Inspector readiness and disposed the renderer for both versions of both instruments. Bell, Mouthpiece, Slide braces, Keyboard and Pedals remained usable. The compared surfaces showed no remaining lettering, emblem outlines or visible seams under the tested poses.

Safari 27.3 also reached visible readiness and verified renderer disposal for both versions of both models. Native captures reproduced the clear badge face and lacquer at straight and angled poses. [Safari comparison sheet](reports/instrument-debranding/safari/angled-comparison.png) · [Safari run results](reports/instrument-debranding/safari-visual.json)

## Independent verification and checksums

The verifier checked all sixteen manifest pins and both edited GLBs. It confirmed byte-identical Meshopt streams and decoded data, matching Three.js scene results and bounds, identical materials, samplers, nodes and accessor definitions, and zero glTF Validator errors. Eleven Piano image payloads and fifty-six Trombone image payloads remained byte-identical. The five edited images retained their dimensions. Trombone texels outside the two edit regions stayed identical.

| Asset | Matched Meshopt streams | Local GLB bytes | Final SHA-256 |
| --- | ---: | ---: | --- |
| Piano | 39 | 5,365,628 | `58bdd607d98c99488e3b92e7184b07231a1a4b6031fb532667591714e43e7e6b` |
| Trombone | 64 | 2,923,476 | `c2d072aa0567a1d7f2f18fe0f46085a80e0e643b1a570cf855c436bbd123bffd` |

The [v2 manifest](reports/instrument-debranding/final-collection-v2.json) records both modifications, source attribution and rollback pins. The derivative notices carry forward the original licence terms and credits. [Piano notice](reports/instrument-debranding/piano-modification-notice.json) · [Trombone notice](reports/instrument-debranding/trombone-modification-notice.json)

The [verification record](reports/instrument-debranding/verification.json) includes the old and new hashes. Source assets and the Stage 6.2 v1 originals are retained. The build flag `VITE_LOCAL_MODEL_SET=final-v1` selects the previous local collection for private rollback.

To reproduce the local assets from the pinned Stage 6.2 collection, run `node scripts/3d-toolchain/stage-debranded-instruments.mjs`, then `node scripts/3d-toolchain/verify-debranded-instruments.mjs`. Local staging files and browser evidence follow the repository’s gitignored asset workflow. Vite’s development configuration selected v2 by default and v1 with the rollback flag. Production build isolation passed, including exclusion of v2 staging files. Lint completed with existing warnings.
