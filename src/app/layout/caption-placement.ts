import type { CssPixelRect } from '../../domain/orchestra'
import type { CaptionAnchor } from '../../modules/instrument-inspector/composition/definitions'

export function placeInspectorCaption(frame: CssPixelRect, position: CaptionAnchor | undefined, mapCaption: CssPixelRect): CssPixelRect {
  if (!position) return mapCaption
  return {
    ...mapCaption,
    left: frame.left + frame.width * position[0],
    top: frame.top + frame.height * position[1],
  }
}
