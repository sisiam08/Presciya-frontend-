# Presciya Frontend — Implementation Progress

Last verified: **2026-12-12** on branch `main` (base commit `109d753`), after
the direct A4 editor, clinical layout/measurement fixes, password visibility, uploads and automated Playwright coverage.

Commands used and results:

```powershell
npm.cmd test        # PASS: 24 medicine/schedule mapping, clinical pagination, idempotency-key and recovery tests
npm.cmd run test:e2e # PASS: 25 Playwright lifecycle/mobile/PDF/upload/medicine-form/medicine-sync/idempotency-refresh/visual tests
npm.cmd run lint    # PASS: 0 errors, 369 warnings (existing baseline)
npm.cmd run build   # PASS after clearing .next (Next.js 16.2.6)
```

Build detail: `next build` requires a clean `.next` in this environment. A stale
`.next/dev/types` tree or a transient Turbopack `next/font` resolution error can fail
the build; removing `.next` and rebuilding succeeds. All 41 routes were generated and
the proxy/middleware compiled. These are generated-artifact/cache issues, not source
type errors.

Node tests in `tests/` cover prescription mapping and clinical chunk/page pagination. A
Playwright suite in `e2e/` covers the full lifecycle, mobile, responsive, template
visuals and PDFs.

Medicine detail edits now write through to the parent Rx editor on every change (live),
so adding/editing/removing a medicine is reflected immediately; the dialog captures the
original value on open so Cancel reverts live edits. Regression coverage lives in
`e2e/medicine-sync.spec.ts` (live update, multiple-medicine independence, removal,
reopen, autosave/reload).

---

## A. Application status

### Completed / working (verified by source + build)

- Next.js 16 App Router application with two layout groups and a responsive dashboard
  shell.
- Marketing landing page, demo page, privacy/terms pages, login, signup (two-step OTP),
  forgot/reset password views.
- Auth session lifecycle: hint + cookie, `/auth/me` bootstrap, single-flight token
  refresh, logout, proxy route protection and admin route guarding.
- Workspace switcher (Personal / Chambers / Institution groups), chamber selection,
  workspace/chamber/scope header propagation.
- Dashboard analytics: KPI cards, 15-day line chart, gender doughnut, 7-day bar chart,
  top medicines, today's appointment count, verification notice.
- Patients: directory with search, create/edit dialog, soft delete, detail with
  overview/prescriptions/timeline tabs and prescription print modal.
- Prescriptions: list/search/filter, **Direct A4 Prescription Editor** (full-screen
  document surface with inline clinical editing, structured medicine rows, patient/
  doctor/chamber context, template-aware layouts, autosave for existing drafts,
  explicit Save Draft, explicit Finalize, amendment, preview/print), PDF
  download, consecutive A4 page stacking, mobile focused bottom-sheet editing, and
  templates page.
- Chambers: cards, create/edit modal with branding/watermark gates and logo upload,
  delete, plan chamber-limit display, verification gate.
- Appointments: list by date with chamber gate/feature gate, create with patient
  selection/new-patient dialog, visit type and payment intent, status updates, payment
  dialog with discount/free and revenue split display.
- Finance: dashboard with income/expense/net, charts, workspace/period scope bar,
  transactions list with filters/pagination/edit/delete, reports with print support.
- Subscription: current plan/usage, expiry warning, plan catalog with entitlement
  comparison, voucher input, billing history.
- Settings: prescription language/template with live preview, visiting fees (chamber
  context), personal prescription branding, data scope, security tab (password form).
- Profile: account info, doctor professional details, signature upload, verification
  submission.
- Notifications: list, unread filter, mark one/all read, delete, unread badge.
- Public prescription verification page.
- Invitations: pending list, accept/decline, token page with login redirect.
- Admin: dashboard/stats, users, verifications review, plans/feature matrix, feature
  flags, subscriptions overview, medicine DB + CSV import, workspaces, audit logs.
- Institution: overview, doctors, departments, invitations, settings (profile,
  branding, revenue share) — rendered only when the backend institution flag is on and
  the active workspace is INSTITUTION OWNER/ADMIN.
