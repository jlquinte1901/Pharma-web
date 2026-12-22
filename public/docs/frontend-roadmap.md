# Frontend Roadmap

**Purpose:** the build order for the PharmaSpot frontend, with checklists and exit criteria per phase.
Work one phase at a time. Do not start a phase until the previous exit criteria are met.

**Setup:** one Vite + React + TypeScript project in `web/`, using **npm**, with three lazy-loaded areas:
`customer` (public PWA, `/`), `portal` (`/portal/...`), `admin` (`/admin/...`), plus `shared`.

**Sizes** are relative effort (S, M, L, XL), not calendar time.

## Progress tracker

| Phase | Focus | Size | Status |
|---|---|---|---|
| F0 | Project foundation | M | ☑ |
| F1 | Portal authentication | M | ☑ |
| F2 | Portal basics (branch, items, publishing) | L | ☑ |
| F3 | Customer search (**demo milestone**) | L | ◐ |
| F4 | Daily stock workflow | M | ◐ |
| F5 | Import wizard | XL | ◐ |
| F6 | Staff, reports, audit | M | ◐ |
| F7 | Admin area | M | ◐ |
| F8 | PWA hardening | M | ◐ |
| F9 | Pilot readiness | M | ☐ |

Status key: `☑` done · `◐` implemented, awaiting manual demo/test · `☐` not started.

## Global rules (every phase)

- Availability is never shown without freshness. Four distinct states: Available (In stock / Low), Out of stock, Not listed, Unknown. Icon + text + color.
- The customer area never shows exact quantities and never persists precise coordinates.
- Never cache inventory-bearing API responses in the service worker.
- Types come from the generated OpenAPI client. Do not invent fields or endpoints.
- Every data view has loading, empty, error, and (where relevant) stale states.
- Each phase ends with tests, a short demo, and updated docs.

## Design foundations (set up in F0, used everywhere)

| Item | Decision (change if you disagree) |
|---|---|
| Personality | Trustworthy, calm, honest. Clean maps-app meets tidy clinical dashboard |
| Primary color | Deep teal (about `#0F766E`) with a soft teal tint |
| Neutrals | Warm grays, white cards on a light gray page |
| Typeface | One clean sans-serif (e.g., Inter) |
| Shape | 8–12 px radius, light borders, consistent spacing scale |
| Touch targets | 44 px or more on mobile; customer area tested at 360 px width |
| Status colors | In stock green · Low amber · Out of stock rose · Not listed gray · Unknown slate |
| Freshness chip | Solid ("Updated 2 hours ago"), amber outline ("Update overdue"), dashed gray ("Not updated recently") |
| Disclaimer | "Availability is reported by pharmacies and may have changed. Please call to confirm." |

Colors live as CSS variables (shadcn tokens), never hardcoded hex values in components.

---

## F0: Project foundation (M)

**Goal:** a running app where a typed call to the backend works.

**Prerequisites:** backend running locally; `api.json` exported (`php artisan scramble:export`).

**Tasks**
- [x] Create the Vite React + TypeScript project in `web/`; strict TypeScript.
- [x] Install Tailwind v4 (`@tailwindcss/vite`), set the `@` alias, run `npx shadcn@latest init`.
- [x] Add React Router, TanStack Query, React Hook Form, Zod, lucide-react, date-fns.
- [x] Folder structure: `src/app`, `src/areas/{customer,portal,admin}`, `src/shared/{ui,api,domain,lib}`.
- [x] Route stubs per area; `portal` and `admin` loaded with `React.lazy`.
- [x] ESLint with boundaries (areas cannot import each other; `shared` cannot import an area), jsx-a11y, react-hooks; Prettier.
- [x] `openapi-typescript` + `openapi-fetch`: `npm run api:generate` reads the OpenAPI file.
- [x] API wrapper: `credentials: 'include'`, `X-XSRF-TOKEN` on non-GET, `ApiError` type (`code`, `message`, `errors`, `request_id`).
- [x] QueryClient defaults and query-key factory pattern.
- [x] Design tokens (colors, radius, spacing) in the global CSS.
- [x] Shared components: `AvailabilityBadge`, `FreshnessLabel`, `StockStatus`, `DisclaimerBanner`, `EmptyState`, `ErrorState`, `DataTable` shell.
- [x] Zod-validated env config (`VITE_API_BASE_URL`, `VITE_MAP_STYLE_URL`); app error boundary.
- [x] Vitest + Testing Library + MSW; scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `api:generate`.
- [x] CI workflow: install, lint, typecheck, test, build.

