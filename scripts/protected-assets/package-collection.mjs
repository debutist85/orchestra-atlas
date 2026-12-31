import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, mkdtemp, readFile, realpath, rename, rm, lstat, writeFile } from 'node:fs/promises'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { encryptPinned, verifyEnvelope } from './encrypt.mjs'
import { objectKey, sha256 as hornSha, version as hornVersion } from './horn.mjs'

const source = 'reports/3d/debranding/instrument-debranding/final-collection-v2.json'
const previousPath = 'reports/3d/publication/stage-7.1-final-asset-packaging/publication-v1.json'
const directory = process.argv[2]
assert(directory && isAbsolute(directory), 'Supply an absolute private package directory outside the checkout')
const workspace = await realpath('.')
const requested = resolve(directory)
const outside = path => {
  const compared = relative(workspace, path)
  return compared === '..' || compared.startsWith('..' + sep) || isAbsolute(compared)
}
assert(outside(requested), 'The package must stay outside the workspace')
assert(outside(await realpath(resolve(requested, '..'))), 'The package parent must stay outside the workspace')
await mkdir(requested, { mode: 0o700 }).catch(error => { if (error.code !== 'EEXIST') throw error })
const target = await realpath(requested)
assert.equal(target, requested, 'Use the canonical directory path without symlinks')
assert.equal((await lstat(target)).mode & 0o777, 0o700, 'The package directory must have mode 0700')

const readJson = async path => JSON.parse(await readFile(path, 'utf8'))
const digest = buffer => createHash('sha256').update(buffer).digest('hex')
const final = await readJson(source)
assert.equal(final.version, 'meshopt-final-v2')
assert.equal(final.assets.length, 16)
assert.equal(final.assets.filter(row => row.delivery === 'protected').length, 10)
assert.equal(final.assets.filter(row => row.delivery === 'public').length, 5)
assert.equal(final.assets.find(row => row.delivery === 'unresolved').identities.join(), 'piano')
const previous = await readJson(previousPath)
const previousByPath = new Map(previous.assets.map(row => [row.cataloguePath, row]))
const output = 'reports/3d/publication/stage-7.2-publication-readiness'
const pianoDecision = {
  classification: 'owner-approved noncommercial-use interpretation',
  rationale: 'Standalone free educational experience with no product or service sales, advertising, affiliate links or paywalls. It may identify its creator, link to the creator’s personal website and be showcased in a job-seeking portfolio.',
  residualUncertainty: 'The exact source-time evidence and the application of NonCommercial to portfolio use remain subject to review. This interpretation is not formal legal clearance.',
  adaptedModelLicence: 'CC BY-NC-SA 4.0',
  adaptedModelLicenceUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
}
await mkdir(output, { recursive: true })
const record = async (path, data, options) => writeFile(path, JSON.stringify(data, null, 2) + '\n', options)

async function packageAsset(name, input, pin, existing = false) {
  const stable = name + '-' + pin.sha256.slice(0, 16)
  const location = join(target, stable)
  let entry
  try { entry = await readJson(join(location, 'package.json')) }
  catch (error) {
    if (error.code !== 'ENOENT' || existing) throw error
    const temporary = await mkdtemp(join(target, '.pending-'))
    try {
      const key = randomBytes(32)
      const { encrypted, manifest } = await encryptPinned(input, key, pin)
      const id = stable + '-' + manifest.ciphertext.sha256.slice(0, 16)
      const file = id + '.aesgcm'
      await writeFile(join(temporary, file), encrypted, { mode: 0o600, flag: 'wx' })
      await writeFile(join(temporary, 'asset-key'), key.toString('base64') + '\n', { mode: 0o600, flag: 'wx' })
      await record(join(temporary, 'package.json'), { id, file, ...manifest }, { mode: 0o600, flag: 'wx' })
      await rename(temporary, location).catch(error => {
        if (error.code !== 'EEXIST' && error.code !== 'ENOTEMPTY') throw error
      })
    } finally { await rm(temporary, { recursive: true, force: true }) }
    entry = await readJson(join(location, 'package.json'))
  }
  for (const [file, mode] of [[location, 0o700], [join(location, 'package.json'), 0o600], [join(location, entry.file), 0o600]]) {
    const details = await lstat(file)
    assert(!details.isSymbolicLink() && details.uid === process.getuid() && (details.mode & 0o777) === mode, 'Private package permissions or ownership changed')
  }
  assert.deepEqual(entry.plaintext, pin)
  const id = stable + '-' + entry.ciphertext.sha256.slice(0, 16)
  assert.equal(entry.id, id)
  assert.equal(entry.file, id + '.aesgcm')
  const keyFile = join(location, 'asset-key')
  assert.equal((await lstat(keyFile)).mode & 0o777, 0o600)
  const key = (await readFile(keyFile, 'utf8')).trim()
  assert.match(key, /^[A-Za-z0-9+/]{43}=$/)
  const envelope = await readFile(join(location, entry.file))
  assert.equal(envelope.length, entry.ciphertext.bytes)
  assert.equal(digest(envelope), entry.ciphertext.sha256)
  await verifyEnvelope(envelope, Buffer.from(key, 'base64'), pin)
  return { entry, key }
}

