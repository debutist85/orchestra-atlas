// The archive is small and contains only UTF-8 JSON. Use ZIP's stored format
// so creating a download stays synchronous within the keyboard activation.
export function storedZip(files: Readonly<Record<string, string>>) {
  const encoder = new TextEncoder()
  const records = Object.entries(files).map(([path, text]) => ({
    name: encoder.encode(path), data: encoder.encode(text),
  }))
  const localSize = records.reduce((sum, { name, data }) => sum + 30 + name.length + data.length, 0)
  const directorySize = records.reduce((sum, { name }) => sum + 46 + name.length, 0)
  const bytes = new Uint8Array(localSize + directorySize + 22)
  const view = new DataView(bytes.buffer)
  const u16 = (offset: number, value: number) => view.setUint16(offset, value, true)
  const u32 = (offset: number, value: number) => view.setUint32(offset, value, true)
  let local = 0
  let central = localSize
  for (const { name, data } of records) {
    let crc = ~0
    for (const byte of data) {
      crc ^= byte
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
    }
    const header = (offset: number) => {
      u16(offset, 20)
      u16(offset + 2, 0x800) // UTF-8
      u16(offset + 8, 33) // DOS date, 1980-01-01
      u32(offset + 10, ~crc)
      u32(offset + 14, data.length)
      u32(offset + 18, data.length)
      u16(offset + 22, name.length)
    }
    u32(local, 0x04034b50)
    header(local + 4)
    bytes.set(name, local + 30)
    bytes.set(data, local + 30 + name.length)
    u32(central, 0x02014b50)
    u16(central + 4, 20)
    header(central + 6)
    u32(central + 42, local)
    bytes.set(name, central + 46)
    local += 30 + name.length + data.length
    central += 46 + name.length
  }
  u32(central, 0x06054b50)
  u16(central + 8, records.length)
  u16(central + 10, records.length)
  u32(central + 12, directorySize)
  u32(central + 16, localSize)
  return bytes
}
