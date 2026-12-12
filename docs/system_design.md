# Presciya Frontend — System Design

Last verified against source: 2026-12-11 (branch `main`, base commit `109d753`),
after medicine schedule/form, patient measurement and upload changes.

This document describes the actual web client in `frontend/`. It is derived from the
App Router pages, components, hooks, libraries and configuration. Anything not
verified is marked **UNKNOWN** or **NEEDS VERIFICATION**.

---

## 1. Technology and architecture

- Next.js **16.2.6** App Router with Turbopack build.
- React **19.2.4**, TypeScript strict mode.
- Styling: Tailwind CSS v4 (`@tailwindcss/postcss`) with CSS variables/design tokens
  in `src/app/globals.css`.
- UI: custom components (`src/components/ui`), `lucide-react` icons,
  `framer-motion` transitions, `next-themes` dark mode.
- Forms: mostly hand-written controlled React forms. `@tanstack/react-form` is a
  dependency but was not found in active page code.
- Charts: `chart.js` + `react-chartjs-2` (dashboard and finance).
- HTTP: Axios (`src/lib/api-client.ts`, `src/lib/api.ts`).
- Validation: Zod schemas exist in `src/lib/validation.ts` and are used in a few
  places, but most pages validate inline.
- Env: `@t3-oss/env-nextjs` exists in `src/env.ts` but is unused. Runtime uses
  `NEXT_PUBLIC_API_URL` directly.

There is no server-state library (React Query/SWR), no global state library
(Redux/Zustand), and no generated API client. Data is fetched with custom hooks and
inline `apiClient` calls.

```mermaid
flowchart TD
  Root[RootLayout<br/>ThemeProvider, AuthProvider, ConfirmProvider, Toaster] --> Common[(CommonLayout)<br/>public marketing/auth]
  Root --> Dash[(DashboardLayout)<br/>DashboardShell + Sidebar]
  Common --> PublicPages[Landing, login, signup, reset, invitations, verify, legal, demo]
  Dash --> UserPages[Dashboard, prescriptions, patients, chambers, appointments, finance, notifications, profile, settings, subscription]
  Dash --> AdminPages[/dashboard/admin/*]
  Dash --> InstPages[/institution/*<br/>gated owner/admin]
  Client[lib/api-client.ts] --> Backend[(Presciya backend /api/v1)]
  Proxy[src/proxy.ts<br/>Next 16 proxy/middleware] --> Backend
```

---

## 2. App Router structure

```text
src/app/
├── layout.tsx                 # root: fonts, theme, auth, confirm, toaster
├── error.tsx / not-found.tsx  # global error/404
├── globals.css                # tokens, utilities, print styles
├── (CommonLayout)/
│   ├── layout.tsx             # Navbar + Footer
│   ├── page.tsx               # marketing landing
│   ├── demo/page.tsx          # marketing/demo page
│   ├── login, signup, forgot-password, reset-password
│   ├── invitations/page.tsx   # pending invitations
│   ├── invitations/[token]    # accept/decline invitation
│   ├── select-workspace       # redirects to /dashboard
│   ├── verify/prescription/[code]  # public verification
│   ├── privacy, terms
├── (DashboardLayout)/
│   ├── layout.tsx             # DashboardShell
│   ├── loading.tsx, error.tsx
│   ├── dashboard/...          # user + admin dashboard
│   └── institution/...        # institution management (gated)
```

Route groups `(CommonLayout)` and `(DashboardLayout)` do not affect URLs. They exist
to apply different shells.

### Public routes

- `/` landing, `/demo`, `/privacy`, `/terms`
- `/login`, `/signup`, `/forgot-password`, `/reset-password`
- `/invitations`, `/invitations/[token]`
- `/verify/prescription/[code]`
- `/select-workspace` (requires session; redirects to `/dashboard`)

### Protected routes

- `/dashboard` and all `/dashboard/*`
- `/institution` and all `/institution/*`
- `/dashboard/admin/*` (SUPER_ADMIN only)

Protection is implemented twice:

1. `src/proxy.ts` (Next 16 proxy/middleware) checks cookies and calls `/auth/me` to
   gate navigation and admin routes.
2. Pages/hooks/layouts assume the backend will reject unauthorized API calls.

