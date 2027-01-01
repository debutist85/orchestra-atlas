import { instrumentExplorerConfig } from '../config'

export function overviewZoomDistances(authoredDistance: number, modelRadius: number, near: number) {
  const { minMagnification, maxMagnification } = instrumentExplorerConfig.overviewZoom
  // At the orbit target, perspective scale is proportional to 1 / distance.
  // Leave near-plane clearance over the full orbit where the authored fit
  // permits it. A tight authored composition still opens at its own scale.
  const clearance = Math.min(authoredDistance, modelRadius + near)
  return {
    minDistance: Math.max(authoredDistance / maxMagnification, clearance),
    maxDistance: authoredDistance / minMagnification,
  }
}
