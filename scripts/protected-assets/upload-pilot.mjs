import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { objectKey, sha256, size, version } from './horn.mjs'

const [directory, account] = process.argv.slice(2)
assert(directory && /^[a-f0-9]{32}$/.test(account ?? ''), 'Provide the prepared directory and confirmed account ID')
assert(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY, 'Missing scoped S3 credentials')
const file = join(directory, version + '.aesgcm')
const manifest = JSON.parse(readFileSync(file + '.json', 'utf8'))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const ciphertext = readFileSync(file)
assert.equal(manifest.plaintext.sha256, sha256)
assert.equal(ciphertext.length, size + 32)
assert.equal(digest(ciphertext), manifest.ciphertext.sha256)
const url = `https://${account}.r2.cloudflarestorage.com/orchestra-atlas-protected/${objectKey.c}`

function request(options, authorized = true) {
  const credential = process.env.AWS_ACCESS_KEY_ID + ':' + process.env.AWS_SECRET_ACCESS_KEY
  const result = spawnSync('/usr/bin/curl', [
    '--disable', '--silent', '--show-error', '--max-time', '45', '--proto', '=https',
    '--write-out', '%{http_code}', ...(authorized ? ['--aws-sigv4', 'aws:amz:auto:s3', '--config', '-'] : []),
    ...options, url,
  ], { input: authorized ? 'user = ' + JSON.stringify(credential) + '\n' : undefined,
    env: { PATH: process.env.PATH }, maxBuffer: 8 * 1024 * 1024 })
  assert.equal(result.status, 0, 'S3 transport failed')
  return { status: Number(result.stdout.subarray(-3).toString()), body: result.stdout.subarray(0, -3) }
}

const head = request(['--head'])
console.log('Scoped object HEAD:', head.status)
assert([200, 404].includes(head.status), 'S3 bucket access or endpoint requires review')
if (head.status === 404) {
  const put = request(['--upload-file', file, '--header', 'If-None-Match: *',
    '--header', 'Content-Type: application/octet-stream'])
  console.log('Create-only PUT:', put.status)
  assert([200, 409, 412].includes(put.status), 'Conditional upload failed')
}
const get = request([])
assert.equal(get.status, 200, 'Authenticated verification read failed')
assert.equal(digest(get.body), manifest.ciphertext.sha256, 'Existing or uploaded object differs from the prepared package')
const anonymous = request([], false)
const code = /<Code>([A-Za-z0-9]+)<\/Code>/.exec(anonymous.body.toString())?.[1]
console.log('Anonymous S3 status:', anonymous.status, code ?? '')
assert([401, 403, 404].includes(anonymous.status) ||
  (anonymous.status === 400 && ['InvalidArgument', 'InvalidRequest', 'AccessDenied'].includes(code)),
'Anonymous S3 request did not return a denial')
console.log('Stored ciphertext SHA-256:', manifest.ciphertext.sha256)
console.log('Anonymous S3 access denied.')
