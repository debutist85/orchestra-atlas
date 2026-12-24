import { gsap } from 'gsap'
import type { NavigationState } from '../navigation/navigation'

export const navigationTiming = {
  duration: 0.85, travelStart: 0.05, travelDuration: 0.76, travelEase: 'power2.inOut',
  swap: 0.81, incomingResolve: 0.36, incomingDuration: 0.4,
  controlsResolve: 0.83,
  parallaxFraction: 0.012,
} as const
// How far a departing caption's letter spacing opens (em of its font size)
// as it fades; an arriving caption contracts from the same amount.
export const identityTrackingExpansionEm = 0.18
const depth = { orchestra: 0, family: 1, instrument: 2 }
export function motionDirection(from: NavigationState, to: NavigationState) {
  return depth[to.level] < depth[from.level] ? 'withdraw' : 'approach'
}
type Point = { x: number; y: number; z: number }
export type MotionUI = {
  labels: HTMLElement; identity: HTMLElement; actions: HTMLElement
  resolve: (state: NavigationState) => void
  settled: () => void
}

export type MotionValue = { target: object; values: Record<string, number>; focused: boolean }
type Travel = {
  from: NavigationState; to: NavigationState
  camera: Point; center: Point; destination: Point; destinationCenter: Point
  values: MotionValue[]; reduced: boolean; update: (fromTicker?: boolean) => void
  planar?: boolean
  cameraDuration?: number
  departingLabel?: HTMLElement
  handoff?: () => void
  settled?: () => void
  onTravelProgress?: (progress: number) => void
}

const identityControlSelector = 'button.contextual-back, [data-map-actions] button'

// Discrete navigation only. Camera and navigation emphasis are presentation
// values; no timeline writes to either Zustand store or musical activity.
export class NavigationMotion {
  #context = gsap.context(() => {})
  #timeline: gsap.core.Timeline | undefined
  #ui: MotionUI | undefined
  #finish: (() => void) | undefined

