/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string
  readonly VITE_SANCTUM_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
