# PharmaSpot Web

React + TypeScript frontend for the PharmaSpot API.

See [the frontend roadmap](public/docs/frontend-roadmap.md) for phase-by-phase delivery.

## Stack

- Vite 8 + React 19 + TypeScript
- Tailwind CSS v4 + shadcn/ui (`base-nova`, Base UI primitives)
- React Router with lazy-loaded customer, portal, and admin areas
- TanStack Query, React Hook Form, Zod, date-fns
- `openapi-typescript` + `openapi-fetch` generated from `../api/api.json`
- Vitest + Testing Library + MSW
- ESLint with architecture boundaries and `jsx-a11y`; Prettier

## Commands

```bash
npm install
cp .env.example .env
npm run api:generate
npm run dev
npm run typecheck
npm run lint
npm run test
npm run build
npm run format:check
```

The Vite dev server proxies `/api` and `/sanctum` to `http://127.0.0.1:8000`.

## API client

The generated schema lives at `src/shared/api/schema.d.ts` and is not edited by hand:

```bash
npm run api:generate
```

`src/shared/api/client.ts` sends credentials, adds `X-XSRF-TOKEN` on state-changing requests,
redirects protected 401 responses to the portal login, and normalises failures to `ApiError`.

Environment variables are validated with Zod in `src/shared/lib/env.ts`:

```text
VITE_API_BASE_URL=/api
VITE_MAP_STYLE_URL=
VITE_SANCTUM_URL=/sanctum/csrf-cookie
```

## Architecture

```text
src/app              app shell, providers, error boundary, router
src/areas/customer   public PWA area (/)
src/areas/portal     pharmacy portal area (/portal/...)
src/areas/admin      platform admin area (/admin/...)
src/shared           ui, api, domain, lib
src/test             Vitest setup and MSW server
```

ESLint boundaries enforce:

- areas cannot import each other
- each area can import itself and `shared`
- `shared` can only import `shared`
- `app` can compose all areas

## Routes

- `/` customer public search
- `/portal/login`, `/portal/forgot-password`, `/portal/reset-password`
- `/portal/two-factor-challenge`, `/portal/security/two-factor`
- `/portal/accept-invite/:token`
- `/portal` and `/portal/organizations/:organizationId/branches/:branchId`
- `/portal/onboarding`
- `/portal/organizations/:organizationId/branches` (list, new, edit)
- `/portal/organizations/:organizationId/branches/:branchId/inventory` (list, new, edit/match)
- `/admin`
- `/forbidden`

Map preview and address search require `VITE_MAP_STYLE_URL` on the frontend and `MAPBOX_ACCESS_TOKEN`
on the API. Without them, the branch form still supports manual coordinates and device location.

Legacy backend links such as `/reset-password` and `/accept-invite?token=…` redirect to the portal paths.

## Demo accounts

Owners require TOTP. In the local backend seed, demo owners use the development-only secret
`JBSWY3DPEHPK3PXP`. Staff accounts sign in without 2FA and only see their assigned branch.

## UI components

Shared status components live in `src/shared/ui`:

- `AvailabilityBadge`
- `FreshnessLabel`
- `StockStatus`
- `DisclaimerBanner`
- `EmptyState`
- `ErrorState`
- `DataTable`

Add shadcn components into `src/shared/ui`:

```bash
npx shadcn@latest add dialog select
```

`components.json` already points shadcn at `src/shared/ui`, `src/shared/lib`,
and `src/app/styles/index.css`.