  bind(ui: MotionUI) { this.#ui = ui }

  travel(request: Travel) {
    this.#timeline?.kill()
    // Drop the old context without reverting: interrupted travel starts exactly
    // where it was rendered. Only the live transition needs lifecycle tracking.
    this.#context.kill(false)
    this.#context = gsap.context(() => {})
    const ui = this.#ui
    if (ui) {
      ui.identity.dataset.traveling = 'true'
      for (const button of ui.identity.querySelectorAll<HTMLButtonElement>(identityControlSelector)) button.disabled = true
    }
    const heading = ui?.identity.querySelector('h1')
    const outgoingIdentity = ui?.identity.parentElement?.querySelector<HTMLElement>('.map-context--outgoing')
    const outgoingHeading = outgoingIdentity?.querySelector<HTMLElement>('.map-identity-departing')
    // Read the resting CSS after clearing any interrupted transition override.
    heading?.style.removeProperty('--identity-tracking')
    heading?.removeAttribute('data-tracking-single-line')
    const headingStyle = heading ? getComputedStyle(heading) : undefined
    const restingTrackingPx = Number.parseFloat(headingStyle?.letterSpacing ?? '0') || 0
    // Resolve the original 0.18em expansion against the incoming font size.
    // A numeric tween avoids switching CSS units while the heading contracts.
    const expandedTrackingPx = restingTrackingPx + (Number.parseFloat(headingStyle?.fontSize ?? '0') || 0) * identityTrackingExpansionEm
    outgoingHeading?.style.removeProperty('--identity-tracking')
    outgoingHeading?.removeAttribute('data-tracking-single-line')
    const outgoingStyle = outgoingHeading ? getComputedStyle(outgoingHeading) : undefined
    const outgoingRestingTrackingPx = Number.parseFloat(outgoingStyle?.letterSpacing ?? '0') || 0
    const outgoingExpandedTrackingPx = outgoingRestingTrackingPx + (Number.parseFloat(outgoingStyle?.fontSize ?? '0') || 0) * identityTrackingExpansionEm
    if (ui) { ui.labels.inert = true; ui.actions.inert = true }
    let resolved = false
    const resolve = () => {
      if (!resolved) {
        resolved = true
        request.handoff?.()
        ui?.resolve(request.to)
      }
    }
    const restore = () => {
      if (ui) {
        ui.labels.inert = false
        ui.actions.inert = false
        gsap.set([ui.labels, ui.identity, ui.actions], { opacity: 1 })
        if (outgoingIdentity) gsap.set(outgoingIdentity, { opacity: 0 })
        gsap.set(ui.actions, { y: 0 })
        heading?.style.removeProperty('--identity-tracking')
        outgoingHeading?.style.removeProperty('--identity-tracking')
        heading?.removeAttribute('data-tracking-single-line')
        outgoingHeading?.removeAttribute('data-tracking-single-line')
        delete ui.identity.dataset.traveling
        for (const button of ui.identity.querySelectorAll<HTMLButtonElement>(identityControlSelector)) button.disabled = false
        for (const button of ui.labels.querySelectorAll<HTMLElement>('[data-target]')) button.style.removeProperty('opacity')
      }
    }
    this.#finish = () => {
      this.#timeline?.kill()
      Object.assign(request.camera, request.destination)
      Object.assign(request.center, request.destinationCenter)
      request.values.forEach(value => Object.assign(value.target, value.values))
      resolve()
      restore()
      request.onTravelProgress?.(1)
      request.update()
      ui?.settled()
      this.#finish = undefined
      request.settled?.()
    }
    if (request.reduced) { this.#finish(); return }
    // Tracking can expand beyond the measured slot. Keep resting single-line
    // titles on that line for the duration of the animation.
    if (heading && heading.offsetHeight <= Math.ceil(Number.parseFloat(headingStyle?.lineHeight ?? ''))) {
      heading.dataset.trackingSingleLine = 'true'
    }
    if (outgoingHeading && outgoingHeading.offsetHeight <= Math.ceil(Number.parseFloat(outgoingStyle?.lineHeight ?? ''))) {
      outgoingHeading.dataset.trackingSingleLine = 'true'
    }

    const pose = { ...request.camera, progress: 0 }
    // Copy coordinates explicitly: Three.Vector3 properties are enumerable but
    // the controller also accepts plain objects for mechanical tests.
    const cameraStart = { x: request.camera.x, y: request.camera.y, z: request.camera.z }
    Object.assign(pose, cameraStart)
    const cameraDuration = request.cameraDuration ?? navigationTiming.travelDuration
    const swap = navigationTiming.travelStart + cameraDuration
    const direction = motionDirection(request.from, request.to)
    const drift = Math.abs(request.camera.z - request.destination.z) * navigationTiming.parallaxFraction
      * (request.planar ? 0 : 1) * (direction === 'approach' ? 1 : -1)
    this.#context.add(() => {
      const timeline = gsap.timeline({
        onUpdate: () => {
          request.camera.x = pose.x + Math.sin(pose.progress * Math.PI) * drift
          request.camera.y = pose.y
          request.camera.z = pose.z
          request.onTravelProgress?.(pose.progress)
          request.update(true)
        },
        onComplete: () => {
          resolve()
          restore()
          ui?.settled()
          this.#finish = undefined
          request.settled?.()
        },
      })
      this.#timeline = timeline
      if (ui) {
        const incoming = [...ui.labels.querySelectorAll<HTMLElement>('[data-incoming]')]
        const outgoing = request.departingLabel
          ? [request.departingLabel]
          : [...ui.labels.querySelectorAll<HTMLElement>('[data-target]:not([data-incoming])')]
        if (outgoing.length) timeline.to(outgoing, { opacity: 0, duration: navigationTiming.travelDuration, ease: navigationTiming.travelEase }, navigationTiming.travelStart)
        if (incoming.length) {
          gsap.set(incoming, { opacity: 0 })
          timeline.to(incoming, { opacity: 1, duration: navigationTiming.incomingDuration, ease: 'power2.out' }, navigationTiming.incomingResolve)
        }
        timeline.fromTo(ui.identity, { opacity: 0 }, {
          opacity: 1, duration: cameraDuration, ease: navigationTiming.travelEase,
        }, navigationTiming.travelStart)
        if (outgoingIdentity) timeline.fromTo(outgoingIdentity, { opacity: 1 }, {
          opacity: 0, duration: cameraDuration, ease: navigationTiming.travelEase,
        }, navigationTiming.travelStart)
        if (heading) {
          const tracking = { px: expandedTrackingPx }
          heading.style.setProperty('--identity-tracking', `${tracking.px}px`)
          timeline.to(tracking, {
            px: restingTrackingPx,
            duration: cameraDuration,
            ease: navigationTiming.travelEase,
            onUpdate: () => { heading.style.setProperty('--identity-tracking', `${tracking.px}px`) },
          }, navigationTiming.travelStart)
        }
        if (outgoingHeading) {
          const tracking = { px: outgoingRestingTrackingPx }
          outgoingHeading.style.setProperty('--identity-tracking', `${tracking.px}px`)
          timeline.to(tracking, {
            px: outgoingExpandedTrackingPx,
            duration: cameraDuration,
            ease: navigationTiming.travelEase,
            onUpdate: () => { outgoingHeading.style.setProperty('--identity-tracking', `${tracking.px}px`) },
          }, navigationTiming.travelStart)
        }
        timeline.to(ui.actions, { opacity: 0, y: 5, duration: 0.12 }, 0)
      }
      timeline.call(resolve, [], swap)
      timeline.to(pose, { ...request.destination, progress: 1, duration: cameraDuration, ease: navigationTiming.travelEase }, navigationTiming.travelStart)
      timeline.to(request.center, { ...request.destinationCenter, duration: cameraDuration, ease: navigationTiming.travelEase }, navigationTiming.travelStart)
      for (const value of request.values) {
        // Standalone focus is applied before travel. In the composed layout,
        // both highlights and dimming interpolate while the camera moves.
        if (value.focused && !request.planar) continue
        timeline.to(value.target, {
          ...value.values,
          duration: request.planar ? 0.32 : navigationTiming.travelDuration,
          ease: navigationTiming.travelEase,
        }, navigationTiming.travelStart)
      }
      if (ui) {
        timeline.to(ui.actions, { opacity: 1, y: 0, duration: 0.2 }, swap + 0.02)
      }
    })
  }

  get traveling() { return this.#finish !== undefined }

  finish() { this.#finish?.() }
  dispose() {
    this.#finish = undefined
    this.#timeline?.kill()
    this.#context.revert()
    if (this.#ui) {
      this.#ui.labels.inert = false
      this.#ui.actions.inert = false
      for (const element of [this.#ui.labels, this.#ui.identity, this.#ui.actions]) element?.style.removeProperty('opacity')
      this.#ui.actions.style.removeProperty('transform')
      const heading = this.#ui.identity.querySelector('h1')
      heading?.style.removeProperty('--identity-tracking')
      heading?.removeAttribute('data-tracking-single-line')
      const outgoing = this.#ui.identity.parentElement?.querySelector<HTMLElement>('.map-context--outgoing')
      outgoing?.style.removeProperty('opacity')
      const outgoingHeading = outgoing?.querySelector<HTMLElement>('.map-identity-departing')
      outgoingHeading?.style.removeProperty('--identity-tracking')
      outgoingHeading?.removeAttribute('data-tracking-single-line')
      delete this.#ui.identity.dataset.traveling
      for (const button of this.#ui.identity.querySelectorAll<HTMLButtonElement>(identityControlSelector)) button.disabled = false
    }
  }
}