The proxy is a UX guard, not the security boundary. Backend authorization is
authoritative.

---

## 3. Layout hierarchy

```mermaid
flowchart TD
  HTML[html/body] --> Theme[ThemeProvider]
  Theme --> Auth[AuthProvider]
  Auth --> Confirm[ConfirmProvider]
  Confirm --> Main[main]
  Main --> Toaster[Toaster]
  Main --> Layout{Layout group}
  Layout -->|Common| Navbar[Common Navbar/Footer]
  Layout -->|Dashboard| Shell[DashboardShell]
  Shell --> Sidebar[Sidebar]
  Sidebar --> Nav[Main / Institution / Admin / Account nav]
  Shell --> Content[Page content + mobile header]
```

- Root layout loads Inter (Latin) with `next/font`, sets metadata, wraps providers and
  renders the global toaster.
- Common layout has a fixed marketing navbar and footer.
- Dashboard layout renders `DashboardShell`: fixed desktop sidebar, mobile top bar and
  slide-out sidebar, scrollable main. It includes `print:` overrides so prescription
  and report printing hide navigation.
- `/institution/layout.tsx` is a client gate: it checks `/system/availability` and the
  active workspace type/role. Only INSTITUTION OWNER/ADMIN can render the children;
  otherwise it redirects or shows a coming-soon screen.
- `/dashboard/admin/layout.tsx` is a pass-through; admin protection comes from the
  proxy and backend.

---

## 4. Authentication state

Provider: `src/hooks/useAuth.tsx`.

- `user` state comes from `GET /auth/me` only when a local session hint exists
  (`localStorage["presciya.session"]`).
- On login it stores the returned access token in a JS-readable cookie, marks the
  session hint, stores the first workspace id, and (when a workspace exists) calls
  `/auth/switch-workspace` to get a scoped token.
- SUPER_ADMIN is routed to `/dashboard/admin`; other users to `/dashboard`.
- Invitation-only users are routed to `/invitations`.
- `loading` blocks UI decisions until the `/auth/me` attempt finishes.
- Logout clears local state/hint/cookie, calls `/auth/logout` best-effort, and routes
  to `/login`.

There is no server-side session store in the frontend and no access to the HttpOnly
refresh token. Renewal happens through the Axios 401 interceptor → `/auth/refresh-token`
→ retry. `refreshSession` is single-flight to avoid refresh storms.

---

## 5. Workspace and context state

State lives in `localStorage` plus backend token claims:

| Key | Meaning | Consumers |
|---|---|---|
| `activeWorkspaceId` | selected workspace | Axios `x-workspace-id`, appointment URLs, institution gate, finance scope, sidebar |
| `activeChamberId` | selected chamber | Axios `x-chamber-id`, chamber/prescription/patient refetch triggers, settings fees |
| `workspaceScope` | `current` or `all` | Axios `x-workspace-scope`, dashboard/settings data scope |
| `financeScope` | finance workspace/all scope | `useFinanceScope` query params |
| `presciya.session` | session hint | `useAuth`, invitation pages |

Sidebar behavior:

- Loads `/workspaces` and `/chamber/my-chambers`.
- Shows workspace groups (Personal, Chambers, Hospitals & Clinics) and lets the user
  switch. Switching calls `/auth/switch-workspace`, resets scope/chamber, and reloads.
- Chamber selection is client-side: it stores `activeChamberId`; the backend token
  remains workspace-scoped.
- Institution groups are disabled/labelled "Soon" when `/system/availability` reports
  the institution feature disabled.

`useActiveChamber` broadcasts a custom event and listens for `storage`, so multiple
components refetch when the chamber changes.

---

## 6. API integration

See `docs/api.md` for the full mapping. Key design points:

- Two Axios clients with duplicated 401-refresh logic.
- Requests automatically carry workspace, chamber and scope headers.
- Auth endpoints are excluded from automatic refresh.
- Responses are unwrapped defensively (`res.data?.data ?? res.data`).
- Errors surface through `useApi`/`useNotification` and page-level states.
- No retry/backoff policy beyond the single refresh-token retry.
- No request cancellation except ad-hoc `active` flags and a dashboard sequence ref.

---

## 7. Form architecture and validation

