import type { OrchestraInstrument } from '../../../domain/orchestra'
import { advanceBrightnessEnvelope, brightnessSignal } from '../activity-visualization/brightness-envelope'
import { liquidOrbConfig } from '../activity-visualization/config'
import type { MapActivityFrame } from '../rendering/OrchestraScene'

export const miniatureIllumination = {
  haloRadiusScale: 2.2,
  maxHaloOpacity: .88,
  maxCoreTint: .72,
  updatesPerSecond: 30,
}

export const miniatureHaloStops = [[0, 1], [.48, .72], [1, 0]] as const

function paint(core: SVGGElement, halo: SVGGElement, tint: number, opacity: number) {
  core.style.setProperty('--miniature-tint', tint + '%')
  halo.setAttribute('fill-opacity', String(opacity / 100))
}

export function paintMiniatureIntensity(core: SVGGElement, halo: SVGGElement, intensity: number) {
  paint(core, halo, coreTint(intensity), haloOpacity(intensity))
}

const coreTint = (level: number) => Math.round(100 * miniatureIllumination.maxCoreTint * level ** liquidOrbConfig.filled.coreResponse)
const haloOpacity = (level: number) => Math.round(100 * miniatureIllumination.maxHaloOpacity * level ** liquidOrbConfig.filled.bloomResponse)

export function createMiniatureIllumination() {
  type Target = { core: SVGGElement; halo: SVGGElement }
  type Track = {
    targets: Set<Target>
    intensity: number
    pulse: number
    tint: number
    opacity: number
    fresh: boolean
  }
  const tracks = new Map<OrchestraInstrument, Track>()
  let visible = true
  let epoch: number | undefined
  let lastWrite = -Infinity
  let settledAtRest = true

  return {
    attach(svg: SVGSVGElement) {
      const owned: { id: OrchestraInstrument; track: Track; target: Target }[] = []
      const halos = svg.querySelectorAll<SVGGElement>('[data-miniature-halo]')
      svg.querySelectorAll<SVGGElement>('[data-miniature-core]').forEach((core, index) => {
        const id = core.dataset.miniatureCore as OrchestraInstrument
        let track = tracks.get(id)
        if (!track) {
          track = { targets: new Set(), intensity: 0, pulse: 0, tint: 0, opacity: 0, fresh: true }
          tracks.set(id, track)
        }
        const target = { core, halo: halos[index] }
        track.targets.add(target)
        owned.push({ id, track, target })
        if (track.tint || track.opacity) paint(core, target.halo, track.tint, track.opacity)
      })
      return () => {
        for (const { id, track, target } of owned) {
          track.targets.delete(target)
          // React detaches the old representation before mounting its replacement.
          if (!track.targets.size) queueMicrotask(() => {
            if (!track.targets.size && tracks.get(id) === track) tracks.delete(id)
          })
        }
      }
    },
    setVisible(value: boolean) {
      visible = value
      if (!visible) {
        for (const track of tracks.values()) track.fresh = true
        settledAtRest = false
      }
    },
    present(frame: MapActivityFrame, time: number, delta: number, reducedMotion: boolean) {
      const resting = !frame.playing || reducedMotion
      if (!visible || !tracks.size || (resting && settledAtRest)) return false
      const reset = epoch !== frame.epoch
      epoch = frame.epoch
      const due = time - lastWrite >= 1000 / miniatureIllumination.updatesPerSecond
      const response = liquidOrbConfig.brightnessResponse
      let wrote = false
      let decaying = false
      for (const [id, track] of tracks) {
        if (!track.targets.size) continue
        const sample = frame.playing && !reducedMotion ? frame.activity.get(id) : undefined
        const target = sample?.active ? sample.intensity : 0
        const attack = sample?.active ? sample.attack ?? 0 : 0
        const fresh = track.fresh
        if (fresh || reducedMotion) {
          track.intensity = target
          track.pulse = attack
          track.fresh = false
        } else {
          if (reset) track.intensity = track.pulse = 0
          advanceBrightnessEnvelope(track, target, attack, delta, response)
        }
        const level = brightnessSignal(track, response)
        const tint = coreTint(level)
        const opacity = haloOpacity(level)
        const dirty = tint !== track.tint || opacity !== track.opacity
        if (dirty && (due || fresh || reset || reducedMotion)) {
          for (const { core, halo } of track.targets) {
            if (tint !== track.tint) core.style.setProperty('--miniature-tint', tint + '%')
            if (opacity !== track.opacity) halo.setAttribute('fill-opacity', String(opacity / 100))
          }
          track.tint = tint
          track.opacity = opacity
          wrote = true
        }
        decaying ||= resting && (dirty || tint > 0 || opacity > 0)
      }
      if (wrote) lastWrite = time
      settledAtRest = resting && !decaying
      return decaying
    },
  }
}
