import { gsap } from 'gsap'
import { useExploreLayoutStore } from '../../app/layout/explore-layout-store'
import { experienceTiming, exploreLayout } from './miniature-layout'
import type { OrchestraScene } from './rendering/OrchestraScene'

export function bindExploreTransition(
  root: HTMLElement, canvas: HTMLElement, captions: HTMLElement, explorer: HTMLElement, scene: OrchestraScene,
) {
  const preference = matchMedia('(prefers-reduced-motion: reduce)')
  const fullClip = 'inset(0px 0px 0px 0px)'
  let timeline: gsap.core.Timeline | undefined
  let open = false
  let transitioning = false
  let resizeFrame = 0

  const miniature = () => {
    const { left, top, width, height } = root.getBoundingClientRect()
    const style = getComputedStyle(canvas)
    const inset = (edge: string) => Number.parseFloat(style.getPropertyValue(`--map-safe-${edge}`)) || 0
    const layout = exploreLayout({ width, height }, { width, height, top }, scene.overviewBounds({ width, height }), {
      top: inset('top') + 48, right: inset('right') + 16,
      bottom: (Number.parseFloat(style.getPropertyValue('--map-playback-height')) || inset('bottom')) + 16, left: inset('left') + 16,
    })
    useExploreLayoutStore.getState().setContextualMap({
      ...layout.minimap, left: left + layout.minimap.left, top: top + layout.minimap.top,
    })
    return { x: layout.x, y: layout.y, scale: layout.scale, clipPath: layout.clipPath, opacity: 0.72 }
  }

  const layoutChanged = () => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(() => {
      if (transitioning) {
        scene.setExperienceOverview(open, true)
        timeline?.progress(1)
      }
      if (open) gsap.set(canvas, miniature())
    })
  }
  window.addEventListener('resize', layoutChanged)
  const motionChanged = () => { if (preference.matches) layoutChanged() }
  preference.addEventListener('change', motionChanged)

  return {
    transition(nextOpen: boolean, instant: boolean, onSettled: () => void) {
      cancelAnimationFrame(resizeFrame)
      timeline?.kill()
      open = nextOpen
      transitioning = true
      const skipMotion = instant || preference.matches
      if (open) root.setAttribute('data-exploring', '')
      canvas.inert = true
      captions.inert = true
      explorer.inert = true
      scene.setNavigationBlocked(true)
      scene.setActive(true)
      scene.setExperienceOverview(open, skipMotion)

      const pose = open ? miniature() : { x: 0, y: 0, scale: 1, clipPath: fullClip, opacity: 1 }
      const settle = () => {
        transitioning = false
        if (open) {
          scene.setActive(false)
          explorer.inert = false
        } else {
          root.removeAttribute('data-exploring')
          gsap.set(canvas, { clearProps: 'transform,clipPath,opacity' })
          canvas.inert = captions.inert = false
          scene.setNavigationBlocked(false)
          useExploreLayoutStore.getState().setContextualMap(null)
        }
        onSettled()
      }

      if (skipMotion) {
        gsap.set(canvas, pose)
        gsap.set(explorer, { autoAlpha: open ? 1 : 0 })
        settle()
        return
      }

      const { duration, mapTravelStart, mapTravelDuration, textEntryDelay, textEntryDuration } = experienceTiming
      timeline = gsap.timeline({ onComplete: settle })
        .to(canvas, { ...pose, duration: duration * mapTravelDuration, ease: 'power3.inOut' },
          duration * (open ? mapTravelStart : 0.08))
        .to(explorer, { autoAlpha: open ? 1 : 0, duration: open ? textEntryDuration : duration * 0.18,
          ease: open ? 'power2.out' : 'power2.in' }, open ? textEntryDelay : 0)
    },
    dispose() {
      cancelAnimationFrame(resizeFrame)
      timeline?.kill()
      window.removeEventListener('resize', layoutChanged)
      preference.removeEventListener('change', motionChanged)
      useExploreLayoutStore.getState().setContextualMap(null)
    },
  }
}
