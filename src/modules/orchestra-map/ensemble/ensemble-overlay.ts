import type { EnsembleLayout } from './ensemble-layout'

export const ensembleMotion = {
  duration: .6,
  moveAt: .05,
  moveFor: .5,
  oldLabelFor: .15,
  newLabelAt: .4,
  ease: 'power2.out',
}

export function createEnsembleOverlay(panel: HTMLElement, { viewport, viewportInsets }: EnsembleLayout) {
  const layer = document.createElement('div')
  layer.className = 'atlas-ensemble-layout-overlay'
  layer.setAttribute('aria-hidden', 'true')
  layer.inert = true
  Object.assign(layer.style, {
    left: viewportInsets.left + 'px', top: viewportInsets.top + 'px',
    width: viewport.width + 'px', height: viewport.height + 'px',
  })
  panel.append(layer)
  return layer
}
