import { gsap } from 'gsap'
import type { ModelObservation } from '../../lib/model-inspector/observation'
import { captionTiming } from '../../components/instrument-caption/caption-motion'
import { useExploreLayoutStore } from '../../app/layout/explore-layout-store'
import { experienceTiming, exploreLayout } from './miniature-layout'
import type { OrchestraScene } from './rendering/OrchestraScene'

export function bindExploreTransition(
  root: HTMLElement, canvas: HTMLElement, captions: HTMLElement, explorer: HTMLElement, ensemble: HTMLElement, scene: OrchestraScene,
) {
  const preference = matchMedia('(prefers-reduced-motion: reduce)')
  const context = { opacity: 0 }
  const miniatureNodeOpacity = .22
  const hiddenModelScale = .96
  const fullClip = 'inset(0px 0px 0px 0px)'
  let timeline: gsap.core.Timeline | undefined
  let preparation: gsap.core.Tween | undefined
  let pulledBack = false
  let open = false
  let transitioning = false
  let resizeFrame = 0

  const miniature = () => {
    const { left, top, width, height } = root.getBoundingClientRect()
    const style = getComputedStyle(canvas)
    const inset = (edge: string) => Number.parseFloat(style.getPropertyValue(`--map-safe-${edge}`)) || 0
    const cornerGap = Math.max(inset('top'), inset('left')) + 16
    const layout = exploreLayout({ width, height }, { width, height, top }, scene.overviewBounds({ width, height }), {
      top: cornerGap, right: inset('right') + 16,
      bottom: (Number.parseFloat(style.getPropertyValue('--map-playback-height')) || inset('bottom')) + 16, left: cornerGap,
    })
    useExploreLayoutStore.getState().setContextualMap({
      ...layout.minimap, left: left + layout.minimap.left, top: top + layout.minimap.top,
    })
    return { x: layout.x, y: layout.y, scale: layout.scale, clipPath: layout.clipPath, opacity: 0.9 }
  }

  const ensemblePanel = ensemble.firstElementChild as HTMLElement | null
  const ensemblePose = () => {
    if (!open) return { x: 0, y: 0 }
    return root.clientWidth <= root.clientHeight
      ? { x: 0, y: -ensemble.offsetTop - ensemble.offsetHeight }
      : { x: root.clientWidth - ensemble.offsetLeft, y: 0 }
  }

  const layoutChanged = () => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(() => {
      if (transitioning) {
        scene.setExperienceOverview(open, true)
        timeline?.progress(1)
      }
      if (open) {
        preparation?.progress(1)
        if (pulledBack) gsap.set(canvas, miniature())
        gsap.set(ensemble, ensemblePose())
      }
    })
  }
  window.addEventListener('resize', layoutChanged)
  const motionChanged = () => { if (preference.matches) layoutChanged() }
  preference.addEventListener('change', motionChanged)

  let preparationObserver: ModelObservation | undefined

  return {
    prepare(instant: boolean, observe?: ModelObservation) {
      cancelAnimationFrame(resizeFrame)
      timeline?.kill()
      preparation?.kill()
      open = true
      transitioning = false
      root.setAttribute('data-preparing-inspector', '')
      gsap.set(explorer, { autoAlpha: 0, '--atlas-model-scale': hiddenModelScale })
      explorer.inert = canvas.inert = captions.inert = true
      if (ensemblePanel) ensemblePanel.inert = true
      scene.setNavigationBlocked(true)
      preparationObserver = observe
      if (instant || preference.matches) {
        observe?.('map-preparation:start', { animated: false })
        gsap.set(ensemble, ensemblePose())
        observe?.('map-preparation:end', { animated: false })
      } else preparation = gsap.to(ensemble, {
        ...ensemblePose(), duration: captionTiming.pin, ease: 'power2.inOut',
        onStart: observe ? () => observe('map-preparation:start', { animated: true }) : undefined,
        onComplete: () => {
          observe?.('map-preparation:end', { animated: true })
          preparation = undefined
        },
      })
    },
    showFailure() {
      gsap.set(explorer, { autoAlpha: 1, '--atlas-model-scale': 1 })
      explorer.inert = false
    },
    transition(nextOpen: boolean, instant: boolean, onSettled: () => void, placeCaption?: () => void, observe?: ModelObservation) {
      if (nextOpen && preparation?.isActive() && !instant && !preference.matches) {
        preparation.eventCallback('onComplete', () => {
          preparationObserver?.('map-preparation:end', { animated: true })
          preparation = undefined
          this.transition(nextOpen, instant, onSettled, placeCaption, observe)
        })
        return
      }
      cancelAnimationFrame(resizeFrame)
      timeline?.kill()
      preparation?.kill()
      preparation = undefined
      open = nextOpen
      transitioning = true
      const skipMotion = instant || preference.matches
      if (open) root.setAttribute('data-exploring', '')
      root.removeAttribute('data-preparing-inspector')
      canvas.inert = true
      captions.inert = true
      explorer.inert = true
      if (ensemblePanel) ensemblePanel.inert = true
      scene.setNavigationBlocked(true)
      scene.setActive(true)
      if (open || pulledBack) scene.setExperienceOverview(open, skipMotion)
      pulledBack = open

      const pose = open ? miniature() : { x: 0, y: 0, scale: 1, clipPath: fullClip, opacity: 1 }
      const settle = () => {
        if (nextOpen) observe?.('reveal-animation:end', { animated: !skipMotion })
        context.opacity = open ? miniatureNodeOpacity : 0
        scene.setMiniatureContextOpacity(context.opacity)
        transitioning = false
        if (open) {
          scene.setActive(false)
          explorer.inert = false
        } else {
          root.removeAttribute('data-exploring')
          gsap.set(canvas, { clearProps: 'transform,clipPath,opacity' })
          gsap.set(ensemble, { clearProps: 'transform' })
          if (ensemblePanel) ensemblePanel.inert = false
          canvas.inert = captions.inert = false
          scene.setNavigationBlocked(false)
          useExploreLayoutStore.getState().setContextualMap(null)
        }
        onSettled()
      }

      if (skipMotion) {
        if (nextOpen) observe?.('reveal-animation:start', { animated: false })
        gsap.set(canvas, pose)
        gsap.set(ensemble, ensemblePose())
        if (open) placeCaption?.()
        gsap.set(explorer, { autoAlpha: open ? 1 : 0, '--atlas-model-scale': open ? 1 : hiddenModelScale })
        settle()
        return
      }

      const { duration, mapTravelStart, mapTravelDuration, modelEntryDelay, textEntryDuration } = experienceTiming
      const contextFade = .2
      timeline = gsap.timeline({
        onStart: nextOpen && observe ? () => observe('reveal-animation:start', { animated: true }) : undefined,
        onComplete: settle,
      })
        .to(ensemble, { ...ensemblePose(), duration: captionTiming.pin, ease: 'power2.inOut' }, open ? 0 : captionTiming.pinReturnDelay)
        .to(context, {
          opacity: open ? miniatureNodeOpacity : 0, duration: contextFade, ease: 'power2.out',
          onUpdate: () => scene.setMiniatureContextOpacity(context.opacity),
        }, open ? duration * (mapTravelStart + mapTravelDuration) - contextFade : 0)
        .to(canvas, { ...pose, duration: duration * mapTravelDuration, ease: 'power3.inOut' },
          duration * (open ? mapTravelStart : 0.08))
      if (open) {
        const start = duration * mapTravelStart
        timeline.call(() => placeCaption?.(), [], start)
          .to(explorer, { autoAlpha: 1, '--atlas-model-scale': 1, duration: textEntryDuration, ease: 'power2.out' }, start + modelEntryDelay)
      } else timeline.to(explorer, { autoAlpha: 0, '--atlas-model-scale': hiddenModelScale, duration: Math.min(textEntryDuration, duration * .18), ease: 'power2.in' }, 0)

    },
    dispose() {
      preparation?.kill()
      cancelAnimationFrame(resizeFrame)
      timeline?.kill()
      scene.setMiniatureContextOpacity(0)
      gsap.set(ensemble, { clearProps: 'transform' })
      if (ensemblePanel) ensemblePanel.inert = false
      window.removeEventListener('resize', layoutChanged)
      preference.removeEventListener('change', motionChanged)
      useExploreLayoutStore.getState().setContextualMap(null)
    },
  }
}
