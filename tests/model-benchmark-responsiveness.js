(() => {
  // Created only in a diagnostic page. Keep per-frame work to one timestamp write.
  const buffer = new Float64Array(16384)
  const longTasks = []
  let count = 0, frame, startMs, endMs, observer
  const recordTasks = entries => {
    for (const entry of entries) longTasks.push({ startMs: entry.startTime, durationMs: entry.duration })
  }
  const sample = timestamp => {
    if (count < buffer.length) buffer[count++] = timestamp
    frame = requestAnimationFrame(sample)
  }
  window.atlasModelResponsiveness = {
    start() {
      if (startMs !== undefined) return
      startMs = performance.now()
      if (window.PerformanceObserver?.supportedEntryTypes.includes('longtask')) {
        observer = new PerformanceObserver(list => recordTasks(list.getEntries()))
        observer.observe({ type: 'longtask' })
      }
      frame = requestAnimationFrame(sample)
    },
    stop(timeMs) {
      if (startMs === undefined || endMs !== undefined) return
      endMs = timeMs
      cancelAnimationFrame(frame)
    },
    export() {
      if (observer) {
        recordTasks(observer.takeRecords())
        observer.disconnect()
      }
      return { startMs, endMs, frames: Array.from(buffer.subarray(0, count)), truncated: count === buffer.length,
        longTasksSupported: Boolean(observer), longTasks, visibility: document.visibilityState }
    },
  }
})()
