# Presciya Frontend — API Integration Documentation

Last verified against source: 2026-12-11 (branch `main`, base commit `109d753`),
after medicine schedule/form, patient measurement and upload changes.

This document describes how the Next.js frontend talks to the backend. It is derived
from `frontend/src/lib`, `src/hooks`, and API calls inside pages/components. It
separates endpoints that exist in the backend from calls that are missing or
mismatched.

---

## 1. Base URL configuration

- All API calls target `process.env.NEXT_PUBLIC_API_URL`.
- `.env.example` specifies:

  ```env
  NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
  ```

- `src/lib/api-client.ts` has a fallback of `http://localhost:3001/api`; this does
  **not** match the backend default port/path (`http://localhost:5000/api/v1`). If
  `NEXT_PUBLIC_API_URL` is missing, most calls go to the wrong place.
- `src/lib/api.ts` has **no** fallback (base URL becomes undefined).
- `src/env.ts` defines a separate T3 env schema for `BACKEND_URL`, `FRONTEND_URL` and
  `API_URL`. This file is **not imported anywhere** and these variables are not in
  `.env.example`. Treat it as unused/legacy.
- Wrapped by TypeScript paths: `@/*` → `src/*` (see `tsconfig.json`).

---

## 2. HTTP clients

There are two Axios clients. New code should prefer `apiClient` (the class wrapper in
`src/lib/api-client.ts`).

### 2.1 `apiClient` — `src/lib/api-client.ts`

- Cookie auth: `withCredentials: true`.
- Default timeout: 10 s; uploads: 60 s.
- Default header: `Content-Type: application/json`.
- Request interceptor:
  - Adds `x-workspace-id` from `localStorage.activeWorkspaceId` when present.
  - Adds `x-chamber-id` from `localStorage.activeChamberId` when present.
  - Adds `x-workspace-scope: all` when `localStorage.workspaceScope === "all"` and no
    active chamber id.
  - Deletes `Content-Type` for `FormData` bodies.
- Response interceptor:
  - On `401` (except auth endpoints), retries the request once after
    `refreshSession()`. If refresh fails, rejects with the refresh error.
  - No redirect here; session termination is handled by `auth-session.ts`.
- Methods: `get`, `post`, `put`, `patch`, `delete`, `upload`.
- `upload` posts `FormData` with a 60 s timeout.

### 2.2 `api` — `src/lib/api.ts`

- Plain Axios instance, `withCredentials: true`, 15 s timeout.
- No request interceptor (no workspace/chamber headers).
- Response interceptor: same single retry on 401 after refresh; then shows a
  destructive toast for every other error and rejects.
- Used mainly for auth flows (`useAuth`, signup, etc.).

### 2.3 Token and session handling — `src/lib/auth-session.ts`

- Session hint: `localStorage["presciya.session"] = "1"`. Legacy
  `localStorage.accessToken` is removed/migrated on read.
- `markSessionPresent()` / `clearSessionHint()` / `hasSessionHint()` manage the hint.
- `refreshSession()` POSTs to `${NEXT_PUBLIC_API_URL}/auth/refresh-token` with
  credentials. It is single-flight (`refreshPromise`). On failure it calls
  `endSession()`.
- `endSession()` clears the hint, expires the JS accessToken cookie, attempts
  `POST /auth/logout`, and redirects to `/login` (guarded to once per 3 s via
  `sessionStorage`).
- Auth endpoints excluded from retry/refresh:
  `/auth/login`, `/auth/signup`, `/auth/refresh-token`, `/auth/logout`,
  `/auth/logout-all`, `/auth/forget-password`, `/auth/reset-password`,
  `/auth/sendOTP`.
- Access token cookie is set by `useAuth` as a non-HttpOnly cookie
  (`accessToken=...; path=/; SameSite=Lax; max-age=<jwt exp>`). The backend also sets
  its own cookies on login/switch/refresh.

### 2.4 Route protection — `src/proxy.ts`

