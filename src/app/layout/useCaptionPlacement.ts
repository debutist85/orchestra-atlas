import { inspectorFrame } from '../../modules/instrument-inspector/composition/frame'
import type { CaptionAnchor, InspectorProfile } from '../../modules/instrument-inspector/composition/definitions'
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { CssPixelRect } from '../../domain/orchestra'
import type { InspectorGeometry, InspectorHandle } from '../../modules/instrument-inspector'
import type { MapCaptionSlot, MapLayout } from '../../modules/orchestra-map'
import { useExploreLayoutStore } from './explore-layout-store'
import { placeInspectorCaption } from './caption-placement'

function sameRect(a: CssPixelRect | null, b: CssPixelRect | null) {
  return a === b || Boolean(a && b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height)
}

function rect({ left, top, width, height }: CssPixelRect): CssPixelRect {
  return { left, top, width, height }
}

const captionTweenMs = 320

function writePosition(host: HTMLElement, position: CssPixelRect) {
  host.style.setProperty('--explore-caption-x', `${position.left}px`)
  host.style.setProperty('--explore-caption-y', `${position.top}px`)
}

function withinParent(box: CssPixelRect, parent: CssPixelRect): CssPixelRect {
  return { ...rect(box), left: box.left - parent.left, top: box.top - parent.top }
}

function tweenPosition(host: HTMLElement, from: CssPixelRect, to: CssPixelRect, complete: () => void) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  if (motion.matches || (from.left === to.left && from.top === to.top)) {
    writePosition(host, to)
    complete()
    return
  }
  host.dataset.captionTween = ''
  let raf = 0
  let previousTime: number | undefined
  let elapsed = 0
  const tick = (time: number) => {
    elapsed += Math.min(64, time - (previousTime ?? time))
    previousTime = time
    const progress = motion.matches ? 1 : Math.min(1, elapsed / captionTweenMs)
    const eased = 1 - (1 - progress) ** 3
    writePosition(host, {
      ...to,
      left: from.left + (to.left - from.left) * eased,
      top: from.top + (to.top - from.top) * eased,
    })
    if (progress < 1) raf = requestAnimationFrame(tick)
    else {
      delete host.dataset.captionTween
      complete()
    }
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}

export type CaptionCalibrationFrame = {
  geometry: InspectorGeometry
  caption: CssPixelRect
  miniature: CssPixelRect | null
}

