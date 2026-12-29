import { rampValue, type GainRamp } from './playback-transition'

export function audibleContextTime(context: AudioContext) {
  return context.currentTime - (context.outputLatency || context.baseLatency || 0)
}

// Keep the part of audio automation that can still be heard through the
// output buffer. A future ramp must leave the preceding interval readable.
export function createGainEnvelope(initial: number) {
  const ramps: GainRamp[] = []
  const at = (time: number) => {
    for (let index = ramps.length - 1; index >= 0; index--) {
      const ramp = ramps[index]
      if (time >= ramp.start) return rampValue(ramp, time)
    }
    return initial
  }
  return {
    at,
    reset(value: number) {
      initial = value
      ramps.length = 0
    },
    automate(param: AudioParam, context: AudioContext, target: number, when: number, duration: number) {
      const start = Math.max(when, context.currentTime)
      let from = at(start)
      if (typeof param.cancelAndHoldAtTime === 'function') {
        param.cancelAndHoldAtTime(start)
      } else {
        // Preserve the existing fallback and observe the value it schedules.
        from = param.value
        param.cancelScheduledValues(start)
        param.setValueAtTime(from, start)
      }
      if (duration > 0) param.linearRampToValueAtTime(target, start + duration)
      else param.setValueAtTime(target, start)

      while (ramps.length && ramps[ramps.length - 1].start >= start) ramps.pop()
      ramps.push({ from, to: target, start, duration })
      const cutoff = audibleContextTime(context)
      const retain = ramps.findLastIndex(ramp => ramp.start <= cutoff)
      if (retain > 0) ramps.splice(0, retain)
    },
  }
}
