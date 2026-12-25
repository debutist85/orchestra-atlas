import assert from 'node:assert/strict'
import { placeInspectorCaption } from '../src/app/layout/caption-placement.ts'

const frame = { left: 20, top: 10, width: 300, height: 240 }
const mapCaption = { left: 60, top: 80, width: 100, height: 65 }
assert.deepEqual(placeInspectorCaption(frame, undefined, mapCaption), mapCaption)
assert.deepEqual(placeInspectorCaption(frame, [.5, .25], mapCaption), { ...mapCaption, left: 170, top: 70 })
assert.deepEqual(placeInspectorCaption(frame, [1, 1], mapCaption), { ...mapCaption, left: 320, top: 250 })
