import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

type BuildTintManifest = Record<string, { original: { file: string }; small?: { file: string } }>

export default defineConfig(({ mode, command }) => {
  const mediaBaseUrl = loadEnv(mode, process.cwd(), 'VITE_').VITE_MEDIA_URL?.trim().replace(/\/+$/, '')
  const stageTint = command === 'build' && mode === 'pre-tinted'
  const generated = new URL('./reports/assets/tinted-illustrations/matched/', import.meta.url)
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
  return {
    // Keep browser modules separate from config-less SSR tools and test runners.
    cacheDir: 'node_modules/.vite/app',
    // Only public URL settings and the local model switch belong in browser code.
    envPrefix: ['VITE_MEDIA_URL', 'VITE_ILLUSTRATION_URL', 'VITE_LOCAL_MODELS'],
    define: { __ATLAS_PACKAGED_TINTED_ARTWORK__: JSON.stringify(tintedArtwork) },
    plugins: [react(), tailwindcss(), stageTint && {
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
