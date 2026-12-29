import { useId, useMemo, type CSSProperties, type ReactNode, type RefCallback } from 'react'
import { ActionIcon } from '../../../components/ActionIcon'
import { TuttiSwitch } from '../../../components/TuttiSwitch'
import type { GroupReference } from '../composition/composition'
import { navigationPath } from '../navigation/navigation-path'
import { groupName, miniatureFor, type EnsembleSnapshot } from './ensemble'
import type { OrchestraInstrument } from '../../../domain/orchestra'
import { EnsembleLayout } from './EnsembleLayout'
import { miniatureHaloStops, miniatureIllumination } from './miniature-illumination'
import './personal-ensemble.css'

export function MiniatureConstellation({ group, attach }: { group: GroupReference; attach?: RefCallback<SVGSVGElement> }) {
  const instance = useId()
  const miniature = miniatureFor(group)
  const layers = useMemo(() => {
    const instruments = new Map<OrchestraInstrument, NonNullable<typeof miniature>['lights']>()
    const gradients = new Map<string, string>()
    for (const light of miniature?.lights ?? []) {
      if (!light.instrument) continue
      const lights = instruments.get(light.instrument) ?? []
      lights.push(light)
      instruments.set(light.instrument, lights)
      if (!gradients.has(light.color)) gradients.set(light.color, instance + '-halo-' + gradients.size)
    }
    return { instruments: [...instruments], gradients }
  }, [miniature, instance])
  if (!miniature) return null
  return (
    <svg ref={attach} className="atlas-ensemble-miniature" viewBox={miniature.viewBox} aria-hidden="true">
      {attach ? <>
        <defs>
          {[...layers.gradients].map(([color, id]) => <radialGradient id={id} key={id}>
            {miniatureHaloStops.map(([offset, opacity]) => <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
          </radialGradient>)}
        </defs>
        {layers.instruments.map(([id, lights]) => <g key={id} data-miniature-halo={id} fillOpacity={0}>
          {lights.map(light => <circle key={light.id} cx={light.x} cy={light.y}
            r={light.radius * miniatureIllumination.haloRadiusScale} fill={`url(#${layers.gradients.get(light.color)})`} />)}
        </g>)}
        {layers.instruments.map(([id, lights]) => <g key={id} data-miniature-core={id}>
          {lights.map(light => <circle key={light.id} cx={light.x} cy={light.y} r={light.radius}
            fill={light.color} data-seat={light.id} data-instrument={light.instrument} style={{ '--miniature-color': light.color } as CSSProperties} />)}
        </g>)}
        {miniature.lights.filter(light => !light.instrument).map(light =>
          <circle key={light.id} cx={light.x} cy={light.y} r={light.radius} fill={light.color} data-seat={light.id} data-instrument={light.instrument} />)}
      </> : miniature.lights.map(light => <circle key={light.id} cx={light.x} cy={light.y} r={light.radius} fill={light.color} data-seat={light.id} data-instrument={light.instrument} />)}
    </svg>
  )
}

export function PersonalEnsemble({ entries, members, exiting, onExplore, onClear, tutti, style, attachMiniature }: {
  entries: EnsembleSnapshot
  members: readonly OrchestraInstrument[]
  exiting: EnsembleSnapshot
  tutti?: ReactNode
  onClear: () => void
  onExplore: (group: GroupReference) => void
  style?: CSSProperties
  attachMiniature?: RefCallback<SVGSVGElement>
}) {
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
      <EnsembleLayout entries={entries} members={members} attachMiniature={attachMiniature}>
        {[...entries, ...departing].map(({ group }, index) => {
          const closing = index >= entries.length
          const name = groupName(group)
          return (
            <li key={navigationPath(group)} data-exiting={closing} inert={closing}>
              <button type="button" data-ensemble-entry={navigationPath(group)} onClick={() => onExplore(group)} aria-label={`Explore ${name}`}>
                <MiniatureConstellation group={group} attach={attachMiniature} />
                <span>{name}</span>
              </button>
            </li>
          )
        })}
      </EnsembleLayout>
    </aside>
  )
}
