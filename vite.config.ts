import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

type BuildTintManifest = Record<string, { original: { file: string }; small?: { file: string } }>

export default defineConfig(({ mode, command }) => {
  const publicEnv = loadEnv(mode, process.cwd(), 'VITE_')
  const mediaBaseUrl = publicEnv.VITE_MEDIA_URL?.trim().replace(/\/+$/, '')
  const optionalWait = publicEnv.VITE_STARTUP_OPTIONAL_WAIT_MS
  const optionalWaitMs = optionalWait === undefined || optionalWait === '' ? 700 : Number(optionalWait)
  if (!Number.isSafeInteger(optionalWaitMs) || optionalWaitMs < 0 || optionalWaitMs > 2_147_483_647) {
    throw Error('VITE_STARTUP_OPTIONAL_WAIT_MS must be a nonnegative timer duration in milliseconds')
  }
  const stageTint = command === 'build' && mode === 'pre-tinted'
  const generated = new URL('./reports/assets/illustrations/tinted-illustrations/matched/', import.meta.url)
  let tintedArtwork: BuildTintManifest | null = null
  const tintFiles = new Set<string>()
  if (stageTint) {
    const manifest = JSON.parse(readFileSync(new URL('manifest.json', generated), 'utf8'))
    if (manifest.version !== 1 || manifest.profile !== 'matched' || !Object.keys(manifest.entries ?? {}).length) {
      throw new Error('Generate the matched artwork before building the pre-tinted candidate')
    }
    tintedArtwork = Object.fromEntries(Object.entries(manifest.entries as BuildTintManifest)
      .map(([key, { original, small }]) => [key, { original, small }]))
    for (const { original, small } of Object.values(tintedArtwork)) {
      for (const asset of small ? [original, small] : [original]) {
        if (!/^[a-z0-9-]+\.[a-f0-9]{20}\.webp$/.test(asset.file)) throw new Error('Invalid staged artwork filename')
        tintFiles.add(asset.file)
      }
    }
  }
  const collectionMode = mode === 'meshopt-benchmark' && ['collection-all', 'collection-mixed'].includes(publicEnv.VITE_MESHOPT_BENCHMARK ?? '')
  const collection = collectionMode
    ? JSON.parse(readFileSync('reports/3d/meshopt/experiment-5.3-meshopt/collection.json', 'utf8'))
    : undefined
  const meshoptRoutes = collection && (publicEnv.VITE_MESHOPT_BENCHMARK === 'collection-all'
    ? collection.variants : collection.recommended)
  const assetVariant = mode === 'asset-delivery-benchmark' ? publicEnv.VITE_ASSET_DELIVERY_VARIANT : undefined
  const assetExperiment = assetVariant === 'a' || assetVariant === 'b' || assetVariant === 'c'
  const finalDelivery = publicEnv.VITE_FINAL_ASSET_DELIVERY === 'true'
  if (finalDelivery && (mode === 'asset-delivery-benchmark' || mode === 'meshopt-benchmark')) throw Error('Select a single model catalogue')
  const publicationRoutes = finalDelivery
    ? JSON.parse(readFileSync(new URL('./scripts/protected-assets/collection-routes-v2.json', import.meta.url), 'utf8'))
    : null
  const configuredWorker = finalDelivery ? publicEnv.VITE_PROTECTED_ASSET_ORIGIN : undefined
  const protectedOrigin = new URL(configuredWorker ?? 'https://orchestra-atlas-protected.debutist85.workers.dev')
  if (finalDelivery && (protectedOrigin.href !== protectedOrigin.origin + '/' ||
    (protectedOrigin.protocol !== 'https:' && !(protectedOrigin.protocol === 'http:' && protectedOrigin.hostname === '127.0.0.1')))) {
    throw Error('Protected asset origin must be HTTPS or a loopback-only HTTP fixture')
  }
  const assetEndpoint = finalDelivery ? protectedOrigin.origin + '/'
    : assetExperiment && assetVariant !== 'a'
      ? new URL('/__asset-experiment/' + assetVariant + '/', publicEnv.VITE_ASSET_DELIVERY_ORIGIN ?? 'http://127.0.0.1:4176').href
      : ''
  const localModels = publicEnv.VITE_LOCAL_MODELS === 'true' ||
    (command === 'serve' && publicEnv.VITE_LOCAL_MODELS !== 'false')
  if (finalDelivery && !localModels && !mediaBaseUrl) throw Error('Final remote delivery needs VITE_MEDIA_URL for public models')
  const mixedStage = '3d/instrument-pack-staging/meshopt-mixed'
  const finalStage = '3d/instrument-pack-staging/meshopt-final-v1'
  const debrandedStage = '3d/instrument-pack-staging/meshopt-final-v2'
  const debrandedMapFile = join('public', debrandedStage, 'routes.json')
  const finalMapFile = publicEnv.VITE_LOCAL_MODEL_SET !== 'final-v1' && existsSync(debrandedMapFile)
    ? debrandedMapFile : join('public', finalStage, 'routes.json')
  const useFinalStage = publicEnv.VITE_LOCAL_MODEL_SET !== 'mixed' && existsSync(finalMapFile)
  const localMapFile = useFinalStage ? finalMapFile : join('public', mixedStage, 'routes.json')
  const localMap = localModels && existsSync(localMapFile) ? JSON.parse(readFileSync(localMapFile, 'utf8')) : null
  const hornPath = '3d/horn/horn-c3cf15470a1ce6c6.meshopt.glb'
  return {
    // Keep browser modules separate from config-less SSR tools and test runners.
    cacheDir: 'node_modules/.vite/app',
    // Only public URL settings and the local model switch belong in browser code.
    envPrefix: ['VITE_MEDIA_URL', 'VITE_ILLUSTRATION_URL', 'VITE_LOCAL_MODELS'],
    define: {
      __ATLAS_PACKAGED_TINTED_ARTWORK__: JSON.stringify(tintedArtwork),
      'import.meta.env.VITE_STARTUP_OPTIONAL_WAIT_MS': JSON.stringify(optionalWaitMs),
      'import.meta.env.VITE_MESHOPT_ENABLED': JSON.stringify(
        (mode !== 'meshopt-benchmark' && mode !== 'asset-delivery-benchmark') || assetExperiment || collectionMode || (mode === 'meshopt-benchmark' && ['exact', 'quantized', 'exact-cold', 'exact-worker'].includes(publicEnv.VITE_MESHOPT_BENCHMARK ?? '')),
      ),
      'import.meta.env.VITE_LOCAL_MIXED_MODELS': JSON.stringify(localMap),
      'import.meta.env.VITE_MESHOPT_COLLECTION': JSON.stringify(assetExperiment ? { '3d/horn/horn.glb': hornPath } : meshoptRoutes ?? null),
      'import.meta.env.VITE_FINAL_ASSET_ROUTES': JSON.stringify(publicationRoutes),
      'import.meta.env.VITE_ASSET_DELIVERY_ENDPOINT': JSON.stringify(assetEndpoint),
      'import.meta.env.VITE_MESHOPT_BENCHMARK': JSON.stringify(
        mode === 'meshopt-benchmark' ? publicEnv.VITE_MESHOPT_BENCHMARK ?? '' : '',
      ),
      'import.meta.env.VITE_STARTUP_BENCHMARK_POLICY': JSON.stringify(
        mode === 'startup-benchmark' ? publicEnv.VITE_STARTUP_BENCHMARK_POLICY ?? '' : '',
      ),
    },
    plugins: [command === 'build' && {
      name: 'isolate-production-assets',
      enforce: 'pre',
      transform(css, id) {
        if (!id.endsWith('/src/shared/styles/global.css')) return
        // Tailwind normally discovers templates throughout the checkout.
        // Restrict production discovery to runtime source, excluding the old lab.
        return css.replace('@import "tailwindcss";', [
          '@import "tailwindcss" source(none);',
          '@source "../../";',
          '@source not "../../dev";',
          '@source not "../../modules/orchestra-map/legacy";',
        ].join('\n'))
      },
      writeBundle({ dir }) {
        if (!dir) return
        const publicSource = resolve('public')
        if (resolve(dir) === publicSource || resolve(dir).startsWith(publicSource + '/')) return
        // Public is also the local asset workspace. Only strip known authoring
        // inputs and directory placeholders from the copied distribution.
        for (const file of readdirSync(dir, { recursive: true, withFileTypes: true })) {
          if (finalDelivery && !localModels && file.isFile() && /\.(?:glb|gltf)$/i.test(file.name)) {
            rmSync(join(file.parentPath, file.name))
            continue
          }
          if (file.isFile() && (file.name === '.gitkeep' || (file.name === 'beethoven-7th-2nd_legacy.json' && file.parentPath === join(dir, 'audio/beethoven-7th-2nd/activity')))) {
            rmSync(join(file.parentPath, file.name))
          }
        }
        if (!localModels) for (const stage of [mixedStage, finalStage, debrandedStage]) {
          rmSync(join(dir, stage), { recursive: true, force: true })
        }
        const audio = resolve(dir, 'audio')
        for (const entry of existsSync(audio) ? readdirSync(audio, { withFileTypes: true }) : []) {
          if (entry.isDirectory()) rmSync(join(audio, entry.name, 'stems/raw'), { recursive: true, force: true })
        }
      },
    }, react(), tailwindcss(), stageTint && {
      name: 'stage-pre-tinted-artwork',
      generateBundle() {
        for (const file of tintFiles) {
          this.emitFile({ type: 'asset', fileName: `images/instruments/tinted/${file}`, source: readFileSync(new URL(file, generated)) })
        }
      },
    }],
    // The media bucket need not grant CORS access to every local preview origin.
    // Proxy only to the configured media host; production still uses its CDN URL.
    server: {
      proxy: mediaBaseUrl ? {
        '/__media': {
          target: mediaBaseUrl,
          changeOrigin: true,
          rewrite: path => path.replace(/^\/__media/, ''),
        },
      } : undefined,
    },
  }
})
