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
  type Track = {
    id: OrchestraInstrument
    core: SVGGElement
    halo: SVGGElement
    intensity: number
    pulse: number
    tint: number
    opacity: number
    fresh: boolean
  }
  const tracks = new Set<Track>()
  let visible = true
  let epoch: number | undefined
  let lastWrite = -Infinity
  let settledAtRest = true

  return {
    attach(svg: SVGSVGElement) {
      const owned: Track[] = []
      const halos = svg.querySelectorAll<SVGGElement>('[data-miniature-halo]')
      svg.querySelectorAll<SVGGElement>('[data-miniature-core]').forEach((core, index) => {
        const id = core.dataset.miniatureCore as OrchestraInstrument
        const track = { id, core, halo: halos[index], intensity: 0, pulse: 0, tint: 0, opacity: 0, fresh: true }
        tracks.add(track)
        owned.push(track)
      })
      return () => { for (const track of owned) tracks.delete(track) }
    },
    setVisible(value: boolean) {
      visible = value
      if (!visible) {
        for (const track of tracks) track.fresh = true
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
      for (const track of tracks) {
        const sample = frame.playing && !reducedMotion ? frame.activity.get(track.id) : undefined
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
          if (tint !== track.tint) track.core.style.setProperty('--miniature-tint', tint + '%')
          if (opacity !== track.opacity) track.halo.setAttribute('fill-opacity', String(opacity / 100))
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
