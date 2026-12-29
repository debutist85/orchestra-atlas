import type { OrchestraInstrument, FamilyId } from '../../../domain/orchestra'
import { mediaUrl } from '../../../shared/utilities/media-url'

export type RecordingMetadata = {
  composer: string
  workTitle: string
  key?: string
  catalogueNumber?: string
  movementNumber?: number
  movementTitle?: string
  displayTitle: string
}

export type ExcerptDefinition = {
  id: string
  title: string
  metadata: RecordingMetadata
  stemDirectory: string
  opusDirectory?: string
  chunkDirectory?: string
  fullOrchestraFile?: string
  activityUrl: string
  localActivityUrl?: string
  gainActivityUrl?: string
  visualActivityUrl?: string
  activityOutput: string
  // One pre-mixed master per instrument and per family. Every family with
  // instruments here needs its own premix for navigation focus (see missingFamilyStems).
  stems: Partial<Record<OrchestraInstrument, string>>
  familyStems: Partial<Record<FamilyId, string>>
}

export function publicAssetUrl(directory: string, fileName: string) {
  return mediaUrl(`${directory}/${fileName}`)
}

export function leafStemId(fileName: string) {
  return fileName.replace(/\.wav$/i, '')
}

// The full mix is chunked and scheduled like any other stem.
export function fullOrchestraStemId(excerpt: ExcerptDefinition) {
  return leafStemId(excerpt.fullOrchestraFile ?? 'full-orchestra.wav')
}

// File names follow the stems on disk; do not infer rights.
export const excerptCatalog: Record<string, ExcerptDefinition> = {
  'beethoven-7th-2nd': {
    id: 'beethoven-7th-2nd',
    title: 'Beethoven 7 II',
    metadata: {
      composer: 'Ludwig van Beethoven',
      workTitle: 'Symphony No. 7',
      key: 'A major',
      catalogueNumber: 'Op. 92',
      movementNumber: 2,
      movementTitle: 'Allegretto',
      displayTitle: 'Ludwig van Beethoven · Symphony No. 7 in A major, Op. 92 · II. Allegretto',
    },
    stemDirectory: import.meta.env?.PROD ? '' : 'public/audio/beethoven-7th-2nd/stems/raw',
    opusDirectory: import.meta.env?.PROD ? undefined : 'public/audio/beethoven-7th-2nd/stems/opus',
    chunkDirectory: 'public/audio/beethoven-7th-2nd/stems/chunks',
    fullOrchestraFile: 'full_orchestra.wav',
    activityUrl: 'audio/beethoven-7th-2nd/activity/beethoven-7th-2nd.json',
    activityOutput: 'public/audio/beethoven-7th-2nd/activity/beethoven-7th-2nd.json',
    localActivityUrl: import.meta.env?.PROD ? undefined : 'audio/beethoven-7th-2nd/activity/beethoven-7th-2nd_legacy.json',
    gainActivityUrl: 'audio/beethoven-7th-2nd/activity/beethoven-7th-2nd.gain.runtime.json',
    visualActivityUrl: 'audio/beethoven-7th-2nd/activity/beethoven-7th-2nd.runtime.json',
    stems: {
      flute: 'flute.wav',
      oboe: 'oboe.wav',
      clarinet: 'clarinet.wav',
      bassoon: 'bassoon.wav',
      horn: 'horn.wav',
      trumpet: 'trumpet.wav',
      violin: 'violin.wav',
      viola: 'viola.wav',
      cello: 'cello.wav',
      doubleBass: 'contrabass.wav',
      timpani: 'timpani.wav',
    },
    familyStems: {
      strings: 'strings.wav',
      woodwinds: 'woodwinds.wav',
      brass: 'brass.wav',
      percussion: 'timpani.wav',
    },
  },
}

export const currentExcerptId = 'beethoven-7th-2nd'
export const currentExcerpt = excerptCatalog[currentExcerptId]

export function excerptById(id: string): ExcerptDefinition | undefined {
  return excerptCatalog[id]
}

export function hasRecordedStem(id: OrchestraInstrument) {
  return Boolean(currentExcerpt.stems[id])
}
