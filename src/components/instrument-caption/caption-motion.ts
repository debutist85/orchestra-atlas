import { gsap } from 'gsap'
import { useLayoutEffect, type RefObject } from 'react'

export const captionTiming = {
  travel: .64,
  ease: 'power2.inOut',
  pin: .32,
  pinReturnDelay: .045,
  slots: .48,
  breadcrumb: .34,
  icons: .4,
  crossfadeDelay: .06,
} as const

export type CaptionPhase = 'map' | 'preparing' | 'explore'

export function useCaptionMotion(ref: RefObject<HTMLElement | null>, phase: CaptionPhase) {
  const hidePin = phase !== 'map'
  const inspecting = phase === 'explore'
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const values = { '--caption-pin-opacity': hidePin ? 0 : 1 }
    const tween = motion.matches ? gsap.set(element, values)
      : gsap.to(element, { ...values, duration: captionTiming.pin, delay: hidePin ? 0 : captionTiming.pinReturnDelay, ease: captionTiming.ease })
    const reduce = () => { if (motion.matches) tween.progress(1) }
    motion.addEventListener('change', reduce)
    return () => { tween.kill(); motion.removeEventListener('change', reduce) }
  }, [hidePin, ref])

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const value = Number(inspecting)
    const timeline = gsap.timeline({ defaults: { ease: captionTiming.ease } })
      .to(element, { '--caption-slot-shift': -value, duration: captionTiming.slots }, 0)
      .to(element, { '--caption-breadcrumb-mix': value, duration: captionTiming.breadcrumb }, captionTiming.crossfadeDelay)
      .to(element, { '--caption-icon-mix': value, duration: captionTiming.icons }, captionTiming.crossfadeDelay)
    const reduce = () => { if (motion.matches) timeline.progress(1) }
    reduce()
    motion.addEventListener('change', reduce)
    return () => { timeline.kill(); motion.removeEventListener('change', reduce) }
  }, [inspecting, ref])
}
