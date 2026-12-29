import { familyIds, familyInstrumentIds, instrumentCatalog, type FamilyId, type OrchestraInstrument } from '../../../domain/orchestra'
import { fullOrchestraStemId, leafStemId, type ExcerptDefinition } from '../resources/excerpt'
import type { AudioSelection } from './audio-selection'

export type PlaybackMode = 'orchestra' | 'focus'
export type PlaybackPlan =
  | { mode: 'orchestra'; stemIds: readonly [] }
  | { mode: 'focus'; stemIds: readonly string[] }

export function instrumentStemId(excerpt: ExcerptDefinition, instrument: OrchestraInstrument) {
  const file = excerpt.stems[instrument]
  return file ? leafStemId(file) : undefined
}

export function familyStemId(excerpt: ExcerptDefinition, familyId: FamilyId) {
  const file = excerpt.familyStems[familyId]
  return file ? leafStemId(file) : undefined
}

const recordedFamilyMembers = (excerpt: ExcerptDefinition, family: FamilyId) =>
  familyInstrumentIds(family).filter(id => instrumentStemId(excerpt, id))

export function stemInstrumentCoverage(excerpt: ExcerptDefinition) {
  const coverage = new Map<string, Set<OrchestraInstrument>>()
  const add = (stemId: string, ids: readonly OrchestraInstrument[]) => {
    const instruments = coverage.get(stemId) ?? new Set()
    for (const id of ids) instruments.add(id)
    coverage.set(stemId, instruments)
  }
  const recorded = Object.keys(excerpt.stems) as OrchestraInstrument[]
  for (const id of recorded) {
    const stem = instrumentStemId(excerpt, id)
    if (stem) add(stem, [id])
  }
  for (const family of familyIds) {
    const stem = familyStemId(excerpt, family)
    if (stem) add(stem, recordedFamilyMembers(excerpt, family))
  }
  add(fullOrchestraStemId(excerpt), recorded.filter(id => instrumentStemId(excerpt, id)))
  return coverage
}

// Families that have instruments in the excerpt but no premix. The asset
// scripts refuse to run while any are missing, because focus would
// otherwise fall silent for that family.
export function missingFamilyStems(excerpt: ExcerptDefinition): FamilyId[] {
  return familyIds.filter(familyId => !excerpt.familyStems[familyId]
    && familyInstrumentIds(familyId).some(instrument => excerpt.stems[instrument]))
}

function ensemblePlan(
  ids: readonly OrchestraInstrument[],
  excerpt: ExcerptDefinition,
  playable: (stem: string | undefined) => stem is string,
): PlaybackPlan {
  const selected = new Set(ids)
  const recorded = instrumentCatalog.filter(({ instrument }) => instrumentStemId(excerpt, instrument))
  const includesPremixOnlyFamilies = familyIds.every(family => !excerpt.familyStems[family]
    || recorded.some(group => group.familyId === family)
    || familyInstrumentIds(family).every(id => selected.has(id)))
  if (recorded.length && recorded.every(({ instrument }) => selected.has(instrument))
    && includesPremixOnlyFamilies && playable(fullOrchestraStemId(excerpt))) {
    return { mode: 'orchestra', stemIds: [] }
  }

  const stems = new Set<string>()
  const covered = new Set<string>()
  for (const family of familyIds) {
    const members = familyInstrumentIds(family)
    const premix = familyStemId(excerpt, family)
    const recordedMembers = recordedFamilyMembers(excerpt, family)
    const coveredMembers = recordedMembers.length ? recordedMembers : members
    if (!playable(premix) || !coveredMembers.every(id => selected.has(id))) continue
    const contributions = recordedMembers.map(id => instrumentStemId(excerpt, id)!)
    if (covered.has(premix) || contributions.some(id => covered.has(id))) continue
    stems.add(premix)
    covered.add(premix)
    for (const id of contributions) covered.add(id)
  }
  for (const { instrument } of instrumentCatalog) {
    if (!selected.has(instrument)) continue
    const stem = instrumentStemId(excerpt, instrument)
    if (playable(stem) && !covered.has(stem)) stems.add(stem)
  }
  return { mode: 'focus', stemIds: [...stems].sort() }
}

// A family or instrument focus is exactly one pre-mixed stem, or none.
export function playbackPlan(
  selection: AudioSelection,
  excerpt: ExcerptDefinition,
  available?: ReadonlySet<string> | readonly string[],
): PlaybackPlan {
  if (!selection.selectedInstrumentIds.length || selection.effectiveListeningMode === 'normal') {
    return { mode: 'orchestra', stemIds: [] }
  }
  const allowed = available && new Set(available)
  const playable = (stemId: string | undefined): stemId is string =>
    stemId !== undefined && (!allowed || allowed.has(stemId))
  if (selection.effectiveListeningMode === 'ensemble') {
    return ensemblePlan(selection.selectedInstrumentIds, excerpt, playable)
  }
  const stemId = selection.selectedFamilyId
    ? familyStemId(excerpt, selection.selectedFamilyId)
    : instrumentStemId(excerpt, selection.selectedInstrumentIds[0])
  // No stem to isolate (the instrument/family never appears in this
  // recording, e.g. trombone in Beethoven 7/ii) is not the same as nothing
  // being highlighted — it's a permanent rest. Stay in focus mode with an
  // empty stem list so the background still ducks to the scope's quiet
  // level instead of jumping back to the full, unducked orchestra.
  return { mode: 'focus', stemIds: playable(stemId) ? [stemId] : [] }
}

// Each family and instrument is one pre-mixed file. Speculation follows the
// next navigation step instead of rotating through every manifest stem:
// orchestra view warms the family mixes, a family view warms its instruments,
// and an instrument view warms its family mix plus sibling instruments.
export function speculativeStemIds(
  excerpt: ExcerptDefinition,
  available: readonly string[] | ReadonlySet<string>,
  focusedStemIds: readonly string[],
) {
  const allowed = new Set(available)
  const groups = familyIds.flatMap(familyId => {
    const familyStem = familyStemId(excerpt, familyId)
    if (!familyStem || !allowed.has(familyStem)) return []
    const instruments = familyInstrumentIds(familyId)
      .map(instrument => instrumentStemId(excerpt, instrument))
      .filter((id): id is string => !!id && allowed.has(id))
    return [{ familyStemId: familyStem, instruments }]
  })
  const focused = new Set(focusedStemIds)
  if (!focused.size) return [...new Set(groups.map(group => group.familyStemId))]
  const group = groups.find(candidate =>
    focused.has(candidate.familyStemId) || candidate.instruments.some(id => focused.has(id)))
  if (!group) return []
  const candidates = focused.has(group.familyStemId)
    ? group.instruments
    : [group.familyStemId, ...group.instruments]
  return [...new Set(candidates.filter(id => !focused.has(id)))]
}
