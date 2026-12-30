import { objectKey, size, version } from './horn.mjs'

const ttl = 120
const encoder = new TextEncoder()
const base64url = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
const signingKey = secret => crypto.subtle.importKey(
  'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'],
)

async function issue(key, variant, now) {
  const claims = version + '.' + variant + '.' + (now + ttl)
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(claims))
  return claims + '.' + base64url(new Uint8Array(mac))
}

async function valid(key, token, variant, now) {
  const parts = token?.match(/^([a-z0-9-]+)\.([bc])\.(\d{10})\.([A-Za-z0-9_-]{43})$/)
  if (!parts || parts[1] !== version || parts[2] !== variant || Number(parts[3]) <= now || Number(parts[3]) > now + ttl) return false
  const mac = Uint8Array.from(atob(parts[4].replaceAll('-', '+').replaceAll('_', '/')), character => character.charCodeAt(0))
  return base64url(mac) === parts[4] && crypto.subtle.verify('HMAC', key, mac, encoder.encode(parts.slice(1, 4).join('.')))
}

export async function deliver(request, env, now = Math.floor(Date.now() / 1000)) {
  const url = new URL(request.url)
  const headers = {
    'Cache-Control': 'private, no-store', Vary: 'Origin',
    'Timing-Allow-Origin': env.ALLOWED_ORIGIN,
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  }
  const reply = (status, body = null, extra = {}) => new Response(body, {
    status, headers: { ...headers, ...extra },
  })
  const match = url.pathname.match(/^\/__asset-experiment\/([bc])\/(session|horn-[a-f0-9]{16}\.meshopt\.glb)$/)
  if (!match || url.search || (match[2] !== 'session' && match[2] !== version + '.meshopt.glb')) return reply(404)
  const [, variant, action] = match
  if (env.ASSET_VARIANT && variant !== env.ASSET_VARIANT) return reply(404)
  const method = action === 'session' ? 'POST' : 'GET'
  const origin = request.headers.get('Origin')
  // Browsers omit Origin on same-origin GET. Deployed cross-origin requests must supply it.
  if (origin !== env.ALLOWED_ORIGIN &&
      !(origin === null && method === 'GET' && url.origin === env.ALLOWED_ORIGIN)) return reply(403)
  headers['Access-Control-Allow-Origin'] = env.ALLOWED_ORIGIN
  if (request.method === 'OPTIONS') {
    if (request.headers.get('Access-Control-Request-Method') !== method) return reply(405)
    return reply(204, null, {
      'Access-Control-Allow-Methods': method, 'Access-Control-Allow-Headers': 'Authorization',
      'Access-Control-Max-Age': '120',
    })
  }
  if (request.method !== method) return reply(405, null, { Allow: method + ', OPTIONS' })
  if ((env.ATLAS_TOKEN_SECRET?.length ?? 0) < 32) return reply(503)
  if (env.ASSET_RATE_LIMIT && !(await env.ASSET_RATE_LIMIT.limit({
    key: request.headers.get('CF-Connecting-IP') ?? 'unknown',
  })).success) return reply(429, null, { 'Retry-After': '60' })

  const key = await signingKey(env.ATLAS_TOKEN_SECRET)
  if (action === 'session') {
    if (variant === 'c' && !/^[A-Za-z0-9+/]{43}=$/.test(env.ATLAS_HORN_KEY ?? '')) return reply(503)
    return reply(200, JSON.stringify({
      token: await issue(key, variant, now),
      ...(variant === 'c' ? { key: env.ATLAS_HORN_KEY } : {}),
    }), { 'Content-Type': 'application/json' })
  }
  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ') || !await valid(key, authorization.slice(7), variant, now)) return reply(401)
  const object = await env.PROTECTED_ASSETS.get(objectKey[variant])
  if (!object || object.size !== size + (variant === 'c' ? 32 : 0)) return reply(503)
  return reply(200, object.body, {
    'Content-Type': variant === 'c' ? 'application/octet-stream' : 'model/gltf-binary',
    'Content-Length': String(object.size),
    ETag: object.httpEtag,
  })
}

export default { fetch: (request, env) => deliver(request, env) }
