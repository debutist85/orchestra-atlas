import { mediaUrl } from '../../lib/media-url'
import { usePlaybackStore } from '../../store/playback-store'
import { sampleBrightnessActivity } from '../liquid-orb/brightness-response'
import { liquidOrbConfig } from '../liquid-orb/config'
import { fetchActivityProfile, type ActivityProfile } from '../listening/activity-profile'
import { currentExcerpt } from '../listening/excerpt'
import { listeningEngine } from '../listening/listening-engine'
import type { OrchestraInstrument } from '../orchestra-map/config'
import type { OrchestraScene } from '../orchestra-map/three/OrchestraScene'
import type { AudibleActivity } from '../orchestra-map/three/audio-highlight'

export function connectMapActivity(scene: OrchestraScene) {
  const controller = new AbortController()
  let visualProfile: ActivityProfile | null = null
  const path = currentExcerpt.visualActivityUrl ?? currentExcerpt.activityOutput.replace(/\.json$/, '.revised.json')
  void fetchActivityProfile(mediaUrl(path), controller.signal).then(profile => {
    if (profile.excerptId !== currentExcerpt.id) return
    visualProfile = profile
    scene.refreshActivity()
  }).catch(() => {
    // The engine's loaded profile remains available if the visual profile fails.
  })
  const activity = new Map<OrchestraInstrument, AudibleActivity>()
  let lastProfile: ActivityProfile | null = null
  let instruments: OrchestraInstrument[] = []
  scene.setActivitySource(() => {
    const profile = visualProfile ?? listeningEngine.activityProfile()
    if (profile !== lastProfile) {
      lastProfile = profile
      instruments = Object.keys(profile?.instruments ?? {}) as OrchestraInstrument[]
      activity.clear()
    }
    const position = listeningEngine.activityPosition()
    const { status, epoch } = usePlaybackStore.getState()
    const playing = status === 'playing'
    for (const instrument of instruments) {
      const signal = sampleBrightnessActivity(profile, instrument, position, playing, liquidOrbConfig.brightnessResponse)
      activity.set(instrument, { ...signal, active: signal.intensity > 0 })
    }
    return { activity, position, playing, epoch }
  })
  const unsubscribe = usePlaybackStore.subscribe((next, previous) => {
    if (next.status !== previous.status || next.epoch !== previous.epoch) scene.refreshActivity()
  })
  return () => { controller.abort(); unsubscribe(); scene.setActivitySource(null) }
}
