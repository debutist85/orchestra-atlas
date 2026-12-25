import type { CssPixelRect } from '../../domain/orchestra'

export const experienceTiming = {
  duration: 0.9,
  mapTravelStart: 0.05,
  mapTravelDuration: 0.88,
  modelEntryDelay: 0.2,
  modelRevealDuration: 0.3,
  textEntryDelay: 0.4,
  textEntryDuration: 0.35,
} as const

// Share of the fitted miniature size actually used, by screen.
export const minimapSize = {
  default: 0.6,
  phonePortrait: 0.85,
  phoneLandscape: 0.5,
} as const

export type ExploreLayout = {
  x: number
  y: number
  scale: number
  clipPath: string
  // The visible miniature, in the stage's own untransformed px (the stage
  // scales from its top-left corner).
  minimap: { left: number; top: number; width: number; height: number }
}

export type ExploreSafeInset = { top: number; right: number; bottom: number; left: number }

export function exploreLayout(
  viewport: { width: number; height: number },
  stage: { width: number; height: number; top: number },
  content?: CssPixelRect,
  safe?: ExploreSafeInset,
) : ExploreLayout {
  // The miniature always stays on screen, in the top-left corner. A phone
  // held upright draws it larger, since it is otherwise too small to read as
  // the orchestra; a phone on its side draws it smaller, since height is
  // what that screen lacks.
  const phone = Math.min(viewport.width, viewport.height) < 500
  const sizeFactor = !phone ? minimapSize.default
    : viewport.width < viewport.height ? minimapSize.phonePortrait : minimapSize.phoneLandscape
  if (content?.width && content.height) {
    const margin = 14
    const maxWidth = Math.min(360, viewport.width * 0.36)
    const maxHeight = Math.min(240, viewport.height * 0.38)
    const fittedScale = Math.min(
      0.65,
      Math.max(0.22, (maxWidth - margin * 2) / content.width),
      Math.max(0.22, (maxHeight - margin * 2) / content.height),
    )
    let scale = fittedScale * sizeFactor
    // Pad in stage pixels so bloom around the outer lights survives the crop.
    const sourceMargin = margin / scale + 36
    const left = Math.max(0, content.left - sourceMargin)
    const top = Math.max(0, content.top - sourceMargin)
    const right = Math.min(stage.width, content.left + content.width + sourceMargin)
    const bottom = Math.min(stage.height, content.top + content.height + sourceMargin)
    const cropWidth = Math.max(1, right - left)
    const cropHeight = Math.max(1, bottom - top)
    if (safe) {
      const availableWidth = Math.max(1, viewport.width - safe.left - safe.right)
      const availableHeight = Math.max(1, viewport.height - safe.top - safe.bottom)
      scale = Math.min(scale, availableWidth / cropWidth, availableHeight / cropHeight)
    }
    return {
      x: -left * scale + (safe?.left ?? 0),
      y: -top * scale + (safe?.top ?? 0),
      scale,
      clipPath: `inset(${top}px ${Math.max(0, stage.width - right)}px ${Math.max(0, stage.height - bottom)}px ${left}px)`,
      minimap: { left: safe?.left ?? 0, top: safe?.top ?? 0, width: cropWidth * scale, height: cropHeight * scale },
    }
  }
  const scale = Math.max(0.22, Math.min(0.28, 340 / Math.max(stage.width, 1)))
  return {
    x: 0, y: 0, scale, clipPath: 'inset(0px 0px 0px 0px)',
    minimap: { left: 0, top: 0, width: stage.width * scale, height: stage.height * scale },
  }
}
