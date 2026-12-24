import type { OrchestraSceneConfig } from '../config'
import type { OrchestraPosition } from '../rendering/seating'

// A node's own display color before lighting and idle pulsing: its color
// band, else its instrument's, else its section's. Also what the invitation
// and the SVG miniature draw it in.
export function nodeBaseColor(node: Pick<OrchestraPosition, 'id' | 'sectionId'>, config: OrchestraSceneConfig) {
  const groups = config.instrumentGroups[node.sectionId]
  const group = groups?.find(item => item.nodeIds.includes(node.id))
  const band = group?.colorBands?.find(item => item.nodeIds.includes(node.id))
  return band?.color ?? group?.color ?? config.sections[node.sectionId].color
}