const oldSecretFile = join(target, 'worker-secrets.json')
assert.equal((await lstat(oldSecretFile)).mode & 0o777, 0o600)
const oldKeyMap = JSON.parse((await readJson(oldSecretFile)).ATLAS_COLLECTION_KEYS)
const historicalPackages = previous.assets.filter(row => row.packageFile)
assert.equal(Object.keys(oldKeyMap).length, historicalPackages.length)
for (const row of historicalPackages) {
  const name = basename(row.cataloguePath, '.glb')
  const { entry, key } = await packageAsset(name, null, row.plaintext, true)
  assert(entry.id === row.id && entry.ciphertext.sha256 === row.ciphertext.sha256 && oldKeyMap[row.id] === key, 'Stage 7.1 package verification failed')
}

const assets = []
const allowlist = {}
const keys = {}
for (const row of final.assets) {
  const { path, sha256, bytes, geometryCompression } = row.runtime
  assert(/^3d\/instrument-pack-staging\/meshopt-final-v[12]\//.test(path) && !path.includes('..'))
  const input = await readFile(join('public', path))
  const pin = { sha256, bytes }
  assert.equal(input.length, bytes)
  assert.equal(digest(input), sha256)
  const name = basename(row.cataloguePath, '.glb')
  const file = 'public/' + path
  const old = previousByPath.get(row.cataloguePath)
  const isPiano = name === 'piano'
  if (!isPiano && name !== 'trombone') assert.deepEqual(pin, old.plaintext)
  if (name === 'trombone') assert.notEqual(pin.sha256, old.plaintext.sha256)
  const publicMetadata = {
    cataloguePath: row.cataloguePath, identities: row.identities, shared: row.shared, delivery: isPiano ? 'public' : row.delivery,
    plaintext: pin, original: row.original, geometryCompression, textureHistory: row.textureHistory,
    attribution: row.attribution, publicationRequirements: row.publicationRequirements,
  }
  if (row.modificationNotice) publicMetadata.modificationNotice = row.modificationNotice
  if (isPiano) {
    publicMetadata.rightsDecision = pianoDecision
    publicMetadata.publicationRequirements = [
      'Publish the adapted GLB and its attribution notice under CC BY-NC-SA 4.0',
      'Retain the attribution, source evidence and modification history',
      'Validate physical mobile rendering and real-audio continuity',
    ]
  }
  if (publicMetadata.delivery === 'public') {
    const suffix = geometryCompression === 'none' ? '.glb' : '.meshopt.glb'
    const route = old?.route ?? '3d/runtime/final-v2/' + name + '-' + sha256.slice(0, 16) + suffix
    const notice = route + '.attribution.json'
    const credits = await Promise.all(row.attribution.map(credit => readJson(isPiano ? row.modificationNoticePath : credit.reference)))
    await record(join(output, basename(notice)), { ...publicMetadata, credits })
    assets.push({ ...publicMetadata, file, route, objectKey: 'assets/' + route,
      attributionObjectKey: 'assets/' + notice, attributionFile: join(output, basename(notice)) })
  } else if (name === 'horn') {
    assert.equal(sha256, hornSha)
    assets.push({ ...publicMetadata, id: hornVersion, route: '__asset-experiment/c/' + hornVersion + '.meshopt.glb',
      objectKey: objectKey.c, existing: true, envelope: 'OA55',
      ciphertext: { bytes: bytes + 32, sha256: '19cb3ad6a197c1d3bb63c00c4faafcd38436b58098f7cb29c9a9bf784ea6d8f7' },
      verification: 'Existing pilot authenticated readback, Safari decryption and Inspector integration' })
  } else {
    const { entry, key } = await packageAsset(name, input, pin, name !== 'trombone')
    if (name === 'trombone') assert(!Object.values(oldKeyMap).includes(key), 'Trombone must have an independent key')
    const object = name === 'trombone' ? 'assets/runtime/final-v2/' + entry.file : old.objectKey
    allowlist[entry.id] = { object, bytes: entry.ciphertext.bytes }
    keys[entry.id] = key
    assets.push({ ...publicMetadata, ...entry, packageFile: name + '-' + sha256.slice(0, 16) + '/' + entry.file,
      route: '__assets/' + entry.id + '/c/model.glb', objectKey: object })
  }
}
assert.equal(assets.length, 16)
assert.equal(assets.filter(row => row.delivery === 'public').length, 6)
assert.equal(new Set(assets.flatMap(row => row.identities)).size, 17)
assert.equal(Object.keys(allowlist).length, 9)
assert.equal(new Set(Object.values(keys)).size, 9)
const secretFile = join(target, 'worker-secrets-v2.json')
const secretInput = { ATLAS_COLLECTION_KEYS: JSON.stringify(keys) }
try { await record(secretFile, secretInput, { mode: 0o600, flag: 'wx' }) }
catch (error) {
  if (error.code !== 'EEXIST') throw error
  assert.equal((await lstat(secretFile)).mode & 0o777, 0o600)
  assert((await readJson(secretFile)).ATLAS_COLLECTION_KEYS === secretInput.ATLAS_COLLECTION_KEYS, 'Existing v2 secret input differs')
}
// Only the two generated route maps belong in the repository. Neither includes keys.
await record('scripts/protected-assets/collection-allowlist-v2.json', allowlist)
await record('scripts/protected-assets/collection-routes-v2.json', Object.fromEntries(assets.map(
  row => [row.cataloguePath, { delivery: row.delivery, path: row.route }],
)))
await record(join(output, 'publication-v2.json'), { version: final.version, status: 'pending-owner-approval', assets })
console.log('Verified 16 staged GLBs. Independently decrypted 9 private packages, retained the existing Horn, and prepared 6 public entries.')