export function useCaptionPlacement(slot: MapCaptionSlot | undefined, exploring: boolean,
  inspector: RefObject<InspectorHandle | null>, caption: RefObject<HTMLElement | null>, captionAnchor: (profile: InspectorProfile) => CaptionAnchor | undefined, onCalibrationFrame?: (frame: CaptionCalibrationFrame) => void) {
  const miniature = useExploreLayoutStore(state => state.contextualMap)
  const layout = useRef<MapLayout | undefined>(undefined)
  const schedule = useRef<() => void>(() => {})
  const mapStart = useRef<CssPixelRect | undefined>(undefined)
  const entry = useRef<{ start: CssPixelRect; viewport?: MapLayout['viewport']; authoredPlaced?: boolean; target?: CssPixelRect; cancelTween?: () => void } | undefined>(undefined)
  const captureMapPosition = useCallback(() => {
    const element = caption.current
    const parent = element?.parentElement?.parentElement
    if (element && parent) mapStart.current = withinParent(element.getBoundingClientRect(), parent.getBoundingClientRect())
  }, [caption])
  const [exclusion, setExclusion] = useState<CssPixelRect | null>(null)
  const onLayout = useCallback((next: MapLayout) => {
    const previous = layout.current
    layout.current = next
    if (!previous || !sameRect(previous.viewport, next.viewport) || !sameRect(previous.safeArea, next.safeArea)
      || !sameRect(previous.playback, next.playback) || previous.captionAnchor?.x !== next.captionAnchor?.x
      || previous.captionAnchor?.y !== next.captionAnchor?.y) schedule.current()
  }, [])
  const onViewSettled = useCallback(() => schedule.current(), [])

  const onOverviewSettled = useCallback(() => schedule.current(), [])

  useLayoutEffect(() => {
    const host = slot?.host
    return () => {
      entry.current?.cancelTween?.()
      if (host) {
        delete host.dataset.captionTween
        delete host.dataset.captionPlacement
      }
      entry.current = undefined
    }
  }, [slot?.host])

  useLayoutEffect(() => {
    const host = slot?.host
    const element = caption.current
    const parent = host?.parentElement
    if (!host || !element || !parent) return
    const live = withinParent(element.getBoundingClientRect(), parent.getBoundingClientRect())
    const previous = entry.current
    previous?.cancelTween?.()
    if (exploring) {
      const start = previous?.start ?? mapStart.current ?? live
      mapStart.current = undefined
      entry.current = { start }
      writePosition(host, previous ? live : start)
      host.dataset.captionPlacement = 'explore'
    } else if (previous) {
      const current = layout.current
      const anchor = current?.captionAnchor
      const resized = current && previous.viewport && !sameRect(current.viewport, previous.viewport)
      const destination = resized && anchor ? {
        ...live, left: anchor.x - live.width * anchor.alignX, top: anchor.y - live.height * anchor.alignY,
      } : previous.start
      const root = parent.closest('.production-orchestra-map')
      let tweenDone = false
      const finish = () => {
        if (!tweenDone || root?.hasAttribute('data-exploring')) return
        observer?.disconnect()
        delete host.dataset.captionPlacement
        entry.current = undefined
      }
      const observer = root ? new MutationObserver(finish) : undefined
      if (root) observer?.observe(root, { attributes: true, attributeFilter: ['data-exploring'] })
      const cancel = tweenPosition(host, live, destination, () => { tweenDone = true; finish() })
      previous.cancelTween = () => { cancel?.(); observer?.disconnect() }
    }
  }, [caption, exploring, slot?.host])

  useLayoutEffect(() => {
    const host = slot?.host
    const element = caption.current
    const parent = host?.parentElement
    if (!exploring || !host || !element || !parent) return
    const footerElement = parent.closest('.production-experience')?.querySelector('.atlas-transport')
    const canvas = parent.parentElement?.querySelector('.production-orchestra-map__canvas')
    let frame = 0
    const place = () => {
      frame = 0
      const current = layout.current
      const anchor = current?.captionAnchor
      if (!current || !anchor) return
      const origin = parent.getBoundingClientRect()
      const box = element.getBoundingClientRect()
      const view = inspector.current?.getGeometry()
      const handoff = entry.current
      if (!handoff) return
      const stage = view?.stageOrigin
      const orientation = origin.width < origin.height ? 'portrait' : 'landscape'
      const authored = captionAnchor(orientation)
      const footer = footerElement?.getBoundingClientRect()
      const styles = canvas ? getComputedStyle(canvas) : undefined
      const inset = (edge: string) => Number.parseFloat(styles?.getPropertyValue(`--map-safe-${edge}`) ?? '') || 0
      const compositionFrame = inspectorFrame(origin.width, origin.height, {
        left: inset('left'), right: inset('right'), top: inset('top'), bottom: inset('bottom'),
      }, footer ? origin.bottom - footer.top : current.playback.height)
      const sameViewport = !handoff.viewport || sameRect(handoff.viewport, current.viewport)
      handoff.viewport ??= current.viewport
      const fallback = sameViewport ? handoff.start : {
        left: anchor.x - box.width * anchor.alignX,
        top: anchor.y - box.height * anchor.alignY,
      }
      const destination = placeInspectorCaption(compositionFrame, authored, { ...fallback, width: box.width, height: box.height })
      const setStageExclusion = (position: CssPixelRect) => {
        const next = stage ? { ...position, left: position.left + origin.left - stage.left, top: position.top + origin.top - stage.top } : position
        setExclusion(previous => sameRect(previous, next) ? previous : next)
      }
      // The checked-in overview and a development draft can arrive in
      // different frames. A navigation fallback does not consume the tween.
      const enteringAuthored = Boolean(authored && !handoff.authoredPlaced)
      if (authored) handoff.authoredPlaced = true
      if (!sameRect(handoff.target ?? null, destination)) {
        const from = handoff.target ? withinParent(box, origin) : handoff.start
        const animate = (enteringAuthored || host.hasAttribute('data-caption-tween'))
          && !matchMedia('(prefers-reduced-motion: reduce)').matches
          && (destination.left !== from.left || destination.top !== from.top)
        handoff.target = destination
        handoff.cancelTween?.()
        if (animate) {
          host.dataset.captionTween = ''
          const left = Math.min(from.left, destination.left)
          const top = Math.min(from.top, destination.top)
          setStageExclusion({
            left, top,
            width: Math.max(from.left, destination.left) + destination.width - left,
            height: Math.max(from.top, destination.top) + destination.height - top,
          })
          handoff.cancelTween = tweenPosition(host, from, destination, () => {
            handoff.cancelTween = undefined
            setStageExclusion(destination)
          })
        } else {
          delete host.dataset.captionTween
          writePosition(host, destination)
          setStageExclusion(destination)
        }
      }
      if (import.meta.env.DEV && view?.overviewReady && onCalibrationFrame) {
        const mapLocal = (box: CssPixelRect) => ({ ...box, left: box.left - origin.left, top: box.top - origin.top })
        onCalibrationFrame({ geometry: view, caption: destination, miniature: miniature && mapLocal(miniature) })
      }
    }
    schedule.current = () => { if (!frame) frame = requestAnimationFrame(place) }
    const observe = new ResizeObserver(schedule.current)
    observe.observe(element)
    observe.observe(parent)
    if (footerElement) observe.observe(footerElement)
    schedule.current()
    return () => {
      observe.disconnect()
      cancelAnimationFrame(frame)
      schedule.current = () => {}
    }
  }, [caption, captionAnchor, exploring, inspector, miniature, onCalibrationFrame, slot?.host])

  return { captureMapPosition, onLayout, onViewSettled, onOverviewSettled, exclusion: exploring ? exclusion : null }
}