Next.js 16 proxy (middleware) runs for all non-static routes. It:

- Reads `accessToken` / `refreshToken` cookies.
- If no access token and no refresh token → not authenticated.
- If access token exists, calls `${NEXT_PUBLIC_API_URL}/auth/me` with the cookie
  header (server-side fetch).
- Distinguishes an expired access token with a refresh token as "recoverable".
- Redirects unauthenticated users from `/dashboard*`, `/institution*`,
  `/select-workspace` to `/login?redirect=...`.
- Restricts `/dashboard/admin*` to `systemRole === "SUPER_ADMIN"`.
- Redirects SUPER_ADMIN away from normal user routes to `/dashboard/admin`.
- Redirects authenticated users away from `/`, `/login`, `/signup`,
  `/forgot-password`.

This is a UX guard only. Backend authorization remains authoritative.

---

## 3. Response handling conventions

The backend uses several shapes. The frontend generally unwraps defensively:

```ts
const body = res.data;
const payload = body?.data ?? body;
```

- Standard envelope: `{ success, message, data, meta? }`.
- Paginated list endpoints: `data` array + `meta`.
- Finance lists: `data` array + `meta` from the backend.
- Prescription list: `data` array + `meta`.
- Admin endpoints: raw JSON (arrays/objects) or `{ data, pagination }`.
- `/subscription/my-subscription`: `data = { subscription, usage }`.
- `/subscription/entitlements`: `data = { plan, subscription, features }`.

Some pages unwrap inconsistently (for example `res.data?.data || res.data`). When
changing response shapes, search all usages before changing the backend.

---

## 4. Endpoint → feature mapping

The canonical route constants live in `src/lib/constants.ts` (`API_ROUTES`).
Calls are made inline in pages/components/hooks; there is no dedicated API service
layer.

### Auth

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `POST /auth/sendOTP` | exists | signup page |
| `POST /auth/signup` | exists | signup page |
| `POST /auth/login` | exists | `useAuth` |
| `GET /auth/me` | exists | `useAuth`, `useMe`, proxy |
| `PATCH /auth/me` | exists | profile page |
| `POST /auth/switch-workspace` | exists | `useAuth`, Sidebar |
| `POST /auth/logout` | exists | `useAuth`, `auth-session` |
| `POST /auth/refresh-token` | exists | `auth-session` |
| `POST /auth/forget-password` | exists | forgot-password page |
| `POST /auth/reset-password` | exists | reset-password page |
| `POST /auth/change-password` | exists (`{ currentPassword, newPassword }`) | settings → Security tab |

### Workspaces / invitations

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `GET /workspaces` | exists | Sidebar, finance scope, appointment role, institution layout, settings |
| `POST /workspaces/.../members/invite` | exists | institution invitations |
| `GET /workspaces/:id/invitations` | exists | institution invitations |
| `DELETE /workspaces/:id/invitations/:iid` | exists | institution invitations |
| `GET /workspaces/invitations/pending` | exists | invitations page, institution invitations |
| `GET /workspaces/invitations/:token` | exists | invitation accept page |
| `POST /workspaces/invitations/accept` | exists (expects `{ token }`) | invitations pages |
| `POST /workspaces/invitations/reject` | exists (expects `{ token }`) | invitations pages |
| `PATCH /workspaces/:id` | exists | settings (workspace branding) |
| member role/suspend/restore/remove | exists | **no UI found** |

Institution invitations send the invitation `token` to accept/reject, matching the
backend contract. Pending-invitation rows are disabled if the API response does not
include a token. The `Invitation` type exposes `token?: string`.

