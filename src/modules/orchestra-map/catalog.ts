import { familyInstrumentIds } from '../../domain/orchestra'
import { orchestraSceneConfig } from './config'
import { familyIds, familyInstruments, type FamilyId } from './navigation/navigation'
import type { OrchestraInstrument } from './config'

export const instrumentCatalog = familyIds.flatMap(familyId =>
  familyInstruments(orchestraSceneConfig, familyId).map(group => ({ ...group, familyId })),
)
export type FamilySelection = 'none' | 'partial' | 'all'
export function familySelection(id: FamilyId, selected: readonly OrchestraInstrument[]): FamilySelection {
  const ids = familyInstrumentIds(id)
  const count = ids.filter(instrument => selected.includes(instrument)).length
  return count === 0 ? 'none' : count === ids.length ? 'all' : 'partial'
}

export { familyInstrumentIds, highlightedInstrumentIds } from '../../domain/orchestra'

// Average configured colors in OKLab so a family represents each canonical
// instrument equally, regardless of seating or current musical activity.
function oklab(hex: string) {
  const linear = (channel: number) => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
  const r = linear(parseInt(hex.slice(1, 3), 16) / 255)
  const g = linear(parseInt(hex.slice(3, 5), 16) / 255)
  const b = linear(parseInt(hex.slice(5, 7), 16) / 255)
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b)
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b)
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b)
  return [ .2104542553 * l + .793617785 * m - .0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + .4505937099 * s,
    .0259040371 * l + .7827717662 * m - .808675766 * s ] as const
}

export const familyCaptionColors = new Map(familyIds.flatMap(family => {
  const colors = familyInstrumentIds(family).flatMap(id => {
    const member = instrumentCatalog.find(entry => entry.instrument === id)
    return member ? [oklab(member.color ?? orchestraSceneConfig.sections[member.sectionId].color)] : []
  })
  if (!colors.length) return []
  const average = [0, 1, 2].map(channel => colors.reduce((sum, color) => sum + color[channel], 0) / colors.length)
  return [[family, `oklab(${average.join(' ')})`] as const]
}))
