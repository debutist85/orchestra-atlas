const excerptId = 'beethoven-7th-2nd'
const manifest = { version: 1, excerptId, duration: 90, chunkDuration: 15, chunkCount: 6,
  stems: ['full_orchestra', 'strings', 'brass', 'woodwinds', 'cello', 'horn', 'flute'] }
const profile = { version: 2, excerptId, duration: 90, sampleInterval: 15, analysisByKey: {},
  instruments: {}, instrumentsShared: {}, orchestra: [0] }

// 15 seconds of mono 16-bit PCM silence. The browser does its normal network
// request and native decode. No recording is loaded from a media origin.
const samples = 15 * 16000
const wav = Buffer.alloc(44 + samples * 2)
wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4)
wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16)
wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22)
wav.writeUInt32LE(16000, 24); wav.writeUInt32LE(32000, 28)
wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34)
wav.write('data', 36); wav.writeUInt32LE(samples * 2, 40)

export function startupAudioFixture(request, response, next) {
  const path = request.url?.split('?')[0] ?? ''
  if (!path.includes('/audio/' + excerptId + '/')) return next()
  let body
  let type = 'application/json'
  if (path.endsWith('/stems/chunks/manifest.json')) body = Buffer.from(JSON.stringify(manifest))
  else if (/\/stems\/chunks\/[^/]+\/\d+\.m4a$/.test(path)) {
    body = wav
    type = 'audio/wav'
  } else if (path.includes('/activity/')) body = Buffer.from(JSON.stringify(profile))
  if (!body) {
    response.statusCode = 404
    response.end()
    return
  }
  response.setHeader('Content-Type', type)
  response.setHeader('Content-Length', body.byteLength)
  response.setHeader('Cache-Control', 'no-store')
  response.end(body)
}
