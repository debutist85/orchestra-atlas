import { create } from 'zustand'

import { beginModelObservation, finishModelObservation } from '../../shared/utilities/model-observation'
import { canExplore, instrumentExperience } from '../../modules/instrument-inspector/content/explorable-instruments'
import { useNavigationStore } from '../../modules/orchestra-map/navigation/navigation-store'

export type ExperienceMode = 'map' | 'explore'

type ExperienceStore = {
  experienceMode: ExperienceMode
  // True once the map-to-Explore transition has settled (the instrument has
  // finished entering); false during either transition and on the map.
  exploreSettled: boolean
  exploreCaptionReady: boolean
  setExploreSettled: (settled: boolean) => void
  enterExplore: () => boolean
  exitExplore: () => void
}

export const useExperienceStore = create<ExperienceStore>((set, get) => ({
  experienceMode: 'map',
  exploreSettled: false,
  exploreCaptionReady: false,
  setExploreSettled: settled => set({ exploreSettled: settled }),
  enterExplore: () => {
    const navigation = useNavigationStore.getState().navigation
    if (!canExplore(navigation)) return false
    if (typeof window !== 'undefined' && window.__atlasModelObserver && get().experienceMode !== 'explore') {
      const experience = instrumentExperience(navigation)
      if (experience) beginModelObservation(experience.instrumentId, experience.modelUrl)
    }
    set({ experienceMode: 'explore', exploreCaptionReady: false })
    return true
  },
  exitExplore: () => {
    finishModelObservation()
    set({ experienceMode: 'map', exploreSettled: false, exploreCaptionReady: false })
  },
}))
