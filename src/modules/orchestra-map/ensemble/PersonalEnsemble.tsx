import type { CSSProperties, ReactNode } from 'react'
import { ActionIcon } from '../../../components/ActionIcon'
import { TuttiSwitch } from '../../../components/TuttiSwitch'
import type { GroupReference } from '../composition/composition'
import { navigationPath } from '../navigation/navigation-path'
import { groupName, miniatureFor, type EnsembleSnapshot } from './ensemble'
import type { OrchestraInstrument } from '../../../domain/orchestra'
import { useEnsembleReveal } from './use-ensemble-reveal'
import './personal-ensemble.css'

export function MiniatureConstellation({ group }: { group: GroupReference }) {
  const miniature = miniatureFor(group)
  if (!miniature) return null
  return (
    <svg viewBox={miniature.viewBox} aria-hidden="true">
      {miniature.lights.map(light => <circle key={light.id} cx={light.x} cy={light.y} r={light.radius} fill={light.color} />)}
    </svg>
  )
}

export function PersonalEnsemble({ entries, members, exiting, onExplore, onClear, tutti, style }: {
  entries: EnsembleSnapshot
  members: readonly OrchestraInstrument[]
  exiting: EnsembleSnapshot
  tutti?: ReactNode
  onClear: () => void
  onExplore: (group: GroupReference) => void
  style?: CSSProperties
}) {
  const list = useEnsembleReveal(entries, members)
  const departing = exiting.filter(({ group }) => !entries.some(({ group: active }) =>
    active.familyId === group.familyId &&
    (active.level === 'family' || group.level === 'family' || active.instrumentId === group.instrumentId)))
  return (
    <aside className="atlas-ensemble" style={style} aria-label="Personal ensemble">
      <div className="atlas-ensemble-controls">
        {tutti ?? <TuttiSwitch />}
        <button type="button" aria-label="Remove all pinned groups" disabled={!members.length} onClick={onClear}>
          <ActionIcon media="circle-dashed" />
          <span>Clear</span>
        </button>
      </div>
      <ul ref={list} className="atlas-ensemble-list">
        {[...entries, ...departing].map(({ group }, index) => {
          const closing = index >= entries.length
          const name = groupName(group)
          return (
            <li key={navigationPath(group)} data-exiting={closing} inert={closing}>
              <button type="button" data-ensemble-entry={navigationPath(group)} onClick={() => onExplore(group)} aria-label={`Explore ${name}`}>
                <MiniatureConstellation group={group} />
                <span>{name}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
