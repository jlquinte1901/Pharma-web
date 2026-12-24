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
- `/portal/organizations/:organizationId/branches/:branchId/imports` (history, new, `:importId` wizard)
- `/portal/organizations/:organizationId/staff` (owner only)
- `/portal/organizations/:organizationId/reports` (owner only)
- `/portal/organizations/:organizationId/audit-logs` (owner only)
- `/portal/organizations/:organizationId/catalog-suggestions` (owner only)
- `/admin`
- `/forbidden`

Map preview uses `VITE_MAP_STYLE_URL` when set and otherwise falls back to OpenStreetMap raster
tiles. API address search requires `MAPBOX_ACCESS_TOKEN`; without it, the branch form still supports
manual coordinates and device location, and the customer area search falls back to OpenStreetMap
Nominatim.

## Location troubleshooting (Windows)

Browser permission alone is not enough: Windows must also allow location. If the browser reports
that location took too long:

1. Open **Settings → Privacy & security → Location** and turn on **Location services** and
   **Let desktop apps access your location**.
2. Make sure the Windows Geolocation Service (`lfsvc`) is running. With an elevated PowerShell:

   ```powershell
   Set-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\location' -Name Value -Value 'Allow'
   Set-Service lfsvc -StartupType Manual
   Start-Service lfsvc
   ```

3. Fully close and reopen the browser after changing the Windows setting.
4. If device location still fails, use **Use map centre** after panning the map, or **Filters →
   Search an area** (no manual coordinates needed).

## Customer search (F3)

- **Map-first home:** the map loads immediately at the Butuan City demo centre; there is no
  "choose location" wall and no GPS prompt until the customer taps the locate button.
  `VITE_MAP_STYLE_URL` can point at any MapLibre style; when it is empty, a zero-config
  OpenStreetMap raster fallback is used so tiles, labels and panning work out of the box.
- **Responsive layout:** on desktop (≥1024 px) the map fills the viewport with a floating
  400 px panel on the left. On mobile (360 px first) a compact search card floats at the top,
  locate/info buttons and "Search this area" float over the map, and results live in a
  draggable-height bottom sheet. Opening a pharmacy detail keeps the map behind an overlay panel
  (`/pharmacies/:branchId` still works as a direct link); the mobile detail pin is padded above
  the sheet so it stays visible.
- 250 ms debounced medicine autocomplete. React Query aborts in-flight suggestion requests when
  the term changes. Picking a suggestion fills strength and dosage-form chips that can be removed.
- Search is anonymous by design, like a maps app: the customer header has no sign-in prompt and
  no pharmacy-portal buttons. A small "Pharmacy portal" link in the footer goes to `/portal`
  (owners/staff can also open `/portal` directly); the portal login page links back to search.
  The API client only redirects 401/403 responses to login/forbidden inside `/portal` and `/admin`,
  so public pages never pull a customer into the portal auth flow.
- Search state lives in the URL as `?q=&strength=&form=&radius=&area=`. Customer coordinates are
  held in memory only (never in the URL, localStorage, or sessionStorage). "Search this area"
  uses the current map centre and moves the in-memory search point without adding coordinates to
  the URL.
- Location options are progressive: the locate button on the map requests device location only
  on an explicit tap; the Filters panel contains radius chips (2 / 5 / 10 km plus a wider 25 km
  option), area search through `/v1/public/geocode` (falling back to OpenStreetMap Nominatim when
  the API geocoder is not configured), and manual coordinates as a last resort. Device location
  first accepts a recent cached fix, then retries for a fresh fix; if it fails, a notice offers
  one-tap **Use map centre**, **Try again**, and optional manual coordinates. The manual form is
  never forced open.
- Results are grouped by the API's `rank_tier` (1 fresh available, 2 overdue available, 3 unknown
  freshness, 4 reported out of stock, 5 not listed) and the client never re-ranks them. Cards use
  a status colour rail; tapping a card's pin action flies the map to that pharmacy and tapping a
  marker selects and reveals its card. The availability legend is an info popover, not a
  permanent block, and its dialog is lazy-loaded.
- Every result and detail view shows availability with freshness, and never renders a stock
  quantity. Price is shown only when reported.
- Pharmacy detail includes address, declared/verified location note, opening hours, Directions and
  Call buttons, listing status, and the disclaimer.
