import js from '@eslint/js'
import boundaries from 'eslint-plugin-boundaries'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const layerPolicy = {
  default: 'disallow',
  policies: [
    {
      from: { element: { type: 'app' } },
      allow: {
        to: {
          element: { types: ['app', 'pages', 'widgets', 'features', 'entities', 'shared'] },
        },
      },
    },
    {
      from: { element: { type: 'pages' } },
      allow: { to: { element: { types: ['widgets', 'features', 'entities', 'shared'] } } },
    },
    {
      from: { element: { type: 'widgets' } },
      allow: { to: { element: { types: ['features', 'entities', 'shared'] } } },
    },
    {
      from: { element: { type: 'features' } },
      allow: { to: { element: { types: ['entities', 'shared'] } } },
    },
    {
      from: { element: { type: 'entities' } },
      allow: { to: { element: { types: ['shared'] } } },
    },
    {
      from: { element: { type: 'shared' } },
      allow: { to: { element: { types: ['shared'] } } },
    },
  ],
}

export default tseslint.config(
  {
    ignores: ['dist', 'node_modules', 'src/shared/api/schema.d.ts'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      boundaries,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    settings: {
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app/**' },
        { type: 'pages', pattern: 'src/pages/**' },
        { type: 'widgets', pattern: 'src/widgets/**' },
        { type: 'features', pattern: 'src/features/**' },
        { type: 'entities', pattern: 'src/entities/**' },
        { type: 'shared', pattern: 'src/shared/**' },
      ],
      'boundaries/ignore': ['**/*.d.ts'],
      'import/resolver': {
        typescript: {
          project: './tsconfig.app.json',
        },
        node: true,
      },
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'boundaries/dependencies': ['error', layerPolicy],
      'boundaries/no-unknown-files': 'off',
    },
  },
  {
    files: ['src/shared/ui/**/*.tsx'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },
)
