import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const proxy = {
  '/api': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
  },
  '/sanctum': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
  },
}

/**
 * MapLibre resolves its worker relative to its own module URL, which bundlers
 * cannot detect. Emit the worker next to the MapLibre chunk so the production
 * URL (/assets/maplibre-gl-worker.mjs) resolves.
 */
function maplibreWorkerAsset(): Plugin {
  let assetsDir = 'assets'

  return {
    name: 'pharmaspot:maplibre-worker-asset',
    apply: 'build',
    configResolved(config) {
      assetsDir = config.build.assetsDir
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: `${assetsDir}/maplibre-gl-worker.mjs`,
        source: readFileSync(
          fileURLToPath(
            new URL('./node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url),
          ),
        ),
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), maplibreWorkerAsset()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    // MapLibre resolves its worker relative to its own module URL. Pre-bundling it
    // into .vite/deps breaks that worker URL in dev, so serve the package as-is.
    exclude: ['maplibre-gl'],
  },
  server: {
    port: 5173,
    proxy,
  },
  preview: {
    port: 4173,
    proxy,
  },
})
