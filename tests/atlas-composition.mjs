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
    await server.ssrLoadModule('/src/modules/orchestra-map/composition/composition.ts')
  const { orchestraSceneConfig: config } = await server.ssrLoadModule('/src/modules/orchestra-map/config.ts')
  const { createOrchestraPositions } = await server.ssrLoadModule('/src/modules/orchestra-map/rendering/seating.ts')
  const { familyIds, familyInstruments } = await server.ssrLoadModule('/src/modules/orchestra-map/navigation/navigation.ts')
  const { ensembleStemIds, miniatureFor } = await server.ssrLoadModule('/src/dev/composition-editor/ensemble.ts')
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
  assert.deepEqual(ensembleStemIds(['violin', 'viola', 'cello', 'doubleBass']), new Set(['violin', 'viola', 'cello', 'contrabass']))
  assert.deepEqual(ensembleStemIds(['violin', 'violin', 'harp', 'piano']), new Set(['violin']))
  const mini = miniatureFor(strings)
  for (const node of nodesForTarget(nodes, strings)) {
    const light = mini.lights.find(item => item.id === node.id)
    assert.deepEqual([light.x, light.y, light.radius], [node.position[0], -node.position[1], node.radius])
    assert.match(light.color, /^#[a-f\d]{6}$/i)
  }
  const { cinematicViewport, CINEMATIC_ASPECT_RATIO, landscapeFramingDefaults } =
    await server.ssrLoadModule('/src/modules/orchestra-map/composition/cinematic-viewport.ts')
  for (const [width, height] of [[1024, 768], [1440, 900], [1920, 1080], [2520, 1080], [2560, 720], [568, 320]]) {
    const canvas = cinematicViewport(width, height)
    const fixed = cinematicViewport(width, height, false, { ...landscapeFramingDefaults, adaptive: false })
    assert.ok(Math.abs(fixed.width / fixed.height - CINEMATIC_ASPECT_RATIO) < 1e-10)
    assert.equal(canvas.width, fixed.width)
    assert.ok(Math.abs(canvas.height - Math.max(fixed.height, height * .88)) < 1e-10)
    assert.ok(canvas.y <= height * .06 + 1e-10)
    assert.ok(canvas.x >= -1e-10 && canvas.y >= -1e-10)
    assert.ok(Math.abs(canvas.x * 2 + canvas.width - width) < 1e-10)
    assert.ok(Math.abs(canvas.y * 2 + canvas.height - height) < 1e-10)
    assert.ok(canvas.x === 0 || canvas.y === 0)
  }
  for (const [width, height, freeAspect] of [[390, 844, false], [800, 800, false], [1440, 900, true]]) {
    assert.deepEqual(cinematicViewport(width, height, freeAspect), { x: 0, y: 0, width, height })
  }
  assert.deepEqual(cinematicViewport(1024, 768, false, { aspectRatio: 2, maxLetterbox: 0, adaptive: true }),
    { x: 0, y: 0, width: 1024, height: 768 })
  assert.ok(Math.abs(cinematicViewport(1024, 768, false, { aspectRatio: 2, maxLetterbox: 20, adaptive: true }).height - 512) < 1e-8)
  const thresholdWidth = 768 * .88 * CINEMATIC_ASPECT_RATIO
  assert.ok(Math.abs(cinematicViewport(thresholdWidth - .01, 768).height - cinematicViewport(thresholdWidth + .01, 768).height) < .01)

  // Fit only the selected formation and semantic caption, then project the
  // same reference rectangles at the new camera scale.
  const essentialWorld = groupBounds(nodesForTarget(nodes, strings))
  const referenceGroup = { x: 0, y: 0, width: 440, height: 120 }
  const framing = { x: -40, y: -70, width: 250, height: 66 }
  const reference = { group: referenceGroup, framing, block: framing, focusHeight: 300, text: new Map([['title', framing]]) }
  const tabletStage = { x: 0, y: 0, width: 1024, height: 675.84 }
  const available = { x: 140, y: 20, width: 744, height: 580 }
  const enlargedFit = fitComposition(essentialWorld, tabletStage, available, config.camera.fov, 40, 4.5, 1, undefined,
    { ...reference, desiredDistance: .2 })
  assert.ok(enlargedFit.bounds.width > referenceGroup.width)
  assert.ok(enlargedFit.combined.x >= available.x - 1e-8)
  assert.ok(enlargedFit.combined.x + enlargedFit.combined.width <= available.x + available.width + 1e-8)
  assert.ok(enlargedFit.combined.y >= available.y - 1e-8)
  assert.ok(enlargedFit.combined.y + enlargedFit.combined.height <= available.y + available.height + 1e-8)
  const { landscapeSizingDefaults, landscapeControlSizes, fittedTitleScale } =
    await server.ssrLoadModule('/src/modules/orchestra-map/art-direction/landscape-sizing.ts')
  const preferredHeight = 1024 / CINEMATIC_ASPECT_RATIO
  const wideSizes = landscapeControlSizes(landscapeSizingDefaults, 1920, 800, 800)
  const fixedSizes = landscapeControlSizes(landscapeSizingDefaults, 1024, preferredHeight, preferredHeight)
  const tabletSizes = landscapeControlSizes(landscapeSizingDefaults, 1024, tabletStage.height, preferredHeight)
  assert.equal(wideSizes.diameter, 64)
  assert.ok(Math.abs(tabletSizes.diameter / (fixedSizes.diameter * tabletStage.height / preferredHeight) - .72) < 1e-8)
  assert.equal(fittedTitleScale(100, 200), 1)
  assert.equal(fittedTitleScale(400, 200), .5)

  const { frameMap } = await server.ssrLoadModule('/src/modules/orchestra-map/composition/framing.ts')
  const { contentProjection, fitProtectedComposition, protectedRects, inside, overlaps } =
    await server.ssrLoadModule('/src/modules/orchestra-map/composition/protected-framing.ts')
  const adaptiveViewports = [[1024, 768], [1180, 820], [1280, 800], [1440, 900], [1920, 1080], [2560, 1080],
    [844, 390], [640, 480], [768, 1024], [820, 1180], [390, 844], [390, 740], [360, 640],
    ...Array.from({ length: 31 }, (_, i) => [1024 + i * 12, 768 + i * 4])]
  let adaptations = 0, constraints = 0
  for (const [width, height] of adaptiveViewports) {
    for (const target of [...families, ...instruments]) {
      const group = nodesForTarget(nodes, target)
      const frame = frameMap(width, height, config.camera.fov, config.camera.desktopOccupancy,
        nodes, groupBounds(group), target, undefined, groupBounds(group, 1.35))
      frame.captionSize = { width: Math.min(width * .36, 230), height: 110 }
      const [x, y, z] = frame.position
      const pose = { x, y, z }
      const before = protectedRects(frame, pose)
      fitProtectedComposition(frame)
      const after = protectedRects(frame, pose)
      assert.deepEqual(frame.position, [x, y, z])
      assert.deepEqual(after.nodes, before.nodes)
      if (inside(before.caption, frame.safe) && !overlaps(before.caption, before.nodes)) {
        assert.deepEqual(after.caption, before.caption, 'valid caption placement should be preserved')
      }
      if (!frame.fitConstraint) {
        assert.ok(inside(after.caption, frame.safe) && inside(after.nodes, frame.safe) && !overlaps(after.caption, after.nodes))
      } else constraints++
      if (frame.captionOffset) adaptations++
      fitProtectedComposition(frame)
      assert.deepEqual(protectedRects(frame, pose), after, 'resolving twice should not accumulate an offset')
    }
  }
  console.log(`Caption-only framing matrix passed: ${adaptiveViewports.length * (families.length + instruments.length)} cases, ${adaptations} translations, ${constraints} constrained cases.`)

  const portraitSizes = [[390,650], [390,740], [390,844], [390,932], [390,1000],
    [375,667], [360,640], [393,852], [430,932], [768,1024], [820,1180]]
  for (const [width, height] of portraitSizes) {
    for (const target of [targets[0], ...families, ...instruments]) {
      const group = nodesForTarget(nodes, target)
      const bounds = groupBounds(group)
      for (const [ensemble, playback, insets] of [[undefined, 53, undefined],
        [100, 68, { left: 8, right: 12, top: 24, bottom: 14 }],
        [Infinity, 90, { left: 0, right: 0, top: 45, bottom: 24 }]]) {
        const frame = frameMap(width, height, config.camera.fov, config.camera.desktopOccupancy,
          nodes, bounds, target, insets, groupBounds(group, 1.35), undefined, ensemble, playback)
        const { virtual, portraitAvailable: available } = frame
        const upper = virtual.y - available.y
        const lower = available.y + available.height - virtual.y - virtual.height
        assert.ok(Math.abs(upper - lower) < 1e-8 && upper >= -1e-8)
        assert.ok(Math.abs(available.y - frame.ensemble.y - frame.ensemble.height) < 1e-8)
        assert.ok(Math.abs(available.y + available.height - frame.playback.y) < 1e-8)
        if (virtual.width < available.width - 1e-8) assert.ok(Math.abs(upper) < 1e-8)
        assert.ok(inside(frame.bounds, frame.safe))
      }
    }
  }
  console.log(`Portrait centering passed ${portraitSizes.length * (1 + families.length + instruments.length) * 3} target and reservation combinations.`)

  const landscapeSizes = [[1024,768], [1280,800], [1440,900], [1920,1080], [2560,1080], [844,390], [640,480]]
  for (const [width, height] of landscapeSizes) {
    for (const target of [targets[0], ...families, ...instruments]) {
      const group = nodesForTarget(nodes, target)
      const bounds = groupBounds(group)
      for (const [playback, ensemble, insets] of [[53, undefined, undefined], [78, 195, { left: 28, right: 12, top: 16, bottom: 20 }],
        [52, 220, { left: 0, right: 10, top: 65, bottom: 5 }]]) {
        const frame = frameMap(width, height, config.camera.fov, config.camera.desktopOccupancy,
          nodes, bounds, target, insets, groupBounds(group, 1.35), undefined, ensemble, playback)
        const { landscapeAvailable: available, virtual } = frame
        assert.equal(available.y, Math.max(playback, insets?.top ?? 0, insets?.bottom ?? 0))
        assert.equal(available.x, Math.max(insets?.left ?? 0, insets?.right ?? 0))
        for (const box of [available, virtual]) {
          assert.ok(Math.abs(box.x * 2 + box.width - width) < 1e-8)
          assert.ok(Math.abs(box.y * 2 + box.height - height) < 1e-8)
        }
        assert.ok(inside(virtual, available))
        assert.ok(inside(frame.bounds, frame.safe))
      }
    }
  }
  console.log(`Landscape centering passed ${landscapeSizes.length * (1 + families.length + instruments.length) * 3} target and reservation combinations.`)

  const mapViewports = [[2520, 1080], [1920, 1080], [1440, 900], [1024, 768], [390, 844]]
  for (const [width, height] of mapViewports) {
    for (const target of [targets[0], strings, instruments[0]]) {
      const group = groupBounds(nodesForTarget(nodes, target))
      const args = [width, height, config.camera.fov, config.camera.desktopOccupancy, nodes, group, target]
      const frame = frameMap(...args)
      assert.deepEqual(frameMap(...args), frame)
      if (frame.portraitAvailable) {
        const { virtual, portraitAvailable: available } = frame
        assert.ok(Math.abs(virtual.y + virtual.height / 2 - available.y - available.height / 2) < 1e-8)
      } else {
        const available = frame.landscapeAvailable
        const nominal = cinematicViewport(available.width, available.height)
        assert.deepEqual(frame.virtual, { ...nominal, x: available.x + nominal.x, y: available.y + nominal.y })
      }
      assert.ok(Math.abs(frame.bounds.width / frame.bounds.height -
        (group.right - group.left) / (group.top - group.bottom)) < 1e-8)
      const { safe, bounds } = frame
      assert.ok(bounds.x >= safe.x - 1e-8 && bounds.y >= safe.y - 1e-8)
      assert.ok(bounds.x + bounds.width <= safe.x + safe.width + 1e-8)
      assert.ok(bounds.y + bounds.height <= safe.y + safe.height + 1e-8)
      assert.ok(Math.abs(height / Math.tan(frame.renderFov * Math.PI / 360) -
        frame.virtual.height / Math.tan(config.camera.fov * Math.PI / 360)) < 1e-8)
    }
  }
  const { calibrationPose, calibrationExport } =
    await server.ssrLoadModule('/src/dev/map-diagnostics/camera-calibration.ts')
  const calibrationTarget = { level: 'instrument', familyId: 'brass', instrumentId: 'horn' }
  const hornNodes = nodesForTarget(nodes, calibrationTarget)
  const hornBounds = groupBounds(hornNodes)
  const hornGlow = groupBounds(hornNodes, 1.35)
  const adjustment = { x: .62, y: .36, zoom: .71 }
  for (const [width, height] of mapViewports) {
    const args = [width, height, config.camera.fov, config.camera.desktopOccupancy, nodes, hornBounds, calibrationTarget, undefined, hornGlow]
    const frame = frameMap(...args)
    const preview = calibrationPose(frame, adjustment)
    const exported = calibrationExport(frame, adjustment)
    const variant = width > height ? 'landscape' : 'portrait'
    assert.deepEqual(exported, { instruments: { horn: { [variant]: { camera: adjustment } } } })
    const applied = frameMap(...args, exported.instruments.horn[variant].camera)
    applied.position.forEach((value, i) => assert.ok(Math.abs(value - [preview.x, preview.y, preview.z][i]) < 1e-8))
    assert.equal(calibrationExport(frame, { ...adjustment, x: -1 }), undefined)
  }
  const { mergeCameraOverrides } = await server.ssrLoadModule('/src/dev/map-diagnostics/calibration-session.ts')
  const { originalMapCompositions } = await server.ssrLoadModule('/src/modules/orchestra-map/composition/compositions.ts')
  const original = structuredClone(originalMapCompositions())
  const effective = mergeCameraOverrides({ orchestra: {}, families: {}, instruments: {
    horn: { landscape: { camera: adjustment } },
  } })
  const expected = structuredClone(original)
  expected.instruments.horn.landscape.camera = { ...expected.instruments.horn.landscape.camera, ...adjustment }
  assert.deepEqual(effective, expected)
  assert.deepEqual(originalMapCompositions(), original)
  const blockMove = { x: .42, y: -.31 }
  const contentExport = mergeCameraOverrides({ orchestra: {}, families: {}, instruments: {
    horn: { portrait: { content: blockMove } },
  } })
  const expectedContent = structuredClone(original)
  expectedContent.instruments.horn.portrait.content = { ...expectedContent.instruments.horn.portrait.content, ...blockMove }
  assert.deepEqual(contentExport, expectedContent)
  let landscapeAnchor
  for (const [width, height] of mapViewports) {
    const frame = frameMap(width, height, config.camera.fov, config.camera.desktopOccupancy, nodes, hornBounds, calibrationTarget)
    const [x, y, z] = frame.position
    const pose = contentProjection(frame, { x, y, z })
    assert.ok(pose.unitPixels > 0)
    if (width > height) {
      const normalized = [(pose.x - frame.bounds.x) / pose.unitPixels, (pose.y - frame.bounds.y) / pose.unitPixels]
      landscapeAnchor ??= normalized
      normalized.forEach((value, i) => assert.ok(Math.abs(value - landscapeAnchor[i]) < 1e-8))
    }
  }
  for (const radius of [.001, .5]) {
    const group = groupBounds([{ position: [1, 2, 0], radius }])
    const frame = frameMap(1024, 768, config.camera.fov, config.camera.desktopOccupancy, nodes, group, instruments[0])
    assert.ok(frame.position.every(Number.isFinite) && frame.bounds.width > 0 && frame.bounds.height > 0)
  }

  const { actionDefaults, readDefinitions, resolveComposition } = await server.ssrLoadModule('/src/modules/orchestra-map/art-direction/model.ts')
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
    const screenCaption = { ...caption, screenSized: true }
    const smallProjection = compositionCaptionLayout(group, screenCaption).text
    const bigProjection = compositionCaptionLayout({ ...group, width: unit * 2, height: unit }, screenCaption).text
    assert.deepEqual([smallProjection.get('title').width, smallProjection.get('actions').width],
      [bigProjection.get('title').width, bigProjection.get('actions').width])
    assert.equal(parent.x, heading.x)
    assert.ok(Math.abs(heading.y - (parent.y + parent.height + 6)) < 1e-8)
    assert.ok(buttons.height >= 44)
    assert.ok(buttons.y + buttons.height <= group.y)
    assert.equal(buttons.width, count * buttons.height + actions.spacing * unit * (count - 1))
    assert.ok(Math.abs(buttons.y - (heading.y + heading.height + 8)) < 1e-8)
    assert.ok(Math.abs(buttons.x + buttons.width - (heading.x + heading.width)) < 1e-8)
    if (count === 1) {
      const family = compositionCaptionLayout(group, { ...caption, actions: { ...actions, besideTitle: true } }).text
      const familyTitle = family.get('title')
      const familyPin = family.get('actions')
      assert.ok(Math.abs(familyPin.x - (familyTitle.x + familyTitle.width + 32)) < 1e-8)
      assert.equal(familyPin.y, familyTitle.y)
    }
  }

  const { artworkStyle, tintMatrix, migrateMask, suppressionEllipses } = await server.ssrLoadModule('/src/modules/orchestra-map/art-direction/render.ts')
  const authored = readDefinitions({
    default: { treatment: { brightness: 1.2, contrast: 1.3 }, landscape: { illustration: { scale: 1.25 } } },
    'instrument:violin': {
      treatment: { tint: true, source: 'custom', color: '#91aebc', strength: .8, opacity: 5, brightness: 1.4, contrast: 1.6 },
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
  assert.deepEqual(JSON.parse(JSON.stringify(authored)).default, { landscape: { illustration: { scale: 1.25 } } })
  assert.deepEqual(JSON.parse(JSON.stringify(authored))['instrument:violin'].treatment,
    { tint: true, source: 'custom', color: '#91aebc', strength: .8, opacity: 1 })
  assert.equal(artworkStyle(midpoint, 'violin-tint').filter, 'url(#violin-tint)')
  assert.equal(artworkStyle(midpoint, 'violin-tint').opacity, 1)
  assert.equal(artworkStyle(resolveComposition(authored, 'instrument:horn', 1440, 900), 'horn-tint').filter, undefined)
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
  const { typographyLayout } = await server.ssrLoadModule('/src/modules/orchestra-map/art-direction/typography.ts')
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
  const { compositionSpace, compositionCamera } = await server.ssrLoadModule('/src/modules/orchestra-map/art-direction/space.ts')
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
  const { placeDescriptionCircle, descriptionNudge, layerDescriptionCircle } = await server.ssrLoadModule('/src/components/instrument-caption/description-geometry.ts')
  const wide = placeDescriptionCircle({ left: 20, top: 20, width: 900, height: 600 }, { x: 400, y: 300 },
    { width: 220, height: 120 }, { width: 190, height: 58 }, 55, [])
  assert.deepEqual(wide.center, { x: 400, y: 300 })
  assert.ok(Math.abs(wide.book.x - wide.center.x - wide.radius) < 1e-8)
  assert.equal(wide.book.y, wide.center.y)
  assert.deepEqual(wide.title, { x: wide.center.x, y: wide.center.y - wide.radius })
  const narrow = placeDescriptionCircle({ left: 16, top: 85, width: 288, height: 430 }, { x: 290, y: 200 },
    { width: 185, height: 155 }, { width: 240, height: 52 }, 55, [])
  assert.ok(narrow.center.x + 185 / 2 <= 304)
  assert.ok(narrow.title.x + 120 <= 304 && narrow.title.y - 26 >= 85)
  assert.ok(narrow.book.x + 27.5 <= 304 && narrow.book.y - 27.5 >= 85)
  assert.ok(Math.abs(Math.hypot(narrow.book.x - narrow.center.x, narrow.book.y - narrow.center.y) - narrow.radius) < 1e-8)
  const lower = placeDescriptionCircle({ left: 0, top: 0, width: 400, height: 220 }, { x: 200, y: 140 },
    { width: 125, height: 80 }, { width: 300, height: 50 }, 55, [{ left: 0, top: 0, width: 117, height: 70 }])
  assert.equal(lower.title.y, lower.center.y + lower.radius)
  const subject = { left: 200, top: 230, width: 160, height: 170 }
  const nudge = descriptionNudge(wide.center, subject, { width: 900, height: 600 })
  assert.ok(nudge.x < 0 && Math.abs(Math.hypot(nudge.x, nudge.y) - 48) < 1e-8)
  assert.deepEqual(descriptionNudge({ x: 800, y: 315 }, subject, { width: 900, height: 600 }), { x: -48, y: 0 })
  assert.deepEqual(descriptionNudge({ x: 280, y: 315 }, subject, { width: 900, height: 600 }), { x: 48, y: 0 })
  const layeredArea = { left: 0, top: 0, width: 1400, height: 800 }
  const interior = { width: 220, height: 120 }
  const heading = { width: 190, height: 58 }
  const distant = { left: 100, top: 180, width: 160, height: 240 }
  const layered = layerDescriptionCircle(wide, layeredArea, interior, heading, 55, [], distant, { x: -40, y: 0 })
  nearLayer(wide.center.x - layered.center.x, wide.radius / 2)
  nearLayer(layered.book.x - layered.center.x, wide.book.x - wide.center.x)
  assert.equal(layered.radius, wide.radius)
  assert.equal(layered.title.y, wide.title.y)
  const protectedTitle = { left: 265, top: wide.title.y - 20, width: 20, height: 40 }
  const stopped = layerDescriptionCircle(wide, layeredArea, interior, heading, 55, [protectedTitle], distant, { x: -40, y: 0 })
  nearLayer(stopped.center.x, protectedTitle.left + protectedTitle.width + heading.width / 2)
  assert.equal(layerDescriptionCircle(narrow, { left: 0, top: 0, width: 390, height: 740 },
    interior, heading, 55, [], distant, { x: -30, y: 0 }), narrow)
  function nearLayer(a, b) { assert.ok(Math.abs(a - b) < 1e-8, `${a} vs ${b}`) }
  console.log('Passed circular caption centering, perimeter placement, viewport protection and bounded subject displacement.')
  console.log('Passed six responsive compositions, centered group and union framing, zoom cap, deterministic return, miniatures, ensemble deduplication, and responsive art direction.')
} finally {
  await server.close()
}
