import assert from 'node:assert/strict'
import { directionalGesture, gestureActivation, gestureCommit, tapDistance } from
  '../src/modules/orchestra-map/ensemble/directional-gesture.ts'

const right = directionalGesture('right', 10, 20)
assert.deepEqual(right(10, 20), { intent: 'pending', forward: 0, moved: 0, ready: false })
assert.equal(right(10 + tapDistance, 20).intent, 'pending')
assert.equal(right(10 + gestureActivation, 20).intent, 'directional')
assert.equal(right(10 + gestureCommit - 1, 20).ready, false)
assert.equal(right(10 + gestureCommit, 20 + 28).ready, true)
assert.equal(right(10 + gestureCommit, 20 + 29).ready, false)
assert.equal(right(10, 20).ready, false, 'a reversal loses readiness without changing intent')
assert.equal(right(10, 20).intent, 'directional')

for (const [x, y] of [[-20, 0], [1, 14], [12, 12]]) {
  const swipe = directionalGesture('right', 0, 0)
  assert.equal(swipe(x, y).intent, 'rejected')
  assert.equal(swipe(72, 0).ready, false, 'rejected movement cannot become a swipe later')
}
const upward = directionalGesture('up', 100, 100)
assert.equal(upward(102, 80).intent, 'directional')
assert.equal(upward(103, 55).ready, true)
assert.equal(upward(100, 104).ready, false)
const horizontalScroll = directionalGesture('up', 0, 0)
assert.equal(horizontalScroll(42, -4).intent, 'rejected')

for (const [direction, endX, endY] of [['down', 0, 42], ['left', -42, 0]]) {
  const swipe = directionalGesture(direction, 0, 0)
  assert.equal(swipe(endX / 2, endY / 2).ready, false)
  assert.equal(swipe(endX, endY).ready, true)
  assert.equal(swipe(0, 0).ready, false)
  const opposite = directionalGesture(direction, 0, 0)
  assert.equal(opposite(-endX, -endY).intent, 'rejected')
}
console.log('Verified tap dead band, direction locking, diagonal rejection, inward removal, release and reversal.')