### Doctor / institution / departments

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `GET /doctor/profile` | exists | profile, settings, appointments |
| `PATCH /doctor/profile` | exists | profile, settings |
| `GET /doctor/my-doctors` | exists | institution settings |
| `POST /institution/doctors/assign` | exists (feature-gated) | institution doctors |
| `DELETE /institution/doctors/:doctorId` | exists (feature-gated) | institution doctors |
| `GET /institution/profile` | exists (feature-gated) | institution overview/settings |
| `PATCH /institution/profile` | exists (feature-gated) | institution settings |
| `PATCH /institution/branding` | exists (feature-gated) | institution settings |
| `GET/POST /institution/departments` | exists (feature-gated) | institution departments |
| `GET /institution/doctors` | exists (feature-gated) | institution overview/doctors |
| `API_ROUTES.DEPARTMENTS.LIST` (`/departments/:workspaceId`) | **not used** and **does not match** backend (`/departments/institution/:institutionId`) | constants only |

Institution features are globally gated by the `institution` flag. The UI shows
coming-soon states when disabled.

Account phone edits on the Profile page use `PATCH /auth/me` (`User.phone`, with
Bangladesh normalization). The doctor-profile endpoint is used for professional fields
and signature/image uploads; its `phone[]` field is not used by the web client.

### Chambers

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `GET /chamber/my-chambers` | exists | Sidebar, chambers, gates, appointment, settings |
| `POST /chamber` | exists | chambers |
| `PATCH /chamber/:id` | exists | chambers |
| `DELETE /chamber/:id` | exists | chambers |
| `POST /chamber/:id/schedules` | exists | **no UI found** |
| `DELETE /chamber/schedules/:sid` | exists | **no UI found** |
| `GET/POST /chamber/:id/appointments` | exists | **no UI found** (appointments page uses `/appointment`) |

Chamber requests include `x-chamber-id`/`x-workspace-id` automatically via the
client interceptor and also send active chamber context through localStorage.

### Patients

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `GET /patient/search` | exists | patients list, comboboxes, appointment picker, transaction dialog |
| `POST /patient` | exists | patient form dialog (includes optional height/weight) |
| `PATCH /patient/:id` | exists | patient form dialog (includes optional height/weight) |
| `DELETE /patient/:id` | exists | patients list |
| `GET /patient/:id` | exists | patient detail |
| `GET /patient/:id/prescriptions` | exists | patient detail → prescriptions tab |
| `GET /patient/:id/timeline` | exists | patient detail |

The patients list now uses server-side search and pagination:
`/patient/search?q=…&page=…&limit=20` (plus `chamberId` when a chamber is active). It
reads `meta.page`, `meta.limit`, `meta.total`, and `meta.totalPages`, resets to page 1
when the debounced query changes, and enables previous/next controls.

Patient detail loads prescriptions lazily when the Prescriptions tab is opened, using
`GET /patient/:id/prescriptions?page=…&limit=10`, and shows its own pagination. Patient
and timeline data load once per patient id; changing the prescription page does not
refetch them.

### Prescriptions / templates / medicines

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `GET /prescription/my-prescriptions` | exists | prescriptions list, patient detail |
| `POST /prescription` | exists | Direct A4 editor (Save Draft) |
| `GET /prescription/:id` | exists | prescription detail |
| `PATCH /prescription/:id` | exists | Direct A4 editor (Save Draft/autosave) |
| `DELETE /prescription/:id` | exists | prescriptions list |
| `POST /prescription/:id/finalize` | exists | Direct A4 editor / detail |
| `POST /prescription/:id/amend` | exists | prescriptions list |
| `GET /prescription/:id/print` | exists (HTML) | print modal / new window; fixed clinical order, no Advice |
| `GET /prescription/:id/pdf` | exists (generated PDF) | Download PDF (finalized only) |
| `GET /api/prescriptions/:id/pdf` | Next.js same-origin proxy to the backend PDF | Download PDF button |
| `GET /prescription/:id/preview` | exists (HTML) | `A4PreviewFrame` / print modal |
| `GET /prescription/:id/verify` | exists | public verify page |
| `GET /prescription/template-preview` | exists (HTML) | settings |
| `GET/POST/PATCH/DELETE /prescription-templates` | exists | templates page, Direct A4 editor |
| `GET /medicine/search` | exists | editor medicine rows, patient combobox |
| `GET/POST/DELETE /medicine/favorites` | exists | **no UI found** (search marks favorites) |