- Image upload field (Cloudinary via backend).
- Theme (light/dark/system), toasts, confirmation dialogs, feature/chamber gates.

### Partially completed

- **Finance** — read/report/edit/delete work; manual transaction creation and category
  management UI are missing.
- **Profile/verification** — verification submit works; document upload UI is absent,
  so verification can be submitted without the document-upload step the backend
  exposes.
- **Institution UI** — implemented but blocked by the globally disabled institution
  feature and by the owner/admin-only layout gate.
- **Admin subscriptions** — page is a stats + audit-log view; there is no dedicated
  subscription management endpoint/UI locally; the backend exposes
  `POST /admin/workspaces/:workspaceId/subscription` for manual SUPER_ADMIN activation,
  but there is no frontend for it yet.
- **Subscription payment** — the UI now sends a valid `paymentMethod`, but the backend
  now rejects paid self-activation with `402 PAYMENT_VERIFICATION_REQUIRED` because no
  gateway exists; the page surfaces the API error and free plans still activate.
- **Patient directory KPIs** — total uses server `meta.total`; male/female/new-this-week
  values are explicitly labelled as current-page counts because the backend does not
  expose global demographic aggregates.

### Not implemented / missing in the UI

- Manual finance transaction creation.
- Finance category create/edit/delete UI.
- Chamber schedule create/delete UI.
- Subscription cancel UI.
- Medicine favorites add/remove UI (search marks favorites, but no explicit toggle).
- Verification document upload UI.
- Admin login-history page (backend endpoint exists).
- Member role/suspend/restore/remove UI for workspaces.
- Pixel-level visual regression of downloaded PDFs (server PDF generation itself is covered by Playwright and backend integration tests).
- Dedicated empty/error states on a few pages (some errors are silently swallowed).

### Known bugs

1. `API_ROUTES.DEPARTMENTS.LIST` path does not match the backend and is unused.
2. `src/env.ts` is unused and references env vars that are not configured.
3. `src/lib/roles.ts` defines a legacy role model not used by the app.
4. Playwright download events can be intercepted by browser extensions (for example
   IDM); the same-origin PDF route itself is covered and file-validated.
5. Several `catch {}` blocks clear data silently instead of surfacing errors.
6. Subscription creation previously activated/recorded payment as PAID without a
   gateway. The backend now rejects paid self-activation (`402
   PAYMENT_VERIFICATION_REQUIRED`); paid plans require SUPER_ADMIN activation and the
   page surfaces the API error.
7. The editor paginates long clinical text and medicine rows into consecutive fixed
   A4 pages. Canonical backend HTML/PDF remains the final print authority.
8. Mobile uses a scaled A4 preview plus focused bottom-sheet section editing; tablets
   at 768px retain the desktop canvas with horizontal overflow when needed.
9. The A4 editor is a React layout approximation of the backend templates. Automated
   visual snapshots now cover all five canonical templates, Bangla, and editor surfaces,
   with a tolerance for anti-aliasing differences.
10. Patient identifier is still not supplied by the backend renderer, so the printed
    Patient ID line remains blank.

### Known technical debt

- Two Axios clients with duplicated refresh logic and different base-URL fallbacks.
- No API service layer; endpoints are inline across pages/components.
- Mixed response unwrapping (`res.data.data` vs `res.data`) and raw `any` usage.
- 369 ESLint warnings (mostly `no-explicit-any`, unused vars, setState-in-effect,
  missing hook dependencies, `<img>` usage). Zero errors.
- Tests cover mapping, clinical pagination and Playwright lifecycle/visual flows; component-level React unit tests remain absent.
- Marketing claims (offline sync, HIPAA/ISO, WhatsApp delivery) are not verified by
  the codebase.
- `@tanstack/react-form` dependency appears unused.
- Stale `.next/dev` types can break `next build` until `.next` is removed.

### Blocked tasks

- Institution flows are blocked in normal environments until the backend admin enables
  the `institution` feature flag.
- End-to-end verification of auth/payment/subscription flows requires a running
  backend, database and email/Cloudinary configuration. Not performed here.
- Verifying responsive behavior on real devices was not performed.

---

## B. Feature-by-feature progress

