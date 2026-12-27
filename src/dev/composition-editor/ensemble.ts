import type { OrchestraInstrument } from '../../domain/orchestra'
import { currentExcerpt } from '../../modules/audio-engine/resources/excerpt'
import { instrumentStemId } from '../../modules/audio-engine/mixing/playback-plan'

export * from '../../modules/orchestra-map/ensemble/ensemble'

export function ensembleStemIds(selectedInstrumentIds: readonly OrchestraInstrument[], excerpt = currentExcerpt) {
  const stems = new Set<string>()
  for (const instrument of selectedInstrumentIds) {
    const stem = instrumentStemId(excerpt, instrument)
    if (stem) stems.add(stem)
  }
  return stems
}