Medicine payload mapping in `editor-types.ts` now sends `scheduleVersion: 2` plus
`frequencyMorning`/`frequencyEvening`/`frequencyNight`/`frequencyMidnight`. It no
longer sends a default `dosagePattern`; legacy `dosagePattern`/`frequency`/
`frequencyNoon` values are preserved only when loaded from old records. The active form
has no Dosage Pattern, daily Dose or Quantity inputs, and consolidates legacy
`instruction` + `notes` into one `Special Instructions` value.

New prescription creation sends an `Idempotency-Key` header. One key is retained for
the logical create operation across failed/retried attempts, cleared after success,
and never attached to PATCH/draft updates. The backend replays the original result for
matching retries and returns `IDEMPOTENCY_CONFLICT`/`IDEMPOTENCY_IN_PROGRESS` for
irreconcilable or still-running requests.
Pending create metadata (key, operation ID, user/workspace scope, timestamp) is kept in
localStorage for at most 6 days, below the backend 7-day replay retention. It is cleared
on confirmed success, logout and workspace switching; no clinical content is stored.

### Appointments / fees / revenue

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `GET /appointment/:workspaceId` | exists | dashboard, appointments |
| `POST /appointment/:workspaceId` | exists | appointments create, visit picker |
| `PATCH /appointment/:workspaceId/:id/status` | exists | appointments |
| `POST /appointment/:workspaceId/:id/payment` | exists | payment dialog |
| `GET /appointment/:workspaceId/:id` | exists | **no UI call found** |
| `GET /appointment/:workspaceId/search/today` | exists | visit picker |
| `GET/PUT /visiting-fee/me` | exists | settings fees, appointment create |
| `GET /visiting-fee/doctor/:doctorId` | exists | **no UI call found** |
| `GET/PUT/DELETE /revenue-share` | exists (institution-gated) | institution settings |

### Subscription

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `GET /subscription/my-subscription` | exists | subscription page |
| `GET /subscription/plans` | exists | subscription page |
| `GET /subscription/billing-history` | exists | subscription page |
| `GET /subscription/entitlements` | exists | `useEntitlements` |
| `POST /subscription/validate-voucher` | exists | subscription page |
| `POST /subscription/subscribe` | exists | subscription page |
| `POST /subscription/cancel` | exists | **no UI call found** |

Voucher validation sends `{ voucherCode, subscriptionVariantId }`. The page requires a
selected plan (current plan or a selected active plan), displays the nested
`voucher.discountPercentage`, and shows the matching plan's `finalPrice`.

Subscription creation sends `{ subscriptionVariantId, paymentMethod, voucherCode? }`.
The payment method is selected from the shared `PAYMENT_METHODS` list (matching the
backend `PaymentMethod` enum). A voucher is sent only when it was validated for that
exact variant. Paid self-activation is now rejected by the backend with `402
PAYMENT_VERIFICATION_REQUIRED` because no payment gateway exists; the page surfaces
the API error toast. Free plans (or vouchers reducing the price to 0) still activate;
paid plans require SUPER_ADMIN activation via `POST /admin/workspaces/:workspaceId/subscription`.

### Finance

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `GET /finance/transactions` | exists | finance dashboard/transactions |
| `PATCH/DELETE /finance/transactions/:id` | exists | transactions page, transaction dialog |
| `GET /finance/summary` | exists | **no direct UI call found** (reports used) |
| `GET /finance/reports` | exists | finance dashboard, reports |
| `GET /finance/categories` | exists | transactions, transaction dialog |
| `POST/PATCH/DELETE /finance/categories` | exists | **no UI found** |
| `POST /finance/transactions` | **DOES NOT EXIST** | no create UI; `TransactionDialog` only edits |

Finance scope is propagated via `?scope=all` or `?workspaceId=...` built by
`useFinanceScope`, not via the global `x-workspace-scope` header.

