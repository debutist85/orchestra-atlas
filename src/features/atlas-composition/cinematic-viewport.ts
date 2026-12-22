export const CINEMATIC_ASPECT_RATIO = 2.39
export const PORTRAIT_MEDIA_QUERY = '(orientation: portrait)'
export const landscapeFramingDefaults = { aspectRatio: CINEMATIC_ASPECT_RATIO, maxLetterbox: 6, adaptive: true }
export type LandscapeFraming = typeof landscapeFramingDefaults

export function readLandscapeFraming(value?: Partial<LandscapeFraming>): LandscapeFraming {
  const { aspectRatio, maxLetterbox, adaptive } = value ?? {}
  return {
    aspectRatio: typeof aspectRatio === 'number' && Number.isFinite(aspectRatio)
      ? Math.min(4, Math.max(1, aspectRatio)) : landscapeFramingDefaults.aspectRatio,
    maxLetterbox: typeof maxLetterbox === 'number' && Number.isFinite(maxLetterbox)
      ? Math.min(50, Math.max(0, maxLetterbox)) : landscapeFramingDefaults.maxLetterbox,
    adaptive: typeof adaptive === 'boolean' ? adaptive : landscapeFramingDefaults.adaptive,
  }
}

export function cinematicViewport(width: number, height: number, freeAspect = false, framing = landscapeFramingDefaults) {
  // Match CSS orientation, including square viewports.
  const cinematic = !freeAspect && width > height
  const canvasWidth = cinematic ? Math.min(width, height * framing.aspectRatio) : width
  const canvasHeight = cinematic ? Math.min(height, Math.max(width / framing.aspectRatio,
    framing.adaptive ? height * (1 - 2 * framing.maxLetterbox / 100) : 0)) : height
  return { x: (width - canvasWidth) / 2, y: (height - canvasHeight) / 2,
    width: canvasWidth, height: canvasHeight }
}
