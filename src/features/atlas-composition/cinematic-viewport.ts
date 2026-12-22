export const CINEMATIC_ASPECT_RATIO = 2.39
export const PORTRAIT_MEDIA_QUERY = '(orientation: portrait)'

export function cinematicViewport(width: number, height: number, freeAspect = false) {
  // Match CSS orientation, including square viewports.
  const cinematic = !freeAspect && width > height
  const canvasWidth = cinematic ? Math.min(width, height * CINEMATIC_ASPECT_RATIO) : width
  const canvasHeight = cinematic ? canvasWidth / CINEMATIC_ASPECT_RATIO : height
  return { x: (width - canvasWidth) / 2, y: (height - canvasHeight) / 2,
    width: canvasWidth, height: canvasHeight }
}
