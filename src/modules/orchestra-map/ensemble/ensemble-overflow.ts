const edgeTolerance = 1

export function ensembleViewportInsets(list: HTMLUListElement) {
  return { left: list.offsetLeft + list.clientLeft, top: list.offsetTop + list.clientTop }
}

export function observeEnsembleOverflow(list: HTMLUListElement, overlay: HTMLElement) {
  let horizontal = false
  let leading = false
  let trailing = false
  const updateEdges = () => {
    const extent = horizontal ? list.clientWidth : list.clientHeight
    const maximum = Math.max(0, (horizontal ? list.scrollWidth : list.scrollHeight) - extent)
    const offset = Math.max(0, Math.min(maximum, horizontal ? list.scrollLeft : list.scrollTop))
    const nextLeading = extent > 0 && offset > edgeTolerance
    const nextTrailing = extent > 0 && maximum - offset > edgeTolerance
    if (leading !== nextLeading) overlay.toggleAttribute('data-leading-overflow', leading = nextLeading)
    if (trailing !== nextTrailing) overlay.toggleAttribute('data-trailing-overflow', trailing = nextTrailing)
  }
  const refresh = () => {
    horizontal = list.closest<HTMLElement>('[data-orientation]')?.dataset.orientation === 'portrait'
    overlay.toggleAttribute('data-horizontal', horizontal)
    const { left, top } = ensembleViewportInsets(list)
    const dimensions = { left, top, width: list.clientWidth, height: list.clientHeight }
    for (const [property, value] of Object.entries(dimensions)) {
      const px = value + 'px'
      if (overlay.style.getPropertyValue(property) !== px) overlay.style.setProperty(property, px)
    }
    updateEdges()
  }
  const resize = new ResizeObserver(refresh)
  const attributes = new MutationObserver(refresh)
  resize.observe(list)
  if (list.parentElement) resize.observe(list.parentElement)
  for (let ancestor = list.parentElement; ancestor; ancestor = ancestor.parentElement) {
    attributes.observe(ancestor, { attributeFilter: ['data-orientation', 'data-hidden', 'data-handoff', 'inert'] })
  }
  list.addEventListener('scroll', updateEdges, { passive: true })
  refresh()
  return {
    refresh,
    dispose() {
      list.removeEventListener('scroll', updateEdges)
      resize.disconnect()
      attributes.disconnect()
    },
  }
}