- **In-app directions:** clicking Directions stays on the detail route and switches the panel to a
  route view. The route line and start/destination markers are drawn on the PharmaSpot map; driving
  and walking profiles, distance, duration, road summary, and step-by-step instructions come from
  the public OSRM router (OpenStreetMap data). There is no Google Maps link or external map tab.
  If there is no remembered search point, the panel asks for a starting point via device location
  or an area search (Nominatim fallback) instead of sending the user elsewhere. The public OSRM
  demo router is suitable for pilot traffic; self-host OSRM or use a commercial router before
  heavy production use.
- Initial JS for the search route stays under the 150 KB gzip budget (about 140 KB gzip:
  `index` + `customer` + shared error/status chunks). MapLibre (~274 KB gzip), the map component,
  the detail page, the legend dialog, and the MapLibre worker are separate lazy assets.
  `maplibre-gl` is excluded from Vite dependency pre-bundling so its worker URL resolves in dev,
  and the build emits `assets/maplibre-gl-worker.mjs` for production.

### Demo searches (seed data around Butuan City: 8.9475, 125.5406)

The 9 demo branches are in Butuan City, Agusan del Norte 8600 (Montilla Boulevard). The customer
map already opens on Butuan City with OpenStreetMap tiles. To set the search point, tap "Search
this area", use the locate button (if you are in the area), or open Filters → "Enter coordinates
manually" and use `8.9475` / `125.5406`. Radius 10 km shows all 9 demo branches; 5 km shows 8.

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

## Import wizard (F5)

Routes live under `/portal/organizations/:organizationId/branches/:branchId/imports` (history,
`new`, and `:importId` for resumable wizard state). Access needs the `inventory.import` permission
(owners always; staff accounts are blocked with a clean forbidden state and the nav item is hidden).

- **Step 1 Upload:** choose Snapshot or Partial mode with plain-language explanations and a
  snapshot banner (“flagged as not in latest snapshot, not deleted”), drag-and-drop or file picker,
  client-side `.csv/.xlsx/.ods` + 10 MB validation, optional saved mapping template.
- **Step 2 Parse progress:** polls server status every 2 s, backs off to 5 s after 10 attempts,
  pauses when the tab is hidden, stops on preview/terminal states. Uploads run through Laravel's
  queue, so run `php artisan queue:work` while testing imports locally.
- **Step 3 Column mapping:** shows detected header columns and suggested field mapping, loads
  templates, saves new templates per branch, and rebuilds the preview with
  `PATCH /imports/{import}/mapping`.
- **Step 4 Preview:** create/update/skip/reject counts plus an accurate “needs review” count,
  server-filtered/paginated row table (action + match status), and rejected-rows CSV download.
- **Step 5 Match review:** shows only create/update rows needing review; suggestions are never
  auto-confirmed. Confirm a suggestion, search the catalog and pick a medicine, skip for now, or
  leave the row unmatched.
- **Step 6 Approve and load:** summary, required review checkbox, cancel confirmation, duplicate
  file handling (backend 422/409 “already been applied” offers an explicit “Apply this file again
  anyway” using `force=true`), live loading status, and a completed result summary.
- **History & templates:** import history with status filter/pagination/resume links and saved
  template delete. Reloading `:importId` resumes from server status.
- **No deletion implied anywhere:** copy consistently says items missing from a snapshot are
  flagged, not deleted; partial imports leave other items untouched.

Sample file for manual testing: `public/docs/demo-import-sample.csv` (matches existing seeded
Ascorbic Acid / Azithromycin items, includes a duplicate row and an invalid-quantity row).

## Staff, reports, audit, catalog (F6)

- **Staff (`/portal/organizations/:org/staff`, owner only):** invite by email with role
  (owner/staff) and branch assignments, role descriptions, member list with edit-role/branch
  dialog, remove-member confirmation dialog, invitations list with revoke for pending invites.
  Member/invitation mutations refresh the reports summary cache.
- **Reports (`/reports`, owner only):** totals (items, published, low/out of stock, stale,
  branches, members, pending invites, movements today), low-stock list, stale-items list, stock
  movements, per-branch import summaries, and staff activity. Branch filter applies to totals,
  low stock, stale items, and movements; date filters apply to movements and staff activity.
- **Audit log (`/audit-logs`, owner only):** read-only table with action text filter and date
  range; `before`/`after` values are rendered strictly as plain text (never HTML).