### Analytics

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `GET /analytics/dashboard` | exists | dashboard page |
| `?workspaceScope=all` query | supported by the backend scope resolver; the Axios client also sends `x-workspace-scope` | dashboard page |

The dashboard sends `workspaceScope=all` when `localStorage.workspaceScope` is `all`
and no chamber is active, matching the backend contract. The Axios request interceptor
also sends `x-workspace-scope: all` in that case. The backend still enforces membership
and role authorization for every authorized workspace.

### Notifications / system / uploads / verification / admin

| Frontend call | Backend endpoint | Used by |
|---|---|---|
| `GET /notifications` | exists | notifications page |
| `GET /notifications/unread-count` | exists | `useUnreadCount` |
| `PATCH /notifications/:id/read` | exists | notifications |
| `PATCH /notifications/read-all` | exists | notifications |
| `DELETE /notifications/:id` | exists | notifications |
| `GET /system/availability` | exists | `useAvailability`, signup, institution gate |
| `POST /uploads/image` | exists | `ImageUploadField` |
| `POST /verification/submit` | exists | profile |
| `GET /verification/pending` | exists | admin verifications |
| `GET /verification/:id` | exists | admin verifications |
| `POST /verification/:id/under-review\|approve\|reject` | exists | admin verifications |
| `POST /verification/documents` | exists | **no UI found** |
| `GET /admin/stats` | exists | admin dashboard/subscriptions |
| `GET /admin/users` + `PATCH/DELETE /admin/users/:id` | exists | admin users |
| `GET /admin/plans` + `POST/PATCH` | exists | admin plans |
| `PUT /admin/plans/:v/features/:f` | exists | admin plans |
| `GET /admin/features` + `PATCH /admin/features/:id/flag` | exists | admin features |
| `GET /admin/audit-logs` | exists | admin audit logs, subscriptions |
| `GET /admin/login-history` | exists | **no UI page found** |
| `GET /admin/workspaces` | exists | admin workspaces |
| `GET/POST /admin/medicines` | exists | admin medicines |
| `POST /admin/medicines/import` | exists | admin medicines CSV import |
| `DELETE /admin/medicines/:id` | exists | **no UI call found** |

---

## 5. Authentication and token flow in the client

```mermaid
sequenceDiagram
  participant U as User
  participant Auth as useAuth
  participant API as Backend
  participant AX as apiClient
  participant AS as auth-session

  U->>Auth: submit login
  Auth->>API: POST /auth/login
  API-->>Auth: body accessToken + user; Set-Cookie access/refresh
  Auth->>Auth: document.cookie accessToken (JS-readable)
  Auth->>Auth: markSessionPresent()
  Auth->>API: POST /auth/switch-workspace (first workspace)
  API-->>Auth: new accessToken + cookies
  Auth->>Auth: save activeWorkspaceId
  Auth->>U: redirect /dashboard or /dashboard/admin

  AX->>API: request + cookies + x-workspace-id + x-chamber-id
  API-->>AX: 401 (expired)
  AX->>AS: refreshSession()
  AS->>API: POST /auth/refresh-token
  API-->>AS: rotated cookies
  AX->>API: retry original request
```

- `useAuth` fetches `/auth/me` only when a session hint exists.
- Logout clears the hint/cookie and calls `/auth/logout` (best effort), then routes to
  `/login`.
- Workspace switching stores `activeWorkspaceId` and reloads; it also resets
  `workspaceScope` to `current` and clears the active chamber.
- There is no automatic client-side expiry timer; expiry is discovered by a 401 and
  refresh, or by the proxy on navigation.

---

## 6. Workspace / chamber / scope propagation

- `localStorage.activeWorkspaceId` → `x-workspace-id` header and used to build
  `/appointment/:workspaceId` URLs.
- `localStorage.activeChamberId` → `x-chamber-id` header and chamber-scoped requests.
  Set by `persistActiveChamber` (Sidebar/ChamberGate). Changing it triggers refetches
  on key pages.
