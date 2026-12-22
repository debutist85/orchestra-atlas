import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  mode: 'test',
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
})
try {
  const { actionButtonDiameter, compositionCaptionLayout, compositionDefaults, compositionRects, fitComposition, groupBounds, nodesForTarget } =
    await server.ssrLoadModule('/src/features/orchestra-map/utils/composition.ts')
  const { orchestraSceneConfig: config } = await server.ssrLoadModule('/src/features/orchestra-map/config.ts')
  const { createOrchestraPositions } = await server.ssrLoadModule('/src/features/orchestra-map/three/seating.ts')
  const { familyIds, familyInstruments } = await server.ssrLoadModule('/src/features/orchestra-map/utils/navigation.ts')
  const { updateEnsemble, ensembleStemIds, miniatureFor } = await server.ssrLoadModule('/src/features/atlas-composition/ensemble.ts')
  const nodes = createOrchestraPositions(config)
  const families = familyIds.map(familyId => ({ level: 'family', familyId }))
  const instruments = families.flatMap(({ familyId }) => familyInstruments(config, familyId)
    .map(({ instrument }) => ({ level: 'instrument', familyId, instrumentId: instrument })))
  const targets = [{ level: 'orchestra' }, ...families, ...instruments,
    { level: 'multiple', groups: [families[0], instruments[0], families[2]] }]
  for (const [width, viewportHeight] of [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844], [360, 640]]) {
    const portrait = width < viewportHeight
    const insets = { left: 3, right: 7, top: portrait ? 38 : 0, bottom: 55 + (portrait ? 20 : 0) }
    const settings = compositionDefaults
    const height = viewportHeight
    const { stage, focus, padded, ensemble } = compositionRects(width, height,
      { settings, insets, portrait, reserved: true })
    assert.deepEqual(stage, { x: 0, y: 0, width, height })
    assert.ok(padded.y + padded.height <= height - insets.bottom + 1e-8)
    if (portrait) assert.ok(ensemble.y + ensemble.height <= padded.y)
    else {
      assert.equal(focus.x - insets.left, ensemble.width)
      assert.ok(Math.abs(focus.x + focus.width - ensemble.x) < 1e-8)
      assert.ok(Math.abs(focus.x + focus.width / 2 - (width + insets.left - insets.right) / 2) < 1e-8)
    }
    const frames = targets.map(target => fitComposition(groupBounds(nodesForTarget(nodes, target)), stage, padded, config.camera.fov, 40, settings.maxZoom))
    for (const { bounds, center, position, zoom } of frames) {
      const epsilon = 1e-8
      assert.ok(bounds.x >= padded.x - epsilon && bounds.y >= padded.y - epsilon)
      assert.ok(bounds.x + bounds.width <= padded.x + padded.width + epsilon)
      assert.ok(bounds.y + bounds.height <= padded.y + padded.height + epsilon)
      assert.ok(Math.abs(bounds.x + bounds.width / 2 - padded.x - padded.width / 2) < epsilon)
      assert.ok(Math.abs(bounds.y + bounds.height / 2 - padded.y - padded.height / 2) < epsilon)
      assert.deepEqual(position.slice(0, 2), center.slice(0, 2))
      assert.ok(zoom <= settings.maxZoom + epsilon)
    }
    for (const [index, target] of targets.entries()) {
      if (target.level === 'orchestra') continue
      const edge = portrait ? 'top' : ['left', 'bottom', 'right'][index % 3]
      const caption = { edge, align: ['start', 'center', 'end'][index % 3], gap: 12,
        size: { width: Math.min(padded.width * 0.45, 295), height: index % 2 ? 100 : 170 } }
      const world = groupBounds(nodesForTarget(nodes, target))
      const fitted = fitComposition(world, stage, padded, config.camera.fov, 40, settings.maxZoom, settings.selectionScale, caption)
      const { combined, bounds, label } = fitted
      const eps = 1e-8
      assert.ok(combined.x >= padded.x - eps && combined.y >= padded.y - eps)
      assert.ok(combined.x + combined.width <= padded.x + padded.width + eps)
      assert.ok(combined.y + combined.height <= padded.y + padded.height + eps)
      assert.ok(label.x + label.width <= bounds.x || bounds.x + bounds.width <= label.x
        || label.y + label.height <= bounds.y || bounds.y + bounds.height <= label.y)
      assert.deepEqual(fitComposition(world, stage, padded, config.camera.fov, 40, settings.maxZoom, settings.selectionScale, caption), fitted)
    }
    const family = families.find(item => item.familyId === 'woodwinds')
    const familyBounds = groupBounds(nodesForTarget(nodes, family))
    const tight = frames[targets.indexOf(family)]
    const pulledBack = fitComposition(familyBounds, stage, padded, config.camera.fov, 40, settings.maxZoom, settings.selectionScale)
    assert.ok(Math.abs(pulledBack.bounds.width / tight.bounds.width - 0.8) < 1e-8)
    assert.ok(Math.abs(pulledBack.bounds.x + pulledBack.bounds.width / 2 - padded.x - padded.width / 2) < 1e-8)
    assert.deepEqual(fitComposition(familyBounds, stage, padded, config.camera.fov, 40, settings.maxZoom), tight)
  }

  const strings = families[0]
  const violin = instruments.find(item => item.instrumentId === 'violin')
  const entries = updateEnsemble(updateEnsemble([], strings, true), violin, true)
  assert.equal(updateEnsemble(entries, strings, true), entries)
  assert.deepEqual(ensembleStemIds(entries), new Set(['violin', 'viola', 'cello', 'contrabass']))
  assert.deepEqual(ensembleStemIds(entries), ensembleStemIds(entries.slice(0, 1)))
  assert.deepEqual(ensembleStemIds([{ group: strings, muted: true }, entries[1]]), new Set(['violin']))
  assert.deepEqual(updateEnsemble(entries, strings, false), [{ group: violin, muted: false }])
  const mini = miniatureFor(strings)
  for (const node of nodesForTarget(nodes, strings)) {
    const light = mini.lights.find(item => item.id === node.id)
    assert.deepEqual([light.x, light.y, light.radius], [node.position[0], -node.position[1], node.radius])
    assert.match(light.color, /^#[a-f\d]{6}$/i)
  }
  const { cinematicViewport, CINEMATIC_ASPECT_RATIO } =
    await server.ssrLoadModule('/src/features/atlas-composition/cinematic-viewport.ts')
  for (const [width, height] of [[1024, 768], [1440, 900], [1920, 1080], [2520, 1080], [2560, 720], [568, 320]]) {
    const canvas = cinematicViewport(width, height)
    assert.ok(Math.abs(canvas.width / canvas.height - CINEMATIC_ASPECT_RATIO) < 1e-10)
    assert.ok(canvas.x >= -1e-10 && canvas.y >= -1e-10)
    assert.ok(Math.abs(canvas.x * 2 + canvas.width - width) < 1e-10)
    assert.ok(Math.abs(canvas.y * 2 + canvas.height - height) < 1e-10)
    assert.ok(canvas.x === 0 || canvas.y === 0)
  }
  for (const [width, height, freeAspect] of [[390, 844, false], [800, 800, false], [1440, 900, true]]) {
    assert.deepEqual(cinematicViewport(width, height, freeAspect), { x: 0, y: 0, width, height })
  }
  const { actionDefaults, readDefinitions, resolveComposition } = await server.ssrLoadModule('/src/features/orchestra-map/art-direction/model.ts')
  const actionsDraft = readDefinitions({ 'instrument:horn': {
    landscape: { actions: { arrangement: 'vertical', diameter: .2, x: .15, iconScale: 20 } },
    portrait: { actions: { visible: false } },
  } })
  assert.equal(actionsDraft['instrument:horn'].landscape.actions.diameter, undefined)
  assert.equal(actionsDraft['instrument:horn'].landscape.actions.x, undefined)
  assert.equal(actionButtonDiameter(568, 238), 44)
  assert.equal(actionButtonDiameter(1920, 800), 64)
  assert.equal(actionButtonDiameter(800, 1920), 64)
  assert.equal(resolveComposition(actionsDraft, 'instrument:horn', 1600, 670).sections.actions.iconScale, 1.5)
  const portraitActions = resolveComposition(actionsDraft, 'instrument:horn', 390, 844).sections.actions
  assert.equal(portraitActions.visible, false)
  assert.deepEqual(resolveComposition(actionsDraft, 'instrument:horn', 990, 1000).sections.actions, portraitActions)
  const actionTitle = { id: 'title', rect: { x: 0, y: 44, width: 120, height: 60 } }
  const parentLink = { id: 'parent', rect: { x: 0, y: 0, width: 60, height: 44 } }
  for (const [unit, count] of [[400, 2], [120, 1], [120, 2]]) {
    const group = { x: 0, y: 0, width: unit, height: unit / 2 }
    const actions = { ...actionDefaults(), diameter: actionButtonDiameter(unit * 2, unit), count, vertical: false }
    const caption = { edge: 'top', align: 'center', gap: 12, size: { width: 120, height: 104 }, offsetUnit: 400, flow: { elements: [parentLink, actionTitle], align: 'center' }, actions }
    const { text } = compositionCaptionLayout(group, caption)
    const heading = text.get('title')
    const buttons = text.get('actions')
    const parent = text.get('parent')
    assert.equal(parent.x, heading.x)
    assert.ok(Math.abs(heading.y - (parent.y + parent.height + 6)) < 1e-8)
    assert.ok(buttons.height >= 44)
    assert.ok(buttons.y + buttons.height <= group.y)
    assert.equal(buttons.width, count * buttons.height + actions.spacing * unit * (count - 1))
    assert.ok(Math.abs(buttons.y - (heading.y + heading.height + 8)) < 1e-8)
    assert.ok(Math.abs(buttons.x + buttons.width - (heading.x + heading.width)) < 1e-8)
  }

  const { tintMatrix, migrateMask, suppressionEllipses } = await server.ssrLoadModule('/src/features/orchestra-map/art-direction/render.ts')
  const authored = readDefinitions({
    default: { treatment: { brightness: 1.2 }, landscape: { illustration: { scale: 1.25 } } },
    'instrument:violin': {
      treatment: { tint: true, color: '#91aebc', opacity: 5 },
      landscape: { illustration: { x: .3, rotation: -170, flipX: true }, focus: { x: 1, width: .3 } },
      portrait: { illustration: { x: -.3, rotation: 170 }, illustrationMask: { enabled: true, width: .5, height: .4 } },
    },
    nonexistent: { landscape: { illustration: { scale: 4 } } },
  })
  const enlarged = readDefinitions({ 'instrument:horn': {
    landscape: { illustration: { scale: 8 }, title: { width: 6, scale: 6 } },
    portrait: { illustration: { scale: 9 }, title: { width: 7, scale: 7 }, parent: { width: 7, scale: 7 } },
  } })
  assert.equal(resolveComposition(enlarged, 'instrument:horn', 1440, 900).sections.illustration.scale, 8)
  assert.equal(enlarged['instrument:horn'].portrait.illustration.scale, 8)
  assert.equal(resolveComposition(enlarged, 'instrument:horn', 1440, 900).sections.title.width, 6)
  assert.equal(enlarged['instrument:horn'].portrait.title.width, 6)
  assert.equal(enlarged['instrument:horn'].portrait.parent.width, 3)
  assert.equal(resolveComposition(enlarged, 'instrument:horn', 1440, 900).sections.title.scale, 6)
  assert.equal(enlarged['instrument:horn'].portrait.title.scale, 6)
  assert.equal(enlarged['instrument:horn'].portrait.parent.scale, undefined)
  assert.equal(authored.nonexistent, undefined)
  assert.deepEqual(readDefinitions({ 'family:strings': { landscape: {} } }), {})
  const midpoint = resolveComposition(authored, 'instrument:violin', 131, 120)
  const tabletLandscape = resolveComposition(authored, 'instrument:violin', 1024, 768)
  assert.equal(tabletLandscape.interpolation, 1)
  assert.deepEqual(tabletLandscape, resolveComposition(authored, 'instrument:violin', 1440, 900))
  assert.deepEqual(tabletLandscape, resolveComposition(authored, 'instrument:violin', 131, 120, 'auto', true))
  assert.equal(resolveComposition(authored, 'instrument:violin', 768, 1024).interpolation, 0)
  assert.ok(resolveComposition(authored, 'instrument:violin', 1023, 768).interpolation < 1)
  assert.ok(Math.abs(midpoint.sections.illustration.x) < 1e-8)
  assert.ok(Math.abs(Math.abs(midpoint.sections.illustration.rotation) - 180) < 1e-8)
  assert.equal(midpoint.sections.treatment.brightness, 1.2)
  assert.equal(midpoint.sections.treatment.opacity, 1)
  assert.equal(tabletLandscape.sections.illustration.flipX, true)
  const forced = resolveComposition(authored, 'instrument:violin', 1800, 900, 'portrait')
  assert.equal(forced.sections.illustration.rotation, 170)
  const maskGroup = { x: 100, y: 120, width: 200, height: 100 }
  assert.deepEqual(suppressionEllipses(forced, { group: maskGroup, text: {} }), [], 'an illustration mask requires artwork')
  const artwork = { x: 320, y: 180, width: 200, height: 100, a: 0, b: 2, c: -2, d: 0 }
  const [following] = suppressionEllipses(forced, { group: maskGroup, artwork, text: {} })
  assert.equal(following.width, 100)
  assert.equal(following.height, 80)
  assert.equal(following.rotation, 90)
  const ref = { x: 30, y: 120, width: 400, height: 600 }
  const converted = migrateMask({ enabled: true, x: .25, y: .5, width: .5, height: .25, softness: .3 }, maskGroup, ref)
  const settingsForClarinet = readDefinitions({ 'instrument:clarinet': { landscape: { illustrationMask: converted,
    typographyMask: { enabled: true, anchor: 'title', autoSize: true, padding: .1 } } } })
  const titleRef = { x: 130, y: 60, width: 80, height: 20 }
  const scaleRect = (rect, factor) => Object.fromEntries(Object.entries(rect).map(([key, value]) => [key, value * factor]))
  for (const [width, height, factor] of [[1440, 900, 1], [1920, 1080, 1.5], [2560, 1080, 2]]) {
    const landscape = resolveComposition(settingsForClarinet, 'instrument:clarinet', width, height, 'landscape')
    const masks = suppressionEllipses(landscape, { group: scaleRect(maskGroup, factor), text: { title: scaleRect(titleRef, factor) } })
    assert.deepEqual(masks[0], { x: 130 * factor, y: 420 * factor, width: 200 * factor, height: 150 * factor,
      rotation: 0, softness: .3, strength: 1 })
    assert.ok(Math.abs(masks[1].width / factor - 120) < 1e-8)
    assert.ok(Math.abs(masks[1].height / factor - 60) < 1e-8)
    assert.ok(Math.abs(masks[1].x / factor - 170) < 1e-8)
  }
  const constrained = compositionRects(1440, 900, { settings: compositionDefaults, insets: { top: 0, right: 0, bottom: 60, left: 0 },
    portrait: false, reserved: true, art: resolveComposition(authored, 'instrument:violin', 1440, 900) })
  assert.ok(constrained.focus.x + constrained.focus.width <= constrained.ensemble.x)
  assert.ok(tintMatrix('#91aebc', .5).endsWith('0 0 0 1 0'), 'tint preserves source alpha')
  const { typographyLayout } = await server.ssrLoadModule('/src/features/orchestra-map/art-direction/typography.ts')
  const group = { x: 100, y: 120, width: 180, height: 110 }
  const block = { x: 90, y: 10, width: 100, height: 92 }
  const title = { id: 'title', target: 'group', targetPoint: 'top-left', elementPoint: 'bottom-left', width: 85, height: 24, x: 0, y: -.12 }
  const parent = { id: 'parent', target: 'title', targetPoint: 'top-left', elementPoint: 'bottom-left', width: 60, height: 22, x: 0, y: 0 }
  const before = typographyLayout(group, block, [title, parent])
  const moved = typographyLayout(group, block, [{ ...title, x: .2 }, parent])
  assert.equal(moved.get('parent').x - before.get('parent').x, 36)
  const cyclic = [{ ...title, target: 'parent' }, parent]
  assert.deepEqual(typographyLayout(group, block, cyclic), typographyLayout(group, block, [...cyclic].reverse()))
  const profile = readDefinitions({ 'family:strings': { portrait: { title: { x: .2 }, description: { visible: true } } } })
  assert.equal(resolveComposition(profile, 'family:strings', 390, 844).sections.title.x, .2)
  const { compositionSpace, compositionCamera } = await server.ssrLoadModule('/src/features/orchestra-map/art-direction/space.ts')
  for (const target of [...families, ...instruments]) {
    const world = groupBounds(nodesForTarget(nodes, target))
    const space = compositionSpace(world)
    const framing = { x: -30, y: -90, width: 240, height: 75 }
    for (const [width, height] of [[1440, 900], [1920, 1080], [2560, 1080], [3440, 1440], [390, 844]]) {
      const { stage, padded } = compositionRects(width, height, {
        settings: compositionDefaults, insets: { top: 40, right: 12, bottom: 60, left: 8 },
        portrait: width < height, reserved: true,
      })
      const fit = fitComposition(world, stage, padded, config.camera.fov, 40, compositionDefaults.maxZoom,
        compositionDefaults.selectionScale, undefined, { group: space.group, framing })
      const [x, y, z] = fit.position
      const camera = compositionCamera(stage, config.camera.fov, { x, y, z }, world.depth)
      const label = space.toWorld(framing)
      const epsilon = 1e-8
      assert.ok(Math.abs(label.x * camera.scale + camera.translation.x - fit.label.x) < epsilon)
      assert.ok(Math.abs(-label.y * camera.scale + camera.translation.y - fit.label.y) < epsilon)
      assert.ok(Math.abs(label.width * camera.scale - fit.label.width) < epsilon)
      assert.ok(Math.abs(label.height * camera.scale - fit.label.height) < epsilon)
      assert.ok(fit.combined.x >= padded.x - epsilon && fit.combined.y >= padded.y - epsilon)
      assert.ok(fit.combined.x + fit.combined.width <= padded.x + padded.width + epsilon)
      assert.ok(fit.combined.y + fit.combined.height <= padded.y + padded.height + epsilon)
    }
  }
  const horn = instruments.find(item => item.instrumentId === 'horn')
  const hornWorld = groupBounds(nodesForTarget(nodes, horn))
  const hornSpace = compositionSpace(hornWorld)
  const canonical = { group: hornSpace.group, framing: { x: 0, y: -110, width: 200, height: 85 } }
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const portrait = width < height
    const orientation = portrait ? 'portrait' : 'landscape'
    const frameAt = (x, y) => {
      const art = resolveComposition({ 'instrument:horn': { [orientation]: { focus: { x, y } } } },
        'instrument:horn', width, height)
      const { stage, padded, placement } = compositionRects(width, height, {
        settings: compositionDefaults, insets: { top: 40, right: 12, bottom: 60, left: 8 },
        portrait, reserved: true, art,
      })
      return fitComposition(hornWorld, stage, padded, config.camera.fov, 40, compositionDefaults.maxZoom,
        compositionDefaults.selectionScale, undefined, canonical, placement)
    }
    const center = frameAt(.5, .5)
    const right = frameAt(.8, .5)
    const down = frameAt(.5, .8)
    assert.ok(right.combined.x > center.combined.x)
    assert.equal(right.combined.y, center.combined.y)
    assert.ok(down.combined.y > center.combined.y)
    assert.equal(down.combined.x, center.combined.x)
    assert.equal(right.zoom, center.zoom)
    assert.equal(down.zoom, center.zoom)
    assert.equal(right.bounds.width, center.bounds.width)
    assert.equal(down.bounds.height, center.bounds.height)
  }
  console.log('Passed six responsive compositions, centered group and union framing, zoom cap, deterministic return, miniatures, ensemble deduplication, and responsive art direction.')
} finally {
  await server.close()
}