- **Catalog suggestions (`/catalog-suggestions`, owner only):** suggestion form (name, strength,
  dosage form, brand, notes), status filter/list, and pagination.
- **CSV exports:** low stock, stale items, movements, staff activity, audit log, and suggestions
  use the shared `buildCsv` helper in `src/shared/lib/csv.ts`, which prefixes string cells
  beginning with `=`, `+`, `-`, `@`, tab, or carriage return with `'` (formula-injection
  protection) while keeping numeric cells numeric.
- **Permissions:** staff see only Dashboard, Inventory, and Branches in the nav (plus Imports only
  if `inventory.import` is granted); Staff, Reports, Catalog, and Audit log are owner-only and
  render `PortalForbidden` if visited directly.

## Admin area (F7)

`/admin` uses the existing hardened guards (`RequireAuth` → `RequireTwoFactor` → `RequirePlatformAdmin`)
and adds an idle auto-logout after **15 minutes** of no pointer/keyboard/scroll activity
(`useAdminIdleTimeout`). Create a local platform admin with the backend command
`php artisan platform:create-admin admin@pharmaspot.local --password=password`.

- **Dashboard:** platform totals, discovery/import/inventory counts, data-quality task list.
- **Organizations:** search/status filters, pagination, activate/suspend confirmation dialog
  (pending organizations can be activated only when the owner's email is verified).
- **Branches:** search/status/verification filters, coordinate display, activate/suspend, and the
  only **Verify location** action (declared → verified). Missing-location errors from the API are
  shown in the confirmation dialog.
- **Catalog:** tabbed medicines/products/aliases. Create medicine (with ingredient), edit medicine
  metadata/prescription-only/status, add/edit brand products, approve/reject pending aliases.
- **Suggestions queue:** side-by-side proposed vs selected catalog medicine comparison with catalog
  search, approve (create new medicine), reject, or merge into the selected medicine.
- **Reports:** operations counters, import completed/failed monitoring, discovery counts, and
  duplicate-inventory group table. _Availability-report triage has no admin list endpoint in the
  current API, so the UI only notes this limitation._
- **Settings:** freshness hours (client-validated `fresh < unknown`), radius options/max, public
  disclaimer; saved via `PATCH /v1/admin/settings`.
- _Backend note:_ suspend/activate requests currently accept only `status` (no reason field), so the
  UI does not send a reason; it is recorded as an audit-log status change by the backend.

## PWA hardening (F8)

- **vite-plugin-pwa** with `registerType: 'prompt'`, manifest `scope: '/'`, `start_url: '/'`,
  192/512 icons plus a maskable 512 icon (`public/icons`).
- **Precache:** app shell only (`globPatterns` JS/CSS/HTML/icons/fonts) with portal/admin/map lazy
  chunks ignored. `navigateFallback` serves `/index.html` offline but its denylist excludes
  `/portal`, `/admin`, `/api`, `/sanctum`, so staff never receive a stale cached portal build.
- **Runtime caching:** `/api/v1/public/config` is `StaleWhileRevalidate` (max 1, 24h); every other
  `/api/` request is `NetworkOnly` — inventory-bearing responses are never cached by the service
  worker.
- **Update & install prompts:** "new version available" banner calls `updateServiceWorker(true)`;
  the install prompt appears only after meaningful engagement (2 recorded customer actions).
- **Preferred pharmacy:** saved in localStorage as `{ id, name, address, phone, savedAt }` only
  (never inventory). "Your pharmacy" card on home; "Save as my pharmacy" on detail; explicit
  "Only at my pharmacy" filter with a friendly "not listed at your saved pharmacy" state.
- **Offline screen:** shown for network failures, with the preferred pharmacy's saved contact
  details and “Saved on {date}; availability unavailable offline”.
- **Report inaccuracy:** dialog on the pharmacy detail page posts to
  `/v1/public/availability-reports` (reason + optional note, no coordinates).
- **Browse nearby pharmacies:** collapsible list from `/v1/public/branches/nearby` using the
  in-memory search point, with distance, open-now, Call and detail links.
- **CI:** `npm run budget` enforces the 150 KB gzip initial-search-route JS budget
  (currently ~137.9 KB), and `src/app/a11y.test.tsx` runs axe-core checks on the customer home and
  portal login.

### Demo accounts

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
