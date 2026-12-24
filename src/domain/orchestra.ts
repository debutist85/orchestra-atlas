export type OrchestraInstrument =
  | "violin"
  | "violin1"
  | "violin2"
  | "viola"
  | "cello"
  | "doubleBass"
  | "flute"
  | "oboe"
  | "clarinet"
  | "bassoon"
  | "horn"
  | "trumpet"
  | "trombone"
  | "tuba"
  | "percussion"
  | "timpani"
  | "pitchedPercussion"
  | "unpitchedPercussion"
  | "harp"
  | "piano"
  | "keyboard";
export const familyNames = {
  strings: 'Strings',
  woodwinds: 'Woodwinds',
  brass: 'Brass',
  percussion: 'Percussions',
  other: 'Other',
} as const

export type FamilyId = keyof typeof familyNames
export const familyIds = Object.keys(familyNames) as FamilyId[]
export type NavigationState =
  | { level: 'orchestra' }
  | { level: 'family'; familyId: FamilyId }
  | { level: 'instrument'; familyId: FamilyId; instrumentId: OrchestraInstrument }

const instrumentsByFamily = {
  strings: {
    violin: 'Violin',
    viola: 'Viola',
    cello: 'Cello',
    doubleBass: 'Contrabass',
  },
  woodwinds: {
    flute: 'Flute',
    oboe: 'Oboe',
    clarinet: 'Clarinet',
    bassoon: 'Bassoon',
  },
  brass: {
    horn: 'Horn',
    trumpet: 'Trumpet',
    trombone: 'Trombone',
    tuba: 'Tuba',
  },
  percussion: {
    pitchedPercussion: 'Pitched percussions',
    unpitchedPercussion: 'Unpitched percussions',
    timpani: 'Timpani',
  },
  other: {
    piano: 'Piano',
    harp: 'Harp',
  },
} satisfies Record<FamilyId, Partial<Record<OrchestraInstrument, string>>>

export const instrumentCatalog = familyIds.flatMap(familyId =>
  Object.entries(instrumentsByFamily[familyId]).map(([instrument, name]) =>
    ({ instrument: instrument as OrchestraInstrument, name, familyId })),
)

export const instrumentMetadata = (id: OrchestraInstrument) => instrumentCatalog.find(entry => entry.instrument === id)
export const familyInstrumentIds = (id: FamilyId) => instrumentCatalog.filter(entry => entry.familyId === id).map(entry => entry.instrument)

export type CssPixelRect = { left: number; top: number; width: number; height: number }

export function back(state: NavigationState): NavigationState {
  return state.level === 'instrument' ? { level: 'family', familyId: state.familyId } : { level: 'orchestra' }
}

export function sameNavigation(a: NavigationState, b: NavigationState): boolean {
  if (a.level !== b.level) return false
  if (a.level === 'orchestra') return true
  if (a.level === 'family') return b.level === 'family' && a.familyId === b.familyId
  return b.level === 'instrument' && a.familyId === b.familyId && a.instrumentId === b.instrumentId
}

// Channels that stay at full level. Empty means the whole orchestra is even.
export function highlightedInstrumentIds(navigation: NavigationState): OrchestraInstrument[] {
  if (navigation.level === 'orchestra') return []
  if (navigation.level === 'family') return familyInstrumentIds(navigation.familyId)
  return [navigation.instrumentId]
}
