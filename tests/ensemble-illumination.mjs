import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom' })
try {
  const { createMiniatureIllumination } = await server.ssrLoadModule('/src/modules/orchestra-map/ensemble/miniature-illumination.ts')
  const presenter = createMiniatureIllumination()
  const tracks = ['cello', 'viola'].map(id => ({
    core: { dataset: { miniatureCore: id }, style: { setProperty(_, value) { this.tint = parseFloat(value); this.writes++ }, tint: 0, writes: 0 } },
    halo: { opacity: 0, writes: 0, setAttribute(_, value) { this.opacity = Number(value); this.writes++ } },
  }))
  const detach = presenter.attach({
    querySelectorAll: selector => tracks.map(track => selector.includes('halo') ? track.halo : track.core),
  })
  const [cello, viola] = tracks
  const activity = new Map([
    ['cello', { active: true, intensity: 1, attack: 0 }],
    ['viola', { active: true, intensity: .1, attack: 0 }],
  ])
  const frame = { activity, position: 0, playing: true, epoch: 0 }
  presenter.present(frame, 0, 0, false)
  assert.equal(cello.halo.opacity, .88)
  assert.equal(cello.core.style.tint, 72)
  assert.ok(viola.halo.opacity > 0 && viola.halo.opacity < cello.halo.opacity)
  const movingCore = { ...cello.core, style: { ...cello.core.style, writes: 0 } }
  const movingHalo = { ...cello.halo, writes: 0 }
  const detachMoving = presenter.attach({
    querySelectorAll: selector => [selector.includes('halo') ? movingHalo : movingCore],
  })
  assert.equal(movingHalo.opacity, .88, 'The moving presentation must inherit the existing envelope')
  activity.get('cello').intensity = 0
  presenter.present(frame, 16, .016, false)
  assert.equal(cello.halo.writes, 1)
  presenter.present(frame, 34, .018, false)
  assert.ok(cello.halo.opacity < .88)
  assert.equal(movingHalo.opacity, cello.halo.opacity)
  detachMoving()
  presenter.setVisible(false)
  const hidden = cello.halo.writes
  assert.equal(presenter.present(frame, 100, .066, false), false)
  assert.equal(cello.halo.writes, hidden)
  presenter.setVisible(true)
  presenter.present(frame, 110, .01, false)
  assert.equal(cello.halo.opacity, 0, 'Return used the old intensity')
  activity.get('cello').intensity = 1
  frame.epoch++
  presenter.present(frame, 150, .04, false)
  assert.ok(cello.halo.opacity > 0 && cello.halo.opacity < .88, 'Seek should restart the envelope')
  assert.equal(presenter.present(frame, 190, .04, true), true)
  assert.equal(cello.halo.opacity, 0)
  assert.equal(viola.halo.opacity, 0)
  assert.equal(presenter.present(frame, 225, .035, true), false)
  detach()
  const detached = cello.halo.writes
  presenter.present(frame, 260, .035, false)
  assert.equal(cello.halo.writes, detached)
  console.log('Passed independent tracks, SVG update ceiling, hidden suspension, resynchronization, reduced motion and detach.')
} finally {
  await server.close()
}
