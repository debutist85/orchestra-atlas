import { gsap } from 'gsap'
import { useLayoutEffect, useRef, useState } from 'react'
import type { CssPixelRect } from '../../domain/orchestra'
import { descriptionMotion, descriptionNudge, layerDescriptionCircle, placeDescriptionCircle } from './description-geometry'

export type DescriptionSubject = {
  layers: HTMLElement[]
  bounds?: CssPixelRect
}

const translate = (element: HTMLElement, x: number, y: number) => {
  element.style.translate = x || y ? `${x}px ${y}px` : ''
}

export function useCaptionDescription(open: boolean, owner: string | undefined, closingToHotspot: boolean,
  readSubject: ((offset: { x: number; y: number }) => DescriptionSubject) | undefined, onPresented?: (active: boolean) => void) {
  const caption = useRef<HTMLElement>(null)
  const book = useRef<HTMLButtonElement>(null)
  const region = useRef<HTMLElement>(null)
  const outline = useRef<SVGCircleElement>(null)
  const bookGap = useRef<SVGCircleElement>(null)
  const strokeGap = useRef<SVGRectElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const [presented, setPresented] = useState(false)
  const previousOwner = useRef(owner)
  const layers = useRef<HTMLElement[]>([])
  const pose = useRef({ x: 0, y: 0, r: 0, bookX: 0, bookY: 0, scale: 1, titleX: 0, titleY: 0, nx: 0, ny: 0, progress: 0, chrome: 1 })

  useLayoutEffect(() => {
    const node = caption.current, button = book.current, content = region.current, circle = outline.current
    const heading = title.current, gap = strokeGap.current, bookMask = bookGap.current
    if (!node || !button || !content || !circle || !heading || !gap || !bookMask) return
    const root = node.closest<HTMLElement>('.production-orchestra-map')
    if (!root) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const current = pose.current
    const changedOwner = previousOwner.current !== owner
    previousOwner.current = owner
    let tween: gsap.core.Tween | undefined
    let protectedRadius = 0
    let bookLeft = 0, bookTop = 0, bookRadius = 0
    let titleLeft = 0, titleTop = 0
    let stopObserving = () => {}

    const clear = () => {
      for (const layer of layers.current) translate(layer, 0, 0)
      layers.current = []
      Object.assign(current, { r: 0, bookX: 0, bookY: 0, scale: 1, titleX: 0, titleY: 0, nx: 0, ny: 0, progress: 0, chrome: 1 })
      button.style.removeProperty('transform')
      translate(heading, 0, 0)
      node.style.removeProperty('--caption-description-original')
      node.style.removeProperty('--caption-description-chrome')
      delete node.dataset.descriptionPresented
      content.inert = true
    }
    const write = () => {
      circle.setAttribute('cx', String(current.x))
      circle.setAttribute('cy', String(current.y))
      circle.setAttribute('r', String(current.r))
      translate(heading, current.titleX, current.titleY)
      gap.setAttribute('x', String(titleLeft + current.titleX - descriptionMotion.titleStrokePadding))
      gap.setAttribute('y', String(titleTop + current.titleY - descriptionMotion.titleStrokeVerticalPadding))
      bookMask.setAttribute('cx', String(bookLeft + current.bookX))
      bookMask.setAttribute('cy', String(bookTop + current.bookY))
      bookMask.setAttribute('r', String(bookRadius * current.scale))
      button.style.transform = `translate(${current.bookX}px, ${current.bookY}px) scale(${current.scale})`
      const alpha = Math.min(1,
        Math.max(0, (current.progress - descriptionMotion.contentRevealStart) / .4),
        Math.max(0, (current.r - protectedRadius) / 16))
      content.style.transform = `translate(${current.x}px, ${current.y + (1 - alpha) * 7}px)`
      content.style.opacity = String(alpha)
      const interactive = open && alpha > .96
      if (content.inert === interactive) content.inert = !interactive
      node.style.setProperty('--caption-description-original', String(Math.max(0, 1 - current.progress * 2.8)))
      node.style.setProperty('--caption-description-chrome', String(current.chrome))
      for (const layer of layers.current) translate(layer, current.nx, current.ny)
    }
    const update = () => {
      const duration = open ? descriptionMotion.openDuration : tween
        ? Math.max(0, tween.duration() - tween.time()) : descriptionMotion.closeDuration
      tween?.kill()
      if (!open && (!node.hasAttribute('data-description-presented') || changedOwner)) {
        clear()
        setPresented(false)
        onPresented?.(false)
        return
      }
      const origin = node.getBoundingClientRect()
      const text = document.createRange()
      text.selectNodeContents(heading)
      const titleRect = text.getBoundingClientRect()
      const titleSize = { width: titleRect.width, height: titleRect.height }
      titleLeft = titleRect.left - origin.left - current.titleX
      titleTop = titleRect.top - origin.top - current.titleY
      gap.setAttribute('width', String(titleSize.width + descriptionMotion.titleStrokePadding * 2))
      gap.setAttribute('height', String(titleSize.height + descriptionMotion.titleStrokeVerticalPadding * 2))
      const buttonRect = button.getBoundingClientRect()
      const bx = buttonRect.x + buttonRect.width / 2 - origin.left - current.bookX
      const by = buttonRect.y + buttonRect.height / 2 - origin.top - current.bookY
      const surface = button.querySelector<HTMLElement>('.explore-action-surface')
      const startRadius = (surface?.offsetWidth ?? button.offsetWidth) / 2
      bookLeft = bx
      bookTop = by
      bookRadius = startRadius
      const closed = { x: bx, y: by, r: startRadius, bookX: 0, bookY: 0, scale: 1, titleX: 0, titleY: 0, nx: 0, ny: 0, progress: 0, chrome: 1 }
      if (!node.hasAttribute('data-description-presented')) Object.assign(current, closed)
      let target = { ...closed, chrome: closingToHotspot ? 0 : 1 }
      if (open) {
        const viewport = root.getBoundingClientRect()
        const footer = root.closest('.production-experience')?.querySelector('.atlas-transport')?.getBoundingClientRect()
        const canvas = root.querySelector('.production-orchestra-map__canvas')
        const style = canvas && getComputedStyle(canvas)
        const safe = (side: string) => parseFloat(style?.getPropertyValue(`--map-safe-${side}`) ?? '') || 0
        const margin = Math.min(22, Math.min(viewport.width, viewport.height) * .045)
        const left = viewport.left + safe('left') + margin, top = viewport.top + safe('top') + margin
        const area = { left, top, width: viewport.right - safe('right') - margin - left,
          height: Math.min(viewport.bottom - safe('bottom'), footer?.top ?? viewport.bottom) - margin - top }
        const ensemble = root.querySelector<HTMLElement>('.production-map-ensemble')
        const obstacles: CssPixelRect[] = []
        if (ensemble && !ensemble.inert && !ensemble.hasAttribute('data-handoff') && getComputedStyle(ensemble).visibility === 'visible') {
          const panel = ensemble.firstElementChild?.getBoundingClientRect()
          if (panel?.height) obstacles.push(panel)
        }
        const miniature = root.querySelector<HTMLElement>('.atlas-miniature-return:not([inert])')
        const miniatureBounds = miniature && getComputedStyle(miniature).visibility === 'visible'
          ? miniature.getBoundingClientRect() : undefined
        if (miniatureBounds) obstacles.push(miniatureBounds)
        const preferred = { x: origin.left + origin.width / 2, y: origin.top + origin.height / 2 }
        const maxWidth = Math.min(330, area.width - 12)
        const body = content.querySelector('.caption-description-copy')
        // Measure readable text at its final type size. A compact surface
        // narrows the measure before limiting the scrollable body height.
        let placement
        const width = Math.min(maxWidth, Math.max(162, Math.sqrt((body?.textContent?.length ?? 28) * 420)))
        for (const fraction of [1, .83, .67]) {
          content.style.width = `${Math.max(108, width * fraction)}px`
          content.style.removeProperty('max-height')
          const naturalHeight = content.offsetHeight
          for (const limit of [naturalHeight, area.height * .76, area.height * .58]) {
            content.style.maxHeight = `${Math.min(naturalHeight, limit)}px`
            const size = { width: content.offsetWidth, height: content.offsetHeight }
            placement = placeDescriptionCircle(area, preferred, size, titleSize, button.offsetWidth * descriptionMotion.bookScale, obstacles, miniatureBounds)
            if (placement) break
          }
          if (placement) break
        }
        if (!placement) {
          content.style.width = `${Math.max(100, Math.min(area.width * .55, width))}px`
          content.style.maxHeight = `${Math.max(78, area.height * .56)}px`
          placement = placeDescriptionCircle(area, preferred, { width: content.offsetWidth, height: content.offsetHeight },
            titleSize, button.offsetWidth * descriptionMotion.bookScale, obstacles, miniatureBounds)
          placement ??= placeDescriptionCircle(area, preferred, { width: content.offsetWidth, height: content.offsetHeight },
            titleSize, button.offsetWidth * descriptionMotion.bookScale, [], miniatureBounds)
        }
        if (!placement) {
          // A viewport smaller than the essential controls has no full-size
          // solution. Keep the original toggle available after dismissal.
          clear()
          setPresented(false)
          onPresented?.(false)
          return
        }
        const size = { width: content.offsetWidth, height: content.offsetHeight }
        protectedRadius = Math.hypot(size.width, size.height) / 2
        const subject = readSubject?.({ x: current.nx, y: current.ny })
        for (const layer of layers.current) if (!subject?.layers.includes(layer)) translate(layer, 0, 0)
        layers.current = subject?.layers ?? []
        // Keep the original direction and distance, then resolve the caption
        // destination against the subject's predicted position after that move.
        const nudge = descriptionNudge(placement.center, subject?.bounds, viewport)
        placement = layerDescriptionCircle(placement, area, size, titleSize,
          button.offsetWidth * descriptionMotion.bookScale, obstacles, subject?.bounds, nudge)
        target = { x: placement.center.x - origin.left, y: placement.center.y - origin.top, r: placement.radius,
          bookX: placement.book.x - origin.left - bx, bookY: placement.book.y - origin.top - by,
          scale: descriptionMotion.bookScale,
          titleX: placement.title.x - origin.left - titleLeft - titleSize.width / 2,
          titleY: placement.title.y - origin.top - titleTop - titleSize.height / 2,
          nx: nudge.x, ny: nudge.y, progress: 1, chrome: 1 }
        if (body instanceof HTMLElement) {
          const scrollable = body.scrollHeight > body.clientHeight + 1
          body.toggleAttribute('data-scrollable', scrollable)
          body.tabIndex = scrollable ? 0 : -1
        }
      } else {
        const size = { width: content.offsetWidth, height: content.offsetHeight }
        protectedRadius = Math.hypot(size.width, size.height) / 2
        content.inert = true
      }
      node.dataset.descriptionPresented = ''
      setPresented(true)
      onPresented?.(true)
      const finish = () => {
        if (!open) {
          stopObserving()
          clear()
          setPresented(false)
          onPresented?.(false)
        }
      }
      if (motion.matches || duration === 0) {
        Object.assign(current, target)
        write()
        finish()
      } else {
        write()
        tween = gsap.to(current, { ...target,
          duration,
          ease: descriptionMotion.ease, onUpdate: write, onComplete: finish })
      }
    }
    update()
    if (!open && !node.hasAttribute('data-description-presented')) return
    const observed = new WeakSet<Element>()
    const observer = new ResizeObserver(entries => {
      const changed = entries.some(entry => observed.has(entry.target))
      for (const entry of entries) observed.add(entry.target)
      if (changed && node.hasAttribute('data-description-presented')) update()
    })
    // Font and viewport changes retarget the sampled pose outside the tween.
    window.addEventListener('resize', update)
    if (open) {
      observer.observe(heading)
      const footer = root.closest('.production-experience')?.querySelector('.atlas-transport')
      const ensemble = root.querySelector('.production-map-ensemble .atlas-ensemble')
      if (footer) observer.observe(footer)
      if (ensemble) observer.observe(ensemble)
    }
    document.fonts.addEventListener('loadingdone', update)
    motion.addEventListener('change', update)
    stopObserving = () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      document.fonts.removeEventListener('loadingdone', update)
      motion.removeEventListener('change', update)
    }
    return () => { tween?.kill(); stopObserving() }
  }, [caption, open, owner, closingToHotspot, onPresented, readSubject])

  useLayoutEffect(() => () => {
    for (const element of layers.current) translate(element, 0, 0)
    layers.current = []
    onPresented?.(false)
  }, [onPresented])

  return { caption, book, region, outline, title, strokeGap, bookGap, presented }
}
