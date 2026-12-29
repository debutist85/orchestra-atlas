import { Component, createRef, type ReactNode, type RefCallback } from 'react'
import type { OrchestraInstrument } from '../../../domain/orchestra'
import { navigationPath } from '../navigation/navigation-path'
import type { EnsembleSnapshot } from './ensemble'
import { familyChanges } from './ensemble-family-motion'
import { observeEnsembleOverflow } from './ensemble-overflow'
import { captureEnsembleLayout, createEnsembleLayoutCoordinator, revealDestination, type EnsembleLayout as Layout } from './ensemble-layout'

type Props = {
  entries: EnsembleSnapshot
  members: readonly OrchestraInstrument[]
  children: ReactNode
  attachMiniature?: RefCallback<SVGSVGElement>
}
type Snapshot = ReturnType<ReturnType<typeof createEnsembleLayoutCoordinator>['interruption']> & {
  before: Layout
  outgoing: ReadonlySet<string>
  incoming: ReadonlySet<string>
}

export class EnsembleLayout extends Component<Props, Record<string, never>, Snapshot | null> {
  private readonly list = createRef<HTMLUListElement>()
  private readonly edges = createRef<HTMLDivElement>()
  private readonly coordinator = createEnsembleLayoutCoordinator(() => this.overflow?.refresh())
  private overflow?: ReturnType<typeof observeEnsembleOverflow>

  componentDidMount() {
    this.overflow = observeEnsembleOverflow(this.list.current!, this.edges.current!)
  }

  getSnapshotBeforeUpdate(previous: Props) {
    const list = this.list.current
    if (!list || previous.members === this.props.members) return null
    const paths = (entries: EnsembleSnapshot) => entries.map(({ group }) => navigationPath(group))
    const { outgoing, incoming } = familyChanges(paths(previous.entries), paths(this.props.entries))
    const interruption = this.coordinator.interruption(!this.props.members.length)
    const before = captureEnsembleLayout(list, matchMedia('(prefers-reduced-motion: reduce)').matches ? new Set() : outgoing)
    this.coordinator.settle()
    return { before, outgoing, incoming, ...interruption }
  }

  componentDidUpdate(previous: Props, _state: Record<string, never>, snapshot: Snapshot | null) {
    const list = this.list.current
    if (!list || !snapshot) return
    const { entries, members, attachMiniature } = this.props
    const { before, outgoing, incoming, previousMotion, previousLayer, previousPaths } = snapshot
    const after = captureEnsembleLayout(list, before.entries.size && !matchMedia('(prefers-reduced-motion: reduce)').matches ? incoming : new Set())
    const destination = members.length ? revealDestination(before, after, entries, previous.members, members) : 0
    this.coordinator.play(list, before, after, destination, outgoing, incoming, previousMotion, attachMiniature, previousLayer, previousPaths)
    this.overflow?.refresh()
  }

  componentWillUnmount() {
    this.overflow?.dispose()
    this.overflow = undefined
    this.coordinator.settle()
  }

  render() {
    return <>
      <ul ref={this.list} className="atlas-ensemble-list">{this.props.children}</ul>
      <div ref={this.edges} className="atlas-ensemble-overflow" aria-hidden="true" inert />
    </>
  }
}
