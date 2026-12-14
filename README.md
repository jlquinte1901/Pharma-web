# PharmaSpot Web

React + TypeScript frontend for the PharmaSpot API.

## Stack

- Vite 8 + React 19 + TypeScript
- Tailwind CSS v4
- shadcn/ui (`base-nova` style, Base UI primitives)
- React Router
- TanStack Query
- `openapi-typescript` + `openapi-fetch` generated from `../api/api.json`
- ESLint with `eslint-plugin-boundaries`

## Commands

```bash
npm install
cp .env.example .env
npm run api:generate
npm run dev
npm run typecheck
npm run lint
npm run build
```

The Vite dev server proxies `/api` and `/sanctum` to `http://127.0.0.1:8000`.

## API client

The generated schema lives at `src/shared/api/schema.d.ts` and is not edited by hand:

```bash
npm run api:generate
```

The typed client is `src/shared/api/client.ts`. It uses credentials and the
generated paths (`/v1/...`) with `VITE_API_URL=/api`.

For Sanctum writes, call `ensureCsrfCookie()` before the mutation.

## Architecture

Feature-Sliced Design layers:

```text
src/app        app shell, providers, router, global styles
src/pages      route-level screens
src/widgets    composed page sections
src/features   user actions and workflows
src/entities   domain models, API hooks, presentation
src/shared     API client, config, UI primitives, utilities
```

ESLint enforces imports only downward:

```text
app → pages → widgets → features → entities → shared
```

Same-layer imports are disallowed, except inside `shared`.

## Authentication routes

- `/login`
- `/forgot-password`
- `/reset-password?token=…&email=…`
- `/two-factor-challenge`
- `/accept-invite?token=…` (also accepts `/accept-invitation`)
- `/security/two-factor`
- `/app` and `/app/organizations/:organizationId/branches/:branchId`
- `/admin`
- `*` not found

## Demo accounts

Owners require TOTP. In the local backend seed, demo owners use the development-only secret
`JBSWY3DPEHPK3PXP`. Staff accounts can sign in without 2FA and only see their assigned branch.

## UI components

Add shadcn components into `src/shared/ui`:

```bash
npx shadcn@latest add card input dialog
```

`components.json` already points shadcn at `src/shared/ui`, `src/shared/lib`,
and `src/app/styles/index.css`.
