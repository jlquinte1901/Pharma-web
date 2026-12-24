import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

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
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'PharmaSpot — Find medicines nearby',
        short_name: 'PharmaSpot',
        description:
          'Check pharmacy-reported medicine availability near you. Availability is reported by pharmacies and can change.',
        theme_color: '#0f766e',
        background_color: '#ffffff',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // Never precache portal/admin builds or heavy lazy map chunks.
        globIgnores: [
          '**/portal-*.js',
          '**/admin-*.js',
          '**/maplibre-gl-*.js',
          '**/MapCanvas-*.js',
          '**/SearchMap-*.js',
          '**/PharmacyLocationMap-*.js',
          '**/PharmacyDetailPage-*.js',
          '**/docs/**',
        ],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/portal/, /^\/admin/, /^\/api/, /^\/sanctum/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: false,
        runtimeCaching: [
          {
            urlPattern: /\/api\/v1\/public\/config(\?.*)?$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'public-config',
              expiration: { maxEntries: 1, maxAgeSeconds: 60 * 60 * 24 },
            },
          },
          {
            // Inventory-bearing and authenticated endpoints are always network-only.
            urlPattern: /\/api\//,
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: { enabled: false },
    }),
    maplibreWorkerAsset(),
  ],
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