- Most forms are local `useState` objects updated with `update(key, value)` helpers.
- `src/lib/validation.ts` defines Zod schemas for login, signup, patient,
  prescription, chamber, medicine search, profile and password change. Actual usage is
  partial; many pages implement inline checks (email regex, Bangladesh phone regex,
  required fields, password length).
- `src/components/patient/PatientFormDialog.tsx` handles patient create/update,
  including optional height (cm) and weight (kg) measurements reused by the

- Appointment booking and visit selection display stored height/weight; the direct
  editor context and patient banner read the latest patient measurements, while
  omitted patient-update fields do not overwrite existing values.
- `src/components/prescription/editor/PrescriptionEditor.tsx` orchestrates the direct
  A4 editor. It owns an `EditorDraft` (see `editor-types.ts`), loads patient/chamber/
  doctor/template context, renders `A4EditorCanvas` with inline `EditableTextBlock`s
  and `MedicineList`, and performs explicit save, autosave, finalize and print.
- Clinical sections use the fixed order Chief Complaints, History, On
  Examination, Diagnosis, Investigation, Instruction, Next Visit. On
  Examination is limited to BP, Pulse, Temp, R/R, Heart, Lungs, Bowel,
  Bladder, SpO2, Systemic and Others.
- The editor is document-first rather than wizard/form-first: doctors click clinical
  text directly on the A4 surface. Medicines use structured rows and popovers, not a
  single large medicine form.
- `src/components/prescription/editor/editor-types.ts` is the canonical
  frontend-to-backend prescription mapper. Active daily medicines use
  `scheduleVersion: 2` with Morning/Evening/Night/Mid-Night. Legacy Noon,
  `dosagePattern` and `frequency` values hydrate for old records only. The active form
  no longer sends a sample pattern or duplicate daily Dose/Quantity/Instruction fields;
  legacy `instruction`+`notes` collapse into one `Special Instructions` value.
- New prescription creation uses a per-operation `Idempotency-Key` held in component
  state until success, so retries reuse it and PATCH/autosave requests never do. The
  backend remains authoritative for replay/conflict behavior.
  Minimal pending metadata (key, operation ID, user/workspace, timestamp) is persisted   in localStorage for up to 6 days so refresh/crash retries recover the same key; it is   cleared on success, logout and workspace switch and never contains clinical content.
- New medicine form defaults are Morning 1, Evening 1, Night 1, Mid-Night 0 and
  Duration 7 days; an empty draft starts with no medicine row, so these defaults never
  appear in Rx until a real medicine is selected. The details dialog applies changes
  only on Apply; Cancel discards them.
- Medicine form numeric inputs force a light native color scheme so spinner and
  native select option text remain readable; all controls keep focus/hover styles.
- `src/components/finance/TransactionDialog.tsx` edits existing transactions only
  (there is no create-transaction backend endpoint).
- `src/components/appointment/AppointmentPaymentDialog.tsx` records payments with
  discount/free handling.
- Field-level errors are normally stored in a `fieldErrors`/`errors` object and shown
  inline.

Validation gaps:

- Frontend validation is not authoritative. Backend Zod schemas differ in places
  (e.g. prescription requires at least one medicine and structured medicine fields).
- Client-side confirmations (`ConfirmProvider`) are used for destructive actions, but
  the backend still enforces rules.

---

## 8. Shared components

- `components/layout` — `DashboardShell`, `Sidebar`, `Navbar`, `Footer`.
- `components/ui` — `Button`, `Card`, `Input`, `Label`, `Textarea`, `Toaster`,
  `use-toast`, `confirm` provider, `FeatureGate`, `ChamberGate`, `ComingSoon`,
  `ImageUploadField`.
- `components/prescription` - `components/prescription/editor/*` (direct A4 editor),
  `A4PreviewFrame`, `PrescriptionPrintModal`.
- `components/patient` — `PatientCombobox`, `PatientFormDialog`.
- `components/appointment` — `AppointmentVisitPicker`, `AppointmentPaymentDialog`.
- `components/finance` — `FinanceScopeBar`, `TransactionDialog`.
- `components/verification` — `VerificationNotice`.
- `components/providers` — `ThemeProvider`.

`FeatureGate` and `ChamberGate` are key UX/entitlement components:

- `FeatureGate` reads `/subscription/entitlements` (cached) and either renders
  children, shows an inline locked/blurred preview, or a full page upsell.
- `ChamberGate` blurs chamber-only features until a chamber is selected and offers
  chamber switching/creation.

---

## 9. State management and data fetching

- No global store. Local component state plus module-level caches:
  - `useMe` caches `/auth/me` and notifies subscribers.
  - `useEntitlements` caches entitlements, refreshes on focus/visibility.
  - `useUnreadCount` caches the unread count and broadcasts a window event.
  - `useActiveChamber` synchronizes through localStorage events.
- Custom hooks:
  - `useQuery(url)` — GET on URL change.
  - `useMutation(method)` — POST/PUT/PATCH/DELETE.
  - `useApi` — imperative request helper.
  - `useRefreshOnFocus` — focus/visibility refetch.
  - `useFinanceScope`, `useAvailability`, `useDismissable`.
- Many pages bypass hooks and call `apiClient` directly, then keep local state.
- Refetching after mutations is usually an explicit `refetch()`/`load()` call; there
  is no cache invalidation graph.

---

## 10. Subscription/entitlement UI behavior

- Entitlements are fetched once per module session and cached for all gates.
- `FeatureGate` keys used across the app include `finance`, `appointments`,
  `prescription_templates`, `custom_branding`, `watermark`, `visiting_fees`,
  `prescription_language`, `prescription_design_templates`.
- The subscription page lists plans and features, shows usage progress, validates
  vouchers against a selected/current plan, and subscribes with an explicit payment
  method. It hides features marked `implemented: false` in
  `API_ROUTES.PLAN_FEATURE_INFO` (`advanced_pdf`, `export`).
- Patient list search/pagination is server-side. Patient detail loads patient and
  timeline once, then lazily fetches paginated prescription history only when the
  Prescriptions tab is opened.
- The chambers page shows the `max_chambers` limit and disables creation when reached.
- Verification status (from `/auth/me`) also disables some writes (e.g. add chamber)
  and shows `VerificationNotice`.
- UI entitlement state is advisory. The backend re-checks every feature/quota.

---

## 11. Prescription creation and rendering

```mermaid
sequenceDiagram
  participant E as PrescriptionEditor
  participant API as Backend
  participant P as Patient / context APIs
  participant M as PrescriptionPrintModal

  E->>P: GET /chambers, /doctor/profile, /prescription-templates
  E->>API: GET /patient/:id (full patient on selection)
  E->>API: GET /medicine/search (autocomplete)
  E->>API: POST /prescription (explicit Save Draft)
  E->>API: PATCH /prescription/:id (Save Draft/autosave)
  E->>API: POST /prescription/:id/finalize (explicit confirm)
  API-->>E: finalized record (serial + verification code)
  E->>M: open preview/print for finalized record
  M->>API: GET /prescription/:id/preview (HTML)
  M->>API: GET /prescription/:id/print (HTML, new window)
```

- The direct A4 editor is responsible for patient/chamber selection, inline clinical
  editing, medicines, investigations, vitals, template/language selection and
  save/finalize orchestration.
- Editing happens directly on a React-rendered A4 surface. The editor supports five
  template layouts, page-guide markers, page-count display, watermark/logo/footer and
  doctor/chamber context.
- New drafts require an explicit **Save Draft**. Existing drafts autosave after 1.5 s
  of idle time and also support Ctrl/Cmd+S. Save failures keep the draft dirty and
  surface an error/retry path.
- Finalize is always explicit and confirmed. Finalized prescriptions are read-only in
  the editor; amendment creates a new draft.
- Preview and print are backend-rendered HTML and remain the canonical layout. The
  frontend React A4 canvas is an editing approximation. The finalized PDF is
  generated by the backend from that HTML and downloaded through
  `GET /prescription/:id/pdf`.
- The backend stores a full finalized snapshot (doctor, chamber, footer, watermark,
  patient demographics, clinical/examination data, observations, medicines,
  investigations) so later profile/chamber/medicine changes do not rewrite the
  historical record. Legacy partial snapshots fall back to live data for missing keys.
- The editor renders consecutive fixed A4 pages and redistributes medicine rows so a
  row is never split. Clinical sections remain on page 1. Backend pagination remains
  authoritative for final output.