**Exit criteria**
- `npm run dev` runs; `/`, `/portal`, `/admin` render stubs.
- Renaming a field in `api.json` then running `api:generate` causes a type error.
- `GET /public/config` works through the typed client.
- `not_listed` and `out_of_stock` render differently (tested).
- Production build shows `portal` and `admin` as separate chunks.

---

## F1: Portal authentication (M)

**Features:** PP-01 (auth part), X-03

**Tasks**
- [x] Login, logout, forgot password, reset password screens.
- [x] 2FA challenge screen and 2FA setup (QR/secret, recovery codes).
- [x] `useMe()` session query; route guards (`RequireAuth`, `RequireOrgMembership`); 401 redirects to login with the return path.
- [x] Forbidden page for 403.
- [x] Accept-invitation page (`/portal/accept-invite/:token`).
- [x] Portal layout (sidebar on desktop, drawer on mobile) with organization and branch switcher; active IDs in the URL.
- [x] Hide actions the user's permissions don't allow (the API stays the authority).

**Exit criteria**
- An owner logs in with 2FA; logout clears the query cache.
- Staff only see their assigned branches.
- Component tests cover login errors, 2FA, and guards.

---

## F2: Portal basics (L)

**Features:** PP-02, PP-03, PP-04, PP-05, PP-10 (and the onboarding wizard from PP-01)

**Prerequisite decision:** map and geocoding provider (`VITE_MAP_STYLE_URL`).

**Tasks**
- [x] Onboarding wizard: organization info → first branch → map pin → hours → first item.
- [x] Branch list and form.
- [x] **Location picker** (lazy-loaded MapLibre): address search via the geocode proxy, draggable pin, optional device GPS, confirm. Copy: "Location declared by you"; show Declared/Verified badge.
- [x] Branch hours editor (closed days, split hours, validation).
- [x] Inventory table: server-side pagination, sort, search, filters (match status, published, low stock).
- [x] Item create/edit form (Zod); unit, price, low-stock threshold, availability mode.
- [x] Catalog matching panel: fuzzy results are **suggestions**, user must confirm; warn when strength or form differ.
- [x] Publish toggle and bulk publish; unmatched items cannot be published, with an explanation.
- [x] "Preview as customer" panel (status + freshness, no quantity).

**Exit criteria**
- An owner creates a branch with a pin and a matched, published item entirely through the UI.
- Unmatched items cannot be published (tested).

---

## F3: Customer search — demo milestone (L)

**Features:** CP-01, CP-02, CP-03, CP-04, CP-07

**Prerequisites:** F2 data or the backend demo seed; decision on how prescription-only medicines display.

**Tasks**
- [x] Home: search-first screen.
- [x] Autocomplete (debounced 250 ms, cancel in-flight requests) with strength and form chips.
- [x] Search state in the URL (`?q=&strength=&form=&radius=&area=`); no coordinates in the URL.
- [x] Location: "Use my location" **only on tap**, with denied/timeout fallback; manual area via the geocode proxy; radius chips 2 / 5 / 10 km / wider. Coordinates held in memory only.
- [x] Results grouped by `rank_tier` with headers; the client never re-ranks.
- [x] Result card: name, distance, medicine/brand/strength/form, availability + freshness + relative time, price if present, open-now.
- [x] List/Map toggle (map lazy-loaded; list works without it); marker ↔ card sync; "Search this area" button.
- [x] "Results as of {generated_at}" caption with refresh.
- [x] Pharmacy detail: address, hours, declared-location note, listing, Directions and Call buttons.
- [x] Disclaimer on results and detail; loading skeletons, empty (suggest widening radius), error, rate-limit states.

**Exit criteria**
- The whole story works with seeded data, on a 360 px screen.
- No quantity is rendered anywhere (tested).
- "Not listed" and "Reported out of stock" look different (tested).
- Initial JS for the search route is within the budget (about 150 KB gzip).

**Demo this to a real pharmacist and note their feedback before moving on.**

---

## F4: Daily stock workflow (M)

**Features:** PP-06, PP-07, PP-15

**Tasks**
- [x] Adjust stock dialog: type, delta or set-quantity, reason, result preview, negative blocked.
- [x] `Idempotency-Key` generated once per user intent; double-submit prevented.
- [x] One-tap "Confirm still accurate" on rows and lists.
- [x] "Needs update" dashboard (home of the portal): stale items sorted by staleness, mobile-friendly.
- [x] Movement history per item (read-only, filterable).
- [x] Low-stock indicators; precise cache invalidation after mutations.
- [x] No optimistic update for stock quantity (wait for the server).

**Exit criteria**
- A stock update resets freshness and the customer view reflects it.
- Double-tap does not create two movements (tested).

---

## F5: Import wizard (XL)

**Features:** PP-08, PP-09