- `localStorage.workspaceScope` (`current`/`all`) → `x-workspace-scope` header when
  `all` and no chamber. Set by Settings → Data Scope and Sidebar switch. A page reload
  is required after changing it.
- Finance has its own scope stored in `localStorage.financeScope` and propagated as
  `scope`/`workspaceId` query params via `useFinanceScope`.

---

## 7. Uploads

- `ImageUploadField` builds a `FormData` with `file` and calls
  `apiClient.upload("/uploads/image", formData)`. Development/test may use a local
  `/uploads` fallback; production fails closed unless durable Cloudinary storage is
  configured and both return a URL the editor/profile can render.
- The request interceptor removes the JSON `Content-Type` for `FormData`.
- Admin medicine import posts `FormData` to `/admin/medicines/import?on_duplicate=...`
  with an explicit multipart header and a 10 s default (admin page does not use
  `apiClient.upload`, so it uses the normal timeout).
- Verification document upload exists in the backend but has **no UI** found.
- Prescription print/preview is not uploaded; it is fetched as HTML. The print modal
  loads `NEXT_PUBLIC_API_URL + /prescription/:id/print` in an iframe/new window.
- PDF download uses the same-origin route `/api/prescriptions/:id/pdf`, which proxies
  the backend finalized-only PDF endpoint. This route preserves the backend's public
  finalized-record policy: drafts return `404`, and no additional patient data appears
  in errors. The backend rate limiter and safe attachment filename remain authoritative.

---

## 8. Error handling

- `useApi` / `useQuery` / `useMutation` extract
  `error.response.data.message || error.message`.
- `useNotification` shows a toast. `errorTitleFor` maps message substrings to titles
  (plan limit, subscription required, session expired, validation, etc.).
- `api.ts` shows a destructive toast for all non-retried errors.
- Pages generally also show inline error/empty/loading states.
- `ConfirmProvider` is used for destructive confirmations.
- There is no global React error boundary beyond `src/app/error.tsx` and
  `(DashboardLayout)/error.tsx`.

---

## 9. Data fetching and caching

- No React Query/SWR. Custom hooks:
  - `useQuery` fetches on mount/url change; `useMutation` for writes.
  - `useMe` — module-level cache + subscribers for `/auth/me`.
  - `useEntitlements` — module-level cache + subscribers; refreshes on window focus /
    visibility.
  - `useAvailability` — one-shot `/system/availability`.
  - `useUnreadCount` — cached count with a custom window event.
  - `useActiveChamber` — localStorage + custom/storage events.
  - `useFinanceScope` — workspace list + finance scope.
  - `useRefreshOnFocus` — refetch on focus/visibility.
- Pages frequently fetch directly with `apiClient` instead of hooks.
- Dashboard and other pages manually guard against stale responses with request
  sequence refs in some places.

---

## 10. Implemented vs missing/misaligned (summary)

Implemented and connected:

- Auth (including change password), workspaces, invitations, patients (paginated),
  chambers, prescriptions, templates, medicines search, appointments/payments,
  visiting fees, revenue share (institution), finance read/report, subscriptions
  read/purchase, entitlements, notifications, uploads (images), verification review,
  admin management.

Missing or misaligned:

| Item | Status |
|---|---|
| Manual finance transaction create | No backend endpoint, no create UI |
| Subscription cancel UI | Backend exists, no UI |
| Finance category management UI | Backend exists, no UI |
| Chamber schedule management UI | Backend exists, no UI |
| Medicine favorites UI | Backend exists; no explicit favorite toggle UI found |
| Verification document upload UI | Backend exists, no UI |
| Admin login-history page | Backend exists, no page |
| `/departments/:workspaceId` constant | Wrong and unused |
| `src/env.ts` | Unused; variables not configured |
| PDF download | Calls `GET /prescription/:id/pdf`, which returns `application/pdf`; the browser downloads the file |
| Subscription payment | Paid self-activation rejected (`402 PAYMENT_VERIFICATION_REQUIRED`); admin activation only |
