export type EnsembleDirection = 'right' | 'up'
export const tapDistance = 8
export const gestureActivation = 10
export const gestureCommit = 42
const dominance = 1.5

export function directionalGesture(direction: EnsembleDirection | 'left' | 'down', x: number, y: number) {
  const horizontal = direction === 'right' || direction === 'left'
  const sign = direction === 'left' || direction === 'up' ? -1 : 1
  let intent: 'pending' | 'directional' | 'rejected' = 'pending'
  return (clientX: number, clientY: number) => {
    const dx = clientX - x, dy = clientY - y
    const forward = (horizontal ? dx : dy) * sign
    const cross = Math.abs(horizontal ? dy : dx)
    const aligned = forward >= cross * dominance
    const moved = Math.hypot(dx, dy)
    if (intent === 'pending' && moved >= gestureActivation) {
      intent = forward > 0 && aligned ? 'directional' : 'rejected'
    }
    return { intent, forward, moved, ready: intent === 'directional' && aligned && forward >= gestureCommit }
  }
}
