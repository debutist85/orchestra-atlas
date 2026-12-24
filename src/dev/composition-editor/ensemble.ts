import { currentExcerpt } from '../../modules/audio-engine/resources/excerpt'
import { instrumentStemId } from '../../modules/audio-engine/mixing/playback-plan'
import { ensembleInstrumentIds, type EnsembleEntry } from '../../modules/orchestra-map/ensemble/ensemble'

export * from '../../modules/orchestra-map/ensemble/ensemble'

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
