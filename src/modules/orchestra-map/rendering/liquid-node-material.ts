import * as THREE from 'three'
import { coreTint, filledBloomEmission, focusedCoreLiftScale, liquidOrbConfig, musicalBloomLift, musicalCoreLift } from '../activity-visualization/config'
import { createLiquidMaterial } from '../activity-visualization/shader'
import { advanceBrightnessEnvelope, brightnessSignal } from '../activity-visualization/brightness-envelope'
import type { OrchestraVisualSettings, OrchestraInstrument } from '../config'
import type { OrchestraPosition } from './seating'
import type { SectionVisualState } from './visual-state'
import type { AudibleActivity } from './audio-highlight'
import { familySections, type NavigationState } from '../navigation/navigation'

// Picking and seating retain the original proxy. Both visible passes share its
// transforms and palette; the bloom pass packs disc coverage into alpha.
export function createLiquidNodes(source: THREE.InstancedMesh, nodes: OrchestraPosition[], interaction: OrchestraVisualSettings['interaction']) {
  const extent = liquidOrbConfig.rendering.halfExtent * 2
  const geometry = new THREE.PlaneGeometry(extent, extent)
  geometry.setAttribute('nodePalette', source.geometry.getAttribute('nodePalette'))
  const light = new THREE.InstancedBufferAttribute(new Float32Array(nodes.length * 4), 4).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('orbLight', light)
  const hover = new THREE.InstancedBufferAttribute(new Float32Array(nodes.length), 1).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('orbHover', hover)
  const layer = new THREE.InstancedBufferAttribute(new Float32Array(nodes.length), 1).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('orbForeground', layer)
  const material = createLiquidMaterial(true, true)
  const bloomMaterial = material.clone()
  bloomMaterial.defines.ORB_BLOOM_SOURCE = 1
  const discMaterial = material.clone()
  material.defines.ORB_HOVER_OUTLINE = 1
  // The foreground pass needs only the disc and its antialiased edge, not
  // the much larger halo quad. Attributes and transforms remain shared.
  const discExtent = 1.02
  const discGeometry = new THREE.PlaneGeometry(discExtent * 2, discExtent * 2)
  discGeometry.setAttribute('nodePalette', geometry.getAttribute('nodePalette'))
  discGeometry.setAttribute('orbLight', light)
  discGeometry.setAttribute('orbForeground', layer)
  discMaterial.uniforms.halfExtent.value = discExtent
  const discMesh = new THREE.InstancedMesh(discGeometry, discMaterial, nodes.length)
  discMesh.layers.set(1)
  const mesh = new THREE.InstancedMesh(geometry, material, nodes.length)
  const bloomMesh = new THREE.InstancedMesh(geometry, bloomMaterial, nodes.length)
  for (const batch of [mesh, bloomMesh, discMesh]) {
    batch.instanceMatrix = source.instanceMatrix
    batch.frustumCulled = false
  }
  // Split by semantic layer without reordering the picking proxy or copying
  // instance data. Only the populated layer submits a draw for each pass.
  const frontMaterial = material.clone()
  delete frontMaterial.defines.ORB_HOVER_OUTLINE
  const frontBloomMaterial = bloomMaterial.clone()
  const frontDiscMaterial = material.clone()
  const foreground = {
    mesh: new THREE.InstancedMesh(geometry, frontMaterial, nodes.length),
    bloomMesh: new THREE.InstancedMesh(geometry, frontBloomMaterial, nodes.length),
    discMesh: new THREE.InstancedMesh(geometry, frontDiscMaterial, nodes.length),
  }
  for (const batch of Object.values(foreground)) {
    batch.material.uniforms.orbDrawLayer.value = 1
    batch.material.depthTest = false
    batch.instanceMatrix = source.instanceMatrix
    batch.renderOrder = 1
    batch.frustumCulled = false
    batch.visible = false
  }
  foreground.discMesh.layers.set(2)
  // Draw the foreground hover outline once, in the post-bloom disc pass.
  const tracks = new Map([...new Set(nodes.map(node => node.instrument))].map(id => [id, {
    intensity: 0, pulse: 0, core: 0, bloom: 0,
  }]))
  const focus = source.geometry.getAttribute('nodeFocus') as THREE.InstancedBufferAttribute
  const idle = source.geometry.getAttribute('nodeIdle') as THREE.InstancedBufferAttribute
  return {
    mesh, bloomMesh, discMesh, foreground,
    clearHover() {
      if (!hover.array.some(Boolean)) return
      hover.array.fill(0)
      hover.needsUpdate = true
    },
    setPixelRatio(ratio: number) {
      material.uniforms.orbPixelRatio.value = ratio
      frontDiscMaterial.uniforms.orbPixelRatio.value = ratio
    },
    reset() { for (const envelope of tracks.values()) { envelope.intensity = 0; envelope.pulse = 0 } },
    update(delta: number, state: SectionVisualState, reducedMotion: boolean, activity: ReadonlyMap<OrchestraInstrument, AudibleActivity>, navigation: NavigationState = { level: 'orchestra' }, rootIdle = false, wavingInstrument?: OrchestraInstrument, inactiveOpacity = 1, suppression?: ReadonlyMap<string, number>, contextOpacity = 0, outlined?: true | OrchestraInstrument) {
      const { filled, brightnessResponse } = liquidOrbConfig
      let changing = false
      let dirty = false
      let layerDirty = false
      let hoverDirty = false
      const hoverStep = reducedMotion || liquidOrbConfig.hover.durationMs <= 0
        ? 1 : delta * 1000 / liquidOrbConfig.hover.durationMs
      let foregroundCount = 0
      for (const [id, envelope] of tracks) {
        const audible = id ? activity.get(id) : undefined
        const target = !reducedMotion && audible?.active ? audible.intensity : 0
        const attack = !reducedMotion && audible?.active ? audible.attack ?? 0 : 0
        if (reducedMotion) { envelope.intensity = 0; envelope.pulse = 0 }
        else advanceBrightnessEnvelope(envelope, target, attack, delta, brightnessResponse)
        if (Math.abs(envelope.intensity - target) < .0001) envelope.intensity = target
        if (Math.abs(envelope.pulse - attack) < .0001) envelope.pulse = attack
        changing ||= envelope.intensity !== target || envelope.pulse !== attack
        const signal = brightnessSignal(envelope, brightnessResponse)
        envelope.core = musicalCoreLift(signal, filled)
        envelope.bloom = musicalBloomLift(signal, filled)
      }
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i]
        const foregroundNode = !!node.instrument && (node.instrument === wavingInstrument
          || (navigation.level === 'instrument' && node.instrument === navigation.instrumentId))
        const targetLayer = Number(foregroundNode)
        foregroundCount += targetLayer
        if (layer.getX(i) !== targetLayer) { layer.setX(i, targetLayer); layerDirty = true }
        const envelope = tracks.get(node.instrument)!
        const dim = THREE.MathUtils.clamp(Math.max(-state.emphasis, 1 - focus.getX(i)), 0, 1)
        const selected = navigation.level !== 'orchestra' && familySections(navigation.familyId).includes(node.sectionId)
          && (navigation.level === 'family' || node.instrument === navigation.instrumentId)
        const idleBoost = Math.max(0, focus.getX(i) - 1) / Math.max(.001, interaction.selectedInstrumentHoveredIntensity / interaction.familyIntensity - 1)
        const decorative = (navigation.level === 'orchestra' ? Number(rootIdle) : THREE.MathUtils.clamp(idleBoost, 0, 1))
          * (navigation.level === 'instrument' ? liquidOrbConfig.constellation.instrumentLoadingMultiplier : 1)
        const dimmedBrightness = 1 + (liquidOrbConfig.states.dimmed.opacity - 1) * dim
        const fade = THREE.MathUtils.lerp(dimmedBrightness, 1, contextOpacity)
        const brightness = filled.brightness * fade * idle.getX(i)
          * (selected ? liquidOrbConfig.states.selected.brightnessMultiplier : 1)
          * (1 + filled.idleBrightnessBoost * decorative)
        const targetHover = Number(outlined === true || (outlined !== undefined && node.instrument === outlined))
        const previousHover = hover.getX(i)
        if (previousHover !== targetHover) {
          const nextHover = Math.fround(targetHover
            ? Math.min(1, previousHover + hoverStep)
            : Math.max(0, previousHover - hoverStep))
          if (previousHover !== nextHover) { hover.setX(i, nextHover); hoverDirty = true }
          changing ||= nextHover !== targetHover
        }

        const lift = envelope.core * (selected ? focusedCoreLiftScale : 1)
        const x = Math.fround(brightness * (1 + lift))
        const tint = Math.fround(coreTint(lift))
        // Bloom takes the navigation-adjusted base and its own response.
        // Core lift and its neutral component stay out of the colored halo.
        const bloom = filledBloomEmission(brightness, envelope.bloom, filled, fade, decorative)
        const mapOpacity = state.opacity * (1 + (inactiveOpacity - 1) * dim) * (suppression?.get(node.id) ?? 1)
        const y = Math.fround(bloom), z = Math.fround(Math.max(mapOpacity, contextOpacity))
        if (light.getX(i) !== x || light.getY(i) !== y || light.getZ(i) !== z || light.getW(i) !== tint) {
          light.setXYZW(i, x, y, z, tint)
          dirty = true
        }
      }
      if (dirty) light.needsUpdate = true
      if (layerDirty) layer.needsUpdate = true
      if (hoverDirty) hover.needsUpdate = true
      mesh.visible = bloomMesh.visible = discMesh.visible = foregroundCount < nodes.length
      foreground.mesh.visible = foreground.bloomMesh.visible = foreground.discMesh.visible = foregroundCount > 0
      return changing
    },
  }
}