- Long clinical text is split into stable chunks, and clinical/medicine blocks are
  paginated independently into consecutive fixed A4 pages. Headings are repeated with
  `(continued)` labels, medicine rows stay intact, and footer/signature moves only to
  the final page.
- Automated browser coverage lives in `e2e/` and runs against a disposable PostgreSQL
  database on dedicated ports. Canonical HTML and React editor screenshots are compared
  with Playwright visual snapshots (anti-aliasing-tolerant thresholds), alongside
  lifecycle, mobile, PDF, responsive and console/network assertions.
- There is no client-side PDF generation. The Download PDF action navigates a
  same-origin Next.js route (`/api/prescriptions/:id/pdf`) that proxies the backend
  PDF endpoint, so the browser downloads the canonical generated file without CORS.
  The backend route remains the authorization/rendering boundary.

---

## 12. Intended vs actual responsive strategy

- Tailwind responsive classes (`sm:`, `md:`, `lg:`) are used throughout.
- Sidebar: fixed on desktop, hidden behind a mobile header/menu on small screens.
- Tables use horizontal overflow containers.
- Cards use responsive grids.
- Print styles hide navigation and use full-width layouts for prescription/report
  printing.
- Some fixed-width marketing images (`size-110`, `w-125`, etc.) and very dense
  dashboard cards may overflow on small screens; **NEEDS VERIFICATION** on real
  devices.

---

## 13. Error, loading and empty states

- Most data pages implement loading skeletons/spinners and empty states.
- Dashboard has a distinct load-error banner with retry.
- Patient detail, prescription detail and finance pages show explicit error states.
- `FeatureGate`/`ChamberGate` provide locked/upsell/loading states.
- Toasts are used for mutation success/failure.
- `src/app/error.tsx` and `(DashboardLayout)/error.tsx` catch render errors at the root
  and dashboard levels.
- Not every page handles all states consistently (e.g. some `catch {}` blocks silently
  empty data).

---

## 14. Upload architecture

- `ImageUploadField`:
  - accepts JPEG/PNG/WebP up to 5 MB client-side,
  - shows local preview,
  - uploads via `apiClient.upload("/uploads/image", FormData)`,
  - receives a Cloudinary or local `/uploads` URL and stores it in the parent form.
- Used for chamber logo, watermark image, personal prescription branding/logo and
  doctor signature/profile flows (signature upload in profile uses a separate input).
- Admin CSV import uses FormData directly against `/admin/medicines/import`.
- The backend resizes/converts images and returns `{ url, publicId, width, height,
  format, bytes }`. Local fallback is development/test only; production fails closed
  when durable storage is unavailable.
- Verification document upload exists in the backend but no frontend UI was found.

---

## 15. Frontend/backend responsibility split

Frontend responsibilities:

- Rendering, navigation, forms, client-side validation and UX gates.
- Session hint/cookie management and token refresh.
- Workspace/chamber/scope selection and propagation.
- Optimistic/refetch behavior after mutations.
- Entitlement-driven UI (advisory).

Backend responsibilities (authoritative):

- Authentication, session revocation, authorization and workspace isolation.
- Professional verification and feature/plan quotas.
- Data validation and integrity, audit logging.
- Fee/revenue calculations, payments, finance.
- Prescription finalization, serials, verification codes and HTML rendering.
- File/email integrations.

The frontend must never be treated as an authorization boundary. Any client-side
role/entitlement check must have a matching backend check.

---

## 16. Known architectural inconsistencies

- Two Axios clients with duplicated refresh logic and different defaults.
- Unused `src/env.ts` with variables not present in `.env.example`.
- `src/lib/roles.ts` defines a `MANAGER | INSTITUTION | ADMIN` model that does not
  match the backend's `WorkspaceRole`; it appears unused.
- Many pages call `apiClient` inline instead of a service layer, making endpoint
  changes expensive.
- Mixed response unwrapping patterns.
- Several backend capabilities have no UI (subscription cancel, finance categories,
  chamber schedules, verification documents, medicine favorites, admin login history).
- The subscription payment method is supplied by the UI. The backend now rejects paid
  self-activation without a gateway (`402 PAYMENT_VERIFICATION_REQUIRED`); paid plans
  are activated by a SUPER_ADMIN through the admin API.