Status legend: **COMPLETED**, **PARTIALLY COMPLETED**, **NOT IMPLEMENTED**,
**BLOCKED**, **NEEDS VERIFICATION**.

| Feature | Status | Frontend implementation | Backend dependency | Missing / limitations |
|---|---|---|---|---|
| Marketing landing/demo/legal | COMPLETED | `(CommonLayout)/page.tsx`, `demo`, `privacy`, `terms` | none | Some claims are marketing-only (offline, certifications) |
| Login | COMPLETED | `login/page.tsx`, `useAuth` | `/auth/login`, `/auth/me` | — |
| Signup + OTP | COMPLETED | `signup/page.tsx` | `/auth/sendOTP`, `/auth/signup`, `/system/availability` | Institution option gated by flag |
| Forgot/reset password views | COMPLETED | `forgot-password`, `reset-password` | `/auth/forget-password`, `/auth/reset-password` | — |
| Change password | COMPLETED | Settings Security tab | `/auth/change-password` | Current password verified by backend; other sessions revoked |
| Session refresh/logout | COMPLETED | `auth-session.ts`, `api-client.ts`, `useAuth` | `/auth/refresh-token`, `/auth/logout` | Manual cookie + hint; no expiry timer |
| Route protection | COMPLETED | `src/proxy.ts` | `/auth/me` | UX guard only |
| Workspace switcher | COMPLETED | `Sidebar.tsx`, `useAuth` | `/workspaces`, `/auth/switch-workspace` | Reloads page; creates a new backend session |
| Workspace/chamber/scope propagation | COMPLETED | `api-client.ts`, `useActiveChamber`, settings | headers/`workspaceScope` | Dashboard now sends `workspaceScope=all` |
| Invitations (personal) | COMPLETED | `invitations` pages | `/workspaces/invitations/*` | — |
| Invitations (institution) | COMPLETED | `institution/invitations` | same | Accept/reject sends the invitation `token` |
| Dashboard analytics | COMPLETED | `dashboard/page.tsx` | `/analytics/dashboard`, `/appointment/:ws` | Uses `workspaceScope=all` |
| Patients list/create/edit/delete | COMPLETED | `patients/page.tsx`, `PatientFormDialog` | `/patient/*` | Server-side search + pagination; KPI demographic counts are page-level |
| Patient detail/timeline | COMPLETED | `patients/[id]/page.tsx` | `/patient/:id`, `/prescriptions`, `/timeline` | Prescription tab is paginated and lazy-loaded |
| Prescription list | COMPLETED | `prescriptions/page.tsx` | `/prescription/my-prescriptions` | Client-side filter; no pagination |
| Prescription direct A4 editor | COMPLETED | `components/prescription/editor/*` | chambers, patients, doctor profile, medicines, templates, prescriptions | Consecutive fixed A4 pages; mobile focused bottom sheets; backend print/PDF canonical |
| Prescription draft save/autosave | COMPLETED | `PrescriptionEditor`, `editor-types` | `/prescription` POST/PATCH | Explicit Save Draft; existing drafts autosave; new drafts do not autosave before first save |
| Prescription medicine data integrity | COMPLETED | `editor-types.ts`, `Medicine*` components | `/medicine/search`, prescription create/update | Preserves medicineId and all structured fields; tested by Node mapping tests |
| Prescription preview/print | COMPLETED | `A4PreviewFrame`, `PrescriptionPrintModal` | `/prescription/:id/preview`, `/print` | HTML print only after finalize |
| Prescription PDF download | COMPLETED | `PrescriptionPrintModal`, detail page, `/api/prescriptions/[id]/pdf` proxy | `/prescription/:id/pdf` (generated internally) | Requires backend Chrome/Chromium runtime |
| Prescription finalize/amend/delete | COMPLETED | editor/list/detail | corresponding endpoints | Finalize is explicit and locks editor; amendment creates a new draft |
| Prescription templates | COMPLETED | `templates/page.tsx`, editor | `/prescription-templates` | Feature-gated; template application is copy-only |
| Medicine search | COMPLETED | editor medicine rows, comboboxes | `/medicine/search` | Keyboard autocomplete; favorites toggle UI absent |
| Chambers list/create/edit/delete | COMPLETED | `chambers/page.tsx` | `/chamber/*` | Branding/watermark gated |
| Chamber schedules | NOT IMPLEMENTED (UI) | — | endpoints exist | No UI |
| Appointments list/create | COMPLETED | `appointments/page.tsx`, `AppointmentVisitPicker` | `/appointment/*`, fees, patients | Two backend paths; UI uses the main one |
| Appointment payment | COMPLETED | `AppointmentPaymentDialog` | payment endpoint | No refund UI/endpoint |
| Appointment status | COMPLETED | list | status endpoint | — |
| Visiting fees | COMPLETED | settings Fees tab | `/visiting-fee/*` | Chamber context only |
| Revenue share | PARTIALLY COMPLETED | institution settings | `/revenue-share/*` | Institution flag must be on |
| Finance dashboard | COMPLETED | `finance/page.tsx` | `/finance/reports`, `/transactions` | BDT assumed |
| Finance transactions | COMPLETED | `finance/transactions` | list/update/delete | No create; no category management UI |
| Finance reports | COMPLETED | `finance/reports` | `/finance/reports` | Print via browser |
| Finance categories | PARTIALLY COMPLETED | read in dialogs | list/create/update/delete | No management UI |
| Subscription view | COMPLETED | `subscription/page.tsx` | `/subscription/my-subscription`, plans, billing | — |
| Voucher/subscribe | COMPLETED | subscription page | validate/subscribe | Sends variant id + payment method; paid self-activation now returns `402 PAYMENT_VERIFICATION_REQUIRED` (SUPER_ADMIN activation required) |
| Subscription cancel | NOT IMPLEMENTED (UI) | — | endpoint exists | No UI |
| Entitlement gating | COMPLETED | `useEntitlements`, `FeatureGate` | `/subscription/entitlements` | Advisory only |
| Profile | COMPLETED | `profile/page.tsx` | `/auth/me`, `/doctor/profile`, `/verification/submit` | Account phone persists via `/auth/me`; document upload UI still absent |
| Settings — prescription | COMPLETED | `settings/page.tsx` | `/doctor/profile`, template preview | Feature-gated language/template |
| Settings — fees | COMPLETED | settings | `/visiting-fee/me` | — |
| Settings — branding | COMPLETED | settings | `/doctor/profile`, uploads | Personal context only |
| Settings — data scope | COMPLETED | settings | headers | Requires reload |
| Settings — security | COMPLETED | settings | `/auth/change-password` | Other sessions revoked by backend |
| Notifications | COMPLETED | `notifications/page.tsx`, `useUnreadCount` | `/notifications/*` | No push/websocket |
| Public verification | COMPLETED | `verify/prescription/[code]` | `/prescription/:id/verify` | — |
| Image upload | COMPLETED | `ImageUploadField` | `/uploads/image` | Verification docs UI missing |
| Admin dashboard | COMPLETED | `admin/page.tsx` | `/admin/stats`, `/admin/plans` | Raw API shapes |
| Admin users | COMPLETED | `admin/users` | `/admin/users*` | Soft-delete only |
| Admin verifications | COMPLETED | `admin/verifications` | `/verification/*` | — |
| Admin plans/features | COMPLETED | `admin/plans`, `admin/features` | `/admin/plans*`, `/admin/features*` | — |
| Admin subscriptions | PARTIALLY COMPLETED | `admin/subscriptions` | stats + audit logs | No dedicated subscription API |
| Admin medicines | COMPLETED | `admin/medicines` | `/admin/medicines*`, CSV import | — |
| Admin workspaces | COMPLETED | `admin/workspaces` | `/admin/workspaces` | Read-only |
| Admin audit logs | COMPLETED | `admin/audit-logs` | `/admin/audit-logs` | — |
| Admin login history | NOT IMPLEMENTED (UI) | — | endpoint exists | No page |
| Institution overview/doctors/departments | BLOCKED by default | `institution/*` | institution endpoints | Global flag disabled |
| Institution settings/branding/revenue | BLOCKED by default | `institution/settings` | institution + revenue endpoints | Global flag disabled |
| Theme/dark mode | COMPLETED | `ThemeProvider`, Navbar/Sidebar | none | — |
| Error/loading/empty states | PARTIALLY COMPLETED | many pages | — | Some silent catches and missing states |

