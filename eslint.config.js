import js from '@eslint/js'
import boundaries from 'eslint-plugin-boundaries'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import prettierConfig from 'eslint-config-prettier/flat'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const layerPolicy = {
  default: 'disallow',
  policies: [
    {
      from: { element: { type: 'app' } },
      allow: {
        to: {
          element: { types: ['app', 'customer', 'portal', 'admin', 'shared'] },
        },
      },
    },
    {
      from: { element: { type: 'customer' } },
      allow: { to: { element: { types: ['customer', 'shared'] } } },
    },
    {
      from: { element: { type: 'portal' } },
      allow: { to: { element: { types: ['portal', 'shared'] } } },
    },
    {
      from: { element: { type: 'admin' } },
      allow: { to: { element: { types: ['admin', 'shared'] } } },
    },
    {
      from: { element: { type: 'shared' } },
      allow: { to: { element: { types: ['shared'] } } },
    },
  ],
}

export default tseslint.config(
  {
    ignores: ['dist', 'coverage', 'node_modules', 'src/shared/api/schema.d.ts'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  jsxA11y.flatConfigs.recommended,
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
        { type: 'customer', pattern: 'src/areas/customer/**' },
        { type: 'portal', pattern: 'src/areas/portal/**' },
        { type: 'admin', pattern: 'src/areas/admin/**' },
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
  {
    files: ['src/shared/ui/label.tsx'],
    rules: {
      'jsx-a11y/label-has-associated-control': 'off',
    },
  },
  prettierConfig,
)
