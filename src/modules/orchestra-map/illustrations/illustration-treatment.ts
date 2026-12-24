import { instrumentCatalog } from '../catalog'
import { orchestraSceneConfig } from '../config'
import { identityFigures } from '../identity-layout'
import { familySections, type NavigationState } from '../navigation/navigation'
import { mapComposition, type CompositionVariant } from '../composition/compositions'

export function mapArtwork(navigation: NavigationState, orientation: CompositionVariant) {
  const art = mapComposition(navigation, orientation)
  const figures = identityFigures(navigation)
  const figure = figures[orientation] ?? figures.landscape ?? figures.portrait
  if (!figure || !art.treatment.visible) return
  const { treatment } = art
  const instrument = navigation.level === 'instrument'
    ? instrumentCatalog.find(group => group.instrument === navigation.instrumentId) : undefined
  const section = navigation.level === 'orchestra' ? undefined : instrument?.sectionId ?? familySections(navigation.familyId)[0]
  const tint = treatment.tint ? {
    color: treatment.source === 'custom' ? String(treatment.color)
      : instrument?.color ?? (section && orchestraSceneConfig.sections[section].color) ?? '#91aebc',
    strength: Number(treatment.strength),
  } : undefined
  return { figure, art, tint }
}

export function artworkTintKey(source: string, tint: { color: string; strength: number }) {
  return JSON.stringify([source.split('/').at(-1), tint.color.toLowerCase(), tint.strength])
}
