import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const root = new URL('../../', import.meta.url)
const [operation, secretsFile, ...extra] = process.argv.slice(2)
const commands = operation === 'list' && !secretsFile && !extra.length
  ? ['deployments', 'list']
  : operation === 'deploy' && secretsFile && !extra.length
    ? ['deploy', '--no-autoconfig', '--keep-vars', '--secrets-file', secretsFile]
    : undefined
if (!commands) throw new Error('Usage: node scripts/protected-assets/wrangler.mjs list | deploy <private-secrets-file>')

const { ATLAS_WORKER_DEPLOYMENT_TOKEN: token } = parseEnv(readFileSync(new URL('.env.cloudflare.local', root), 'utf8'))
const { R2_PRIVATE_ACCOUNT_ID: account } = parseEnv(readFileSync(new URL('.env.local', root), 'utf8'))
if (!token || /\s/.test(token)) throw new Error('Missing or invalid ATLAS_WORKER_DEPLOYMENT_TOKEN')
if (!/^[a-f0-9]{32}$/i.test(account ?? '')) throw new Error('Missing or invalid Cloudflare account ID')

const executable = process.env.ATLAS_WRANGLER_BIN ?? 'wrangler'
const config = fileURLToPath(new URL('wrangler.toml', import.meta.url))
const result = spawnSync(executable, [...commands, '--config', config], {
  env: {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    TMPDIR: process.env.TMPDIR,
    CLOUDFLARE_API_TOKEN: token,
    CLOUDFLARE_ACCOUNT_ID: account,
    WRANGLER_SEND_METRICS: 'false',
    CI: 'true',
  },
  encoding: 'utf8',
})
if (result.error) throw new Error('Unable to launch Wrangler. Put Wrangler on PATH or set ATLAS_WRANGLER_BIN.')
process.stdout.write(result.stdout.replaceAll(token, '[redacted]'))
process.stderr.write(result.stderr.replaceAll(token, '[redacted]'))
process.exitCode = result.status ?? 1
