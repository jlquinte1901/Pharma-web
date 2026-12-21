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

Environment variables are read in `src/shared/lib/env.ts` (no runtime dependency in the public bundle):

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

- `/` customer public search (search state: `?q=&strength=&form=&radius=&area=`)
- `/pharmacies/:branchId` customer pharmacy detail (`?medicine_id=...` plus the search params for the back link)
- `/portal/login`, `/portal/forgot-password`, `/portal/reset-password`
- `/portal/two-factor-challenge`, `/portal/security/two-factor`
- `/portal/accept-invite/:token`
- `/portal` → `/portal/organizations/:organizationId/dashboard` (Needs update dashboard, portal home)
- `/portal/onboarding`
- `/portal/organizations/:organizationId/branches` (list, new, edit)
- `/portal/organizations/:organizationId/branches/:branchId` (branch workspace + branch Needs update list)
- `/portal/organizations/:organizationId/branches/:branchId/inventory` (list, new, edit/match)
- `/admin`
- `/forbidden`

Map preview and address search require `VITE_MAP_STYLE_URL` on the frontend and `MAPBOX_ACCESS_TOKEN`
on the API. Without them, the branch form still supports manual coordinates and device location.

## Customer search (F3)

- Search-first home with 250 ms debounced medicine autocomplete. React Query aborts in-flight
  suggestion requests when the term changes. Picking a suggestion fills strength and dosage-form
  chips that can be removed.
- Search is anonymous by design, like a maps app: the customer header has no sign-in prompt and
  no pharmacy-portal buttons. A small "Pharmacy portal" link in the footer goes to `/portal`
  (owners/staff can also open `/portal` directly); the portal login page links back to search.
  The API client only redirects 401/403 responses to login/forbidden inside `/portal` and `/admin`,
  so public pages never pull a customer into the portal auth flow.
- Search state lives in the URL as `?q=&strength=&form=&radius=&area=`. Customer coordinates are
  held in memory only (never in the URL, localStorage, or sessionStorage), and the customer must
  tap "Use my location" before the browser is asked for geolocation.
- Location options: device location, area search through `/v1/public/geocode`, or manual
  coordinates as a fallback when area search is not configured. Radius chips: 2 / 5 / 10 km and a
  wider 25 km option.
- Results are grouped by the API's `rank_tier` (1 fresh available, 2 overdue available, 3 unknown
  freshness, 4 reported out of stock, 5 not listed) and the client never re-ranks them.
- List/Map toggle: the map is lazy-loaded together with MapLibre. When `VITE_MAP_STYLE_URL` is
  empty, the map shows a blank marker canvas (markers still work, dragging + "Search this area"
  moves the in-memory search point). Marker and card selection stay in sync.
- Every result and detail view shows availability with freshness, and never renders a stock
  quantity. Price is shown only when reported.
- Pharmacy detail includes address, declared/verified location note, opening hours, Directions and
  Call buttons, listing status, and the disclaimer.
- Initial JS for the search route (before opening the map or a detail page) is about 139 KB gzip:
  `index` 112.4 KB + `customer` 14.7 KB + `error-state` 10.5 KB + `useMutation` 1.0 KB.
  MapLibre (~274 KB gzip), the map component, the detail page, and the MapLibre worker are
  separate lazy assets. `maplibre-gl` is excluded from Vite dependency pre-bundling so its worker
  URL resolves in dev, and the build emits `assets/maplibre-gl-worker.mjs` for production.

### Demo searches (seed data around Butuan City: 8.9475, 125.5406)

The 9 demo branches are in Butuan City, Agusan del Norte 8600 (Montilla Boulevard). Because Mapbox
is not configured, use "Enter coordinates manually" with `8.9475` / `125.5406` (or allow browser
location if you are in the area). Radius 10 km shows all 9 demo branches; 5 km shows 8.

| Search                                           | Expected tiers                                     |
| ------------------------------------------------ | -------------------------------------------------- |
| Mefenamic Acid 500 mg tablet                     | Tier 1 fresh available (3) + tier 5 not listed (6) |
| Paracetamol 250 mg tablet (or Aspirin 80 mg)     | Tier 2 overdue available (3) + tier 5 (6)          |
| Paracetamol 500 mg tablet                        | Tier 3 unknown freshness (3) + tier 5 (6)          |
| Cetirizine 10 mg tablet                          | Tier 4 reported out of stock (3) + tier 5 (6)      |
| Azithromycin 250 mg tablet (or Metformin 500 mg) | Tier 5 not listed (9)                              |

The demo Mefenamic Acid listings were re-confirmed through the stock confirmation action so the
fresh tier is visible; other seed timestamps age according to when the seed last ran.

Legacy backend links such as `/reset-password` and `/accept-invite?token=…` redirect to the portal paths.

## Daily stock workflow (F4)

- **Needs update dashboard (portal home):** `/portal` lands on
  `/portal/organizations/:organizationId/dashboard`. It loads `freshness=overdue` and
  `freshness=unknown` inventory buckets for every branch the signed-in member can see (owners: all
  branches; staff: assigned branches only), merges them and sorts by staleness — never-confirmed
  items first, then the oldest confirmation. It supports a branch filter, 10 items per page, low
  stock and draft badges, and a refresh button. Each branch workspace shows the same panel scoped
  to that branch.
- **Adjust stock dialog:** type (`receipt`, `sale_adjustment`, `damage`, `correction`), method
  (`change by amount` or `set exact quantity`), optional reason, and a live result preview.
  Negative results, non-integers, zero changes, and >10,000,000 are blocked before any request.
  The preview warns about low-stock and out-of-stock results and notes status-only items.
- **Idempotency:** every adjustment submit sends a UUID `Idempotency-Key` generated once per
  payload (one user intent). Retrying the same payload reuses the key; editing the payload rotates
  it. Save is locked while in flight and the dialog cannot be closed mid-save, so double-taps send
  one request. A 409 `idempotency_key_reused` rotates the key for the next attempt.
- **One-tap "Confirm still accurate":** available on inventory rows, item detail, branch workspace
  and dashboard list. Rapid double-taps are collapsed with a synchronous in-flight lock plus a
  1.5 s cooldown after success, so only one confirmation movement is created.
- **No optimistic quantity updates:** rows, preview panels, and detail quantities stay on the
  server-confirmed value until the mutation resolves. On success the server-returned item updates
  the item cache and the branch inventory query prefix is invalidated, refreshing lists, dashboard
  buckets, and movement history; movement history is read-only and filterable by movement type.
- **Freshness and the customer view:** confirm and adjust reset `last_stock_confirmed_at`, which
  republishes the public listing. Customer search reflects the new freshness/availability after
  its short public cache expires (about 30 seconds).

### Verification

- `format`, `format:check`, `lint`, `typecheck`, `test`, `build` pass; **61 tests pass**.
- F4 tests cover preview math/negative blocking, idempotency key reuse/rotation, double-submit
  locking, confirm double-tap/cooldown, dashboard staleness ordering + branch filter + confirm
  removal, movement history filter/empty/error states, and an end-to-end list adjustment proving no
  optimistic update and server-confirmed refresh.
- Backend untouched in F4; its existing `Idempotency-Key` adjustment middleware and `confirm-stock`
  contracts are used as generated in the OpenAPI types.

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
