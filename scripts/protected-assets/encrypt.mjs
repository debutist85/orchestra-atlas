import assert from 'node:assert/strict'
import { createCipheriv, createHash, randomBytes, webcrypto } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { pinnedFile, sha256, size } from './horn.mjs'

const digest = buffer => createHash('sha256').update(buffer).digest('hex')

export async function readPinnedHorn() {
  const input = await readFile(pinnedFile)
  assert.equal(input.length, size)
  assert.equal(digest(input), sha256)
  return input
}

export async function encryptPinned(input, key, pin) {
  assert.equal(input.length, pin.bytes)
  assert.equal(digest(input), pin.sha256)
  assert.equal(key.length, 32)
  const header = Buffer.concat([Buffer.from('OA55'), randomBytes(12)])
  const cipher = createCipheriv('aes-256-gcm', key, header.subarray(4))
  cipher.setAAD(header)
  const encrypted = Buffer.concat([header, cipher.update(input), cipher.final(), cipher.getAuthTag()])

  await verifyEnvelope(encrypted, key, pin)
  return { encrypted, manifest: {
    envelope: 'OA55', plaintext: pin,
    ciphertext: { sha256: digest(encrypted), bytes: encrypted.length },
  } }
}

export async function verifyEnvelope(encrypted, key, pin) {
  assert.equal(encrypted.length, pin.bytes + 32)
  assert.equal(encrypted.subarray(0, 4).toString(), 'OA55')
  const header = encrypted.subarray(0, 16)
  const cryptoKey = await webcrypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt'])
  const decoded = await webcrypto.subtle.decrypt({
    name: 'AES-GCM', iv: header.subarray(4), additionalData: header,
  }, cryptoKey, encrypted.subarray(header.length))
  assert.equal(digest(Buffer.from(decoded)), pin.sha256)
}

export function encryptHorn(input, key) {
  return encryptPinned(input, key, { sha256, bytes: size })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2]
  assert(output, 'Usage: node scripts/protected-assets/encrypt.mjs <new-output-file>')
  const key = Buffer.from(process.env.ATLAS_HORN_KEY ?? '', 'base64')
  const { encrypted, manifest } = await encryptHorn(await readPinnedHorn(), key)
  await writeFile(output, encrypted, { flag: 'wx', mode: 0o600 })
  await writeFile(output + '.json', JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
}