**Prerequisite:** 2–3 real pharmacy sample files.

**Tasks**
- [x] Step 1 Upload: branch, mode (Snapshot/Partial with plain-language explanations), drag-and-drop, client-side extension/size check, saved template, duplicate-file `409` handling.
- [x] Step 2 Parse progress (polling 2 s, backoff to 5 s, stop when hidden or terminal).
- [x] Step 3 Column mapping with suggested mapping and "save as template".
- [x] Step 4 Preview: counts (create/update/skip/reject, needs review), row table with filters, rejected-rows download.
- [x] Step 5 Match review: pick a suggestion, search the catalog, skip, or leave unmatched; never auto-confirm fuzzy matches.
- [x] Step 6 Approve and load: summary, progress, result summary.
- [x] Banner for snapshot mode: "Items missing from this file will be flagged, not deleted."
- [x] Resumable from server status (`/portal/.../imports/:importId`); cancel before loading.
- [x] Import history and template management.
- [x] Accessible stepper, live-region progress, `inventory.import` permission block.

**Exit criteria**
- Real sample files import end to end.
- Reloading mid-wizard resumes at the right step.
- Nothing in the UI implies deletion.

---

## F6: Staff, reports, audit (M)

**Features:** PP-11, PP-12, PP-13, PP-14

**Tasks**
- [x] Invite members (email, role, permissions, branches), member list, edit/remove, revoke invitations.
- [x] Reports dashboard: totals, low stock, stale, movements, import summaries, staff activity; date filters.
- [x] Audit log view (owner only, read-only, rendered as text).
- [x] Catalog suggestion form and status list.
- [x] CSV export with formula-injection protection (prefix cells beginning `=`, `+`, `-`, `@`).

**Exit criteria**
- A staff member sees only permitted screens and branches; forbidden states render cleanly.

---

## F7: Admin area (M)

**Features:** AD-01 to AD-10

**Tasks**
- [x] 2FA-only admin login, short idle timeout.
- [x] Organization and branch registry: activate/suspend with reason; **verify location** (the only place "Verified" is set).
- [x] Catalog management (medicines, products, aliases) with merge guard-rails.
- [x] Suggestions queue: approve, reject, merge with side-by-side comparison.
- [x] Data-quality dashboard, import monitoring, availability-report triage.
- [x] Platform reports and settings (freshness thresholds validated: fresh < unknown).

**Exit criteria**
- An admin can run the platform without touching the database.

---

## F8: PWA hardening (M)

**Features:** CP-05, CP-06, CP-08, CP-09

**Tasks**
- [x] `vite-plugin-pwa`: manifest, maskable icons, `registerType: 'prompt'`, scoped `start_url`.
- [x] Precache the app shell; **exclude `/portal` and `/admin`** from precache and navigation fallback.
- [x] Network-only for inventory-bearing endpoints; `public/config` stale-while-revalidate.
- [x] Offline screen with the preferred pharmacy's saved details ("Saved on {date}; availability unavailable offline").
- [x] "Update available" prompt; install prompt only after meaningful engagement.
- [x] Preferred pharmacy (local storage: id, name, address, phone, savedAt); "Your pharmacy" card; explicit "only at my pharmacy" toggle.
- [x] Report-inaccuracy sheet; browse-nearby-pharmacies view.
- [x] Bundle budget check in CI; axe accessibility checks on key screens.

**Exit criteria**
- Lighthouse PWA checks pass; offline mode never shows old inventory.
- A staff session never receives a stale cached portal build.

---

## F9: Pilot readiness (M)

**Features:** X-01, X-06, X-08, and E2E tests

**Tasks**
- [ ] Sentry with PII scrubbing; include `request_id` in error UIs.
- [ ] Privacy-safe analytics events (search result-count bucket, directions/call taps, report submits, install accepted): no coordinates.
- [ ] Privacy notice and terms pages, linked from the PWA footer and registration.
- [ ] Playwright journeys: customer search → directions; preferred pharmacy and offline; portal login with 2FA → branch → item → adjust; import happy path; staff permission denial; admin approves a suggestion.
- [ ] Staging deployment, security headers (CSP, `Permissions-Policy` for geolocation), pilot checklist.

**Exit criteria**
- A few real pharmacies can onboard and customers can search; the pilot success metrics are measurable.

---

## Decisions needed before specific phases

| Decision | Needed before |
|---|---|
| Map and geocoding provider | F2 |
| Real sample spreadsheets (5–10 pharmacies) | F5 |
| How prescription-only medicines display | F3 |
| Whether pharmacies publish prices (default: unpublished) | F2/F3 |
| Final freshness thresholds | Pilot (defaults 48 h / 7 days) |
