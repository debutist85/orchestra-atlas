(() => {
  // Native Web Audio timing with silent buffers, for browsers without the
  // Chromium fixture injector. Every recording request stays synthetic.
  const options = new URLSearchParams(location.search)
  if (globalThis.__atlasSyntheticAudio || options.has('silent-audio')) {
    const excerptId = 'beethoven-7th-2nd'
    const manifest = { version: 1, excerptId, duration: 90, chunkDuration: 15, chunkCount: 6,
      stems: ['full_orchestra', 'strings', 'brass', 'woodwinds', 'cello', 'horn', 'flute'] }
    const ensembleActivity = options.has('ensemble-activity')
    if (ensembleActivity) {
      manifest.stems.push('violin', 'viola', 'contrabass', 'trumpet', 'oboe', 'clarinet', 'bassoon', 'timpani')
      const key = 'orchestra-atlas.personal-ensemble'
      let saved = JSON.stringify({ version: 2, selectedInstrumentIds: ['violin', 'viola', 'cello', 'doubleBass', 'horn'] })
      const { getItem, setItem } = Storage.prototype
      Storage.prototype.getItem = function(name) { return name === key ? saved : getItem.call(this, name) }
      Storage.prototype.setItem = function(name, value) { if (name === key) saved = value; else setItem.call(this, name, value) }
    }
    const curve = level => Array.from({ length: 180 }, (_, index) => {
      const time = index / 2
      if (time < 10) return level
      return level * (.55 + .45 * Math.cos(time * 4))
    })
    const instruments = ensembleActivity ? Object.fromEntries(Object.entries({
      violin: .16, viola: .08, cello: 1, doubleBass: .38, horn: 1, flute: .75,
      trumpet: .8, oboe: .7, clarinet: .3, bassoon: .55, timpani: .65,
    }).map(([id, level]) => [id, curve(level)])) : {}
    const nativeFetch = window.fetch
    window.fetch = (input, options) => {
      const path = new URL(input instanceof Request ? input.url : input, location.href).pathname
      if (path.endsWith('/stems/chunks/manifest.json')) return Promise.resolve(Response.json(manifest))
      if (path.includes('/stems/chunks/')) return Promise.resolve(new Response(
        new Uint8Array(1), { headers: { 'Content-Type': 'audio/mp4' } },
      ))
      if (path.includes('/activity/')) return Promise.resolve(Response.json({
        version: 2, excerptId, duration: 90, sampleInterval: ensembleActivity ? .5 : 15, analysisByKey: {},
        instruments, instrumentsShared: {}, orchestra: [0],
      }))
      return nativeFetch(input, options)
    }
    window.silentContexts = []
    window.AudioContext = class extends window.AudioContext {
      constructor() { super(); window.silentContexts.push(this) }
      async decodeAudioData() { return this.createBuffer(2, 15 * this.sampleRate, this.sampleRate) }
    }
  }
})()
