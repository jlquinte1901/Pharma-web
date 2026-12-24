import { mergeConfig } from 'vite'
import { defineConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      testTimeout: 15_000,
      hookTimeout: 15_000,
      env: {
        VITE_API_BASE_URL: 'http://localhost/api',
        VITE_SANCTUM_URL: 'http://localhost/sanctum/csrf-cookie',
      },
    },
  }),
)
