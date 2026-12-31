const formats = {
  raw: ['studio-r186.rgba16f', null],
  gzip: ['format-gzip.bin', 'gzip'],
  deflate: ['format-deflate.bin', 'deflate'],
  brotli: ['format-brotli.bin', 'brotli'],
}

export async function compareFormats() {
  const size = 768 * 1024 * 8
  const root = '/reports/3d/studio/experiment-2-studio/'
  const reference = new Uint8Array(await fetch(root + formats.raw[0]).then(r => r.arrayBuffer()))
  if (reference.byteLength !== size) throw Error('Missing reference')
  const rows = []
  for (const [name, [file, format]] of Object.entries(formats)) {
    const encoded = await fetch(root + file).then(r => r.arrayBuffer())
    const timings = []
    let differs = 0
    try {
      for (let run = 0; run < 7; run++) {
        const start = performance.now()
        let result
        if (!format) result = new Uint8Array(encoded)
        else {
          const reader = new Blob([encoded]).stream().pipeThrough(new DecompressionStream(format)).getReader()
          result = new Uint8Array(size)
          let offset = 0
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            result.set(value, offset)
            offset += value.byteLength
          }
          if (offset !== size) throw Error('Unexpected decoded length')
        }
        timings.push(performance.now() - start)
        if (run === 0) for (let i = 0; i < reference.length; i++) differs += Number(result[i] !== reference[i])
      }
      rows.push({ name, encodedBytes: encoded.byteLength, decodedBytes: size, timings, differs,
        applicationBufferBytes: format ? encoded.byteLength + size : size })
    } catch (error) {
      rows.push({ name, encodedBytes: encoded.byteLength, unavailable: String(error) })
    }
  }
  return rows
}
