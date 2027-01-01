import { createStore } from 'zustand/vanilla'

type AnatomyStore = {
  selectedPartId: string | null
  performanceOpen: boolean
  selectAnatomyPart: (partId: string) => void
  openPerformance: () => void
  closePerformance: () => void
  returnToInstrument: () => void
}

export const createAnatomyStore = () => createStore<AnatomyStore>((set, get) => ({
  selectedPartId: null,
  performanceOpen: false,
  selectAnatomyPart: partId => set({ selectedPartId: partId, performanceOpen: false }),
  openPerformance: () => {
    if (!get().selectedPartId) set({ performanceOpen: true })
  },
  closePerformance: () => {
    if (get().performanceOpen) set({ performanceOpen: false })
  },
  returnToInstrument: () => set({ selectedPartId: null, performanceOpen: false }),
}))
