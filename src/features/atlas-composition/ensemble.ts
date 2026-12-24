import { currentExcerpt } from '../listening/excerpt'
import { instrumentStemId } from '../listening/playback-plan'
import { ensembleInstrumentIds, type EnsembleEntry } from '../orchestra-map/ensemble/ensemble'

export * from '../orchestra-map/ensemble/ensemble'

export function ensembleStemIds(entries: readonly EnsembleEntry[], excerpt = currentExcerpt) {
  const stems = new Set<string>()
  for (const { group, muted } of entries) {
    if (muted) continue
    for (const instrument of ensembleInstrumentIds(group)) {
      const stem = instrument && instrumentStemId(excerpt, instrument)
      if (stem) stems.add(stem)
    }
  }
  return stems
}