---

## C. Testing status

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm.cmd test` | **PASS** - 24 mapping, pagination, idempotency-key and recovery tests |
| Playwright | `npm.cmd run test:e2e` | **PASS** - 25 tests: lifecycle, chamber/mobile/Bangla PDF, unpaid restriction, password visibility, signature upload, medicine form/empty Rx, real-time medicine dialog sync/removal/autosave, creation idempotency/refresh recovery, responsive/console, canonical templates and visual snapshots |
| Lint | `npm.cmd run lint` | **PASS** - 0 errors, 369 warnings |
| Build | `npm.cmd run build` | **PASS** - compiled, type-checked, 41 routes generated, Proxy (middleware) compiled |

### Automated browser QA executed on 2026-12-11 (re-run 2026-12-12 after backend security hardening)

The Playwright suite (`e2e/`) runs against an isolated disposable PostgreSQL database
and dedicated backend/frontend ports. It covers login, isolated personal/chamber
fixtures, long clinical pagination, medicine autocomplete/reorder, save/reopen, all
five templates, finalization/read-only/direct-mutation rejection, amendment, unpaid
appointment restriction, mobile bottom-sheet Cancel/Apply, medicine schedule initialization/zero handling/save-reopen, consolidated special instructions, Bangla PDF, responsive
viewports (1440/1280/768/390/360), console/network failures, and canonical visual
snapshots. Baselines are in `e2e/visual-templates.spec.ts-snapshots/`. Additional
manual evidence remains in `E:\Development\Projects\Presciya\qa-artifacts`.
Warning categories observed in lint output:

- `@typescript-eslint/no-explicit-any` (majority)
- unused variables (`_id`, etc.)
- `react-hooks/set-state-in-effect`
- `react-hooks/exhaustive-deps`
- `@next/next/no-img-element`

Not covered by the automated browser suite:

- Real OTP email delivery and signup against a live mail provider.
- Production database integration beyond the disposable PostgreSQL test databases.
- Institution feature-enabled end-to-end flows.
- Real payment gateway, refunds, revenue-share payout, and finance aggregates.
- Admin CSV import with real files.
- Visual regression for every possible watermark/missing-asset combination.

---

## D. Next steps (prioritized)

### Critical

1. Keep the Playwright suite passing against disposable PostgreSQL; expand auth,
   institutions, finance and admin coverage where safe fixtures exist.
2. Add a CI workflow that provisions the disposable database, builds, and runs unit,
   integration, E2E and visual tests.
3. Extend visual snapshots to missing logo/signature, watermark and 20+ medicine
   combinations.

### High

4. Add automated React component/E2E coverage for multi-page stacking, bottom-sheet
   editing and PDF download interactions.
5. Add UI for missing backend capabilities: manual finance transactions, finance
   categories, subscription cancel, chamber schedules, medicine favorites,
   verification document upload, admin login history.
6. Add an API service layer to centralize endpoint calls and response unwrapping.
7. Surface errors instead of silent `catch {}` on data pages.
8. Add a dedicated paginated prescription list on the Prescriptions page if the list
   grows beyond the current client-side filtering.

### Medium

9. Unify the two Axios clients and refresh logic.
10. Remove or wire up `src/env.ts`; align `.env.example` with actual usage.
11. Remove or correct `src/lib/roles.ts` and `API_ROUTES.DEPARTMENTS.LIST`.
12. Reduce `any` usage and fix hook-dependency/setState-in-effect warnings.
13. Add per-page metadata/robots where appropriate.
14. Add accessibility verification (focus traps in modals, form labels, keyboard
    navigation) across dialogs and the sidebar.
15. Add offline/error resilience and a global error boundary strategy.
16. Correct or qualify marketing claims that are not implemented (offline sync,
    certifications, WhatsApp/email delivery).

### Low

17. Replace `<img>` with `next/image` where appropriate.
18. Remove unused `@tanstack/react-form` if confirmed unused.
19. Add loading skeletons to remaining tables/cards.
20. Add mobile viewport testing and print CSS regression checks.

---

## E. Cross-application mismatches (frontend perspective)

The previously reported contract mismatches were fixed in this task and verified by
source tracing plus frontend build/lint and backend tests/build:

1. `POST /auth/change-password` is implemented by the backend; the Security tab uses
   `{ currentPassword, newPassword }`.
2. Voucher validation now sends `{ voucherCode, subscriptionVariantId }` and reads the
   nested voucher/finalPrice response.
3. Subscription creation now sends a valid `paymentMethod` from the shared enum list.
4. Institution invitation accept/reject now sends the invitation `token`.
5. Dashboard global scope now sends `workspaceScope=all` (and the client also sends
   `x-workspace-scope`), matching the backend resolver.
6. Doctor account phone updates use `PATCH /auth/me`, which persists `User.phone`.
7. Patient search and patient prescription history now use server-side pagination.
8. The Direct A4 editor sends the full medicine/clinical payload (including
   `medicineId`, structured dosing and `respiratoryRate`). New payloads omit legacy
   `advises`/`observationNotes`; old values stay in the database but are not rendered.
9. Remaining non-contract gaps: admin subscriptions remains read-only, and finance has
   no transaction-create endpoint on either side.

Latest editor/auth/upload fixes verified on 2026-12-11:

- Prescription sections render in the fixed order Chief Complaints, History, On
  Examination, Diagnosis, Investigation, Instruction, Next Visit in all five
  templates; Advice was removed from editor and printed output.
- On Examination exposes only BP, Pulse, Temp, R/R, Heart, Lungs, Bowel, Bladder,
  SpO₂, Systemic and Others.
- Height and weight are patient measurements, editable in the patient form and shown
  in the editor/printed patient banner.
- Login/signup/reset/settings password fields share an accessible show/hide control.
- Image and signature uploads work through Cloudinary or the local `/uploads`
  fallback; the profile signature flow is covered by Playwright.
- Draft editing retains the same prescription ID and does not consume quota again.

- Medicine editor removes the default sample dosage pattern, the redundant Dosage
  Pattern field, daily Dose and Quantity controls, the duplicate Rx instruction field
  and duplicate duration text. Active daily slots are Morning, Evening, Night and
  Mid-Night; legacy Noon schedules are preserved read-only until replaced.
- Medicine form state is controlled and verified after save/reopen; zero, empty and
  non-zero slot values render correctly.
- Appointment booking surfaces patient Height/Weight and the prescription context
  shows the latest stored measurements; patient updates preserve omitted values.
- Production uploads fail closed without durable storage; local fallback remains for
  development/test only.

- Screenshot QA fixed corrupted Temperature unit text (`°F`, no replacement glyph),
  replaced investigation remove glyphs with a Lucide X icon, removed fake
  Tablet/7-days/after-meal Rx content before medicine creation, initialized new
  schedules to Morning 1 / Evening 1 / Night 1 / Mid-Night 0, and added explicit
  Apply/Cancel semantics to the medicine details dialog.
- Medicine selects/numeric inputs force a light native color scheme so dropdown and
  spinner text stays readable; editor empty Rx now shows only the Rx heading and
  medicine entry state.

- Obsolete `PrescriptionBuilder.tsx` was removed after confirming no imports, dynamic
  imports, routes, barrel exports or tests referenced it. Shared utilities and the
  active direct A4 editor were unchanged; lint warnings dropped from 402 to 369.
- New prescription creation now sends one `Idempotency-Key` per logical create, reuses
  it after failed/retried requests, clears it after success, and never sends it on
  PATCH/draft updates. Playwright verifies header reuse, creation ID retention, edit
  requests without the key and double-submit prevention.
- Refresh/crash recovery now persists only the scoped key, operation ID and timestamp
  for up to 6 days (below backend 7-day retention). Recovery metadata is cleared on
  success, logout and workspace changes; Playwright covers a lost-response refresh replay.
Do not change backend contracts silently to make the UI pass. Update both sides and
their documentation together.
