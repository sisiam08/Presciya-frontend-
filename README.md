# Presciya Frontend

Next.js web client for Presciya, a multi-tenant digital prescription and practice
management platform for Bangladesh.

- Framework: Next.js **16.2.6** (App Router, Turbopack)
- UI: React **19.2.4**, TypeScript, Tailwind CSS v4
- Icons/motion: `lucide-react`, `framer-motion`
- Charts: `chart.js` + `react-chartjs-2`
- HTTP: Axios with cookie-based authentication
- Themes: `next-themes` (light/dark/system)

## Documentation

- [docs/progress.md](docs/progress.md) — implementation status, known issues, next steps
- [docs/api.md](docs/api.md) — client/server API integration, endpoint map, mismatches
- [docs/system_design.md](docs/system_design.md) — App Router architecture, state, flows
- [AGENTS.md](AGENTS.md) — mandatory rules for future coding agents

## Directory structure

```text
frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx                 # root providers (theme, auth, confirm, toaster)
│   │   ├── globals.css                # Tailwind v4 tokens, utilities, print styles
│   │   ├── (CommonLayout)/             # marketing + auth + public pages
│   │   └── (DashboardLayout)/          # dashboard, admin, institution pages
│   ├── components/
│   │   ├── layout/                     # Sidebar, Navbar, Footer, DashboardShell
│   │   ├── ui/                         # buttons, inputs, gates, dialogs, toasts
│   │   ├── prescription/               # Direct A4 editor, A4 preview, print modal
│   │   ├── patient/ appointment/ finance/ verification/
│   │   └── providers/
│   ├── hooks/                          # useAuth, useApi, useMe, useEntitlements, …
│   ├── lib/                            # api clients, auth session, constants, utils
│   ├── types/                          # shared TypeScript types/enums
│   ├── data/marketing.json
│   ├── env.ts                          # unused T3 env schema (legacy)
│   └── proxy.ts                        # Next 16 proxy/middleware route guard
├── public/
├── docs/
└── package.json
```

## Prerequisites

- Node.js 20+ (Next.js 16 requirement; this machine used a compatible Node install)
- The Presciya backend running and reachable (default `http://localhost:5000/api/v1`)
- Backend database, Resend configuration, and Cloudinary (or local upload fallback) for full functionality

## Environment

Create `.env.local` (or `.env`) with:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
```

This is the only runtime environment variable used by active code. `src/env.ts`
references `BACKEND_URL`, `FRONTEND_URL` and `API_URL`, but it is **unused**; do not
rely on it.

Note: `src/lib/api-client.ts` falls back to `http://localhost:3001/api` if
`NEXT_PUBLIC_API_URL` is missing. That fallback does not match the backend default.
Always set `NEXT_PUBLIC_API_URL`.

## Install and run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

> If PowerShell blocks `npm.ps1` (`running scripts is disabled`), use
> `npm.cmd <script>` or adjust the execution policy.

## Build and start

```bash
npm run build
npm start
```

The first build can fail with a type error referencing `.next/dev/types/routes.d.ts`
(`AppRoutes = never`) if stale dev artifacts exist. Remove `.next` and rebuild:

```powershell
Remove-Item -Recurse -Force .next
npm.cmd run build
```

Verified on 2026-12-10: build succeeds after clearing `.next`; 41 routes generated.

## Tests

```bash
npm test
npm run test:e2e
```

`npm test` runs 24 Node tests covering medicine schedule mapping, legacy compatibility, clinical pagination and idempotency-key reuse and 6-day refresh recovery.
`npm run test:e2e` builds the app into `.next-e2e`, creates isolated fixtures in a
disposable PostgreSQL database, starts dedicated backend/frontend ports, and runs 22
Playwright lifecycle/mobile/PDF/password/upload/medicine-form/idempotency-refresh/visual tests. Visual baselines live in
`e2e/visual-templates.spec.ts-snapshots/`.

The E2E database default is
`postgresql://postgres:postgres@localhost:55432/presciya_e2e?schema=public`; override
with `E2E_DATABASE_URL`. Never point it at production.

## Lint

```bash
npm run lint
```

Current state: **0 errors, 369 warnings** (mostly `no-explicit-any`, unused vars,
hook dependency/setState-in-effect warnings, `<img>` usage).

## Routes overview

Public:

- `/` landing, `/demo`, `/privacy`, `/terms`
- `/login`, `/signup`, `/forgot-password`, `/reset-password`
- `/invitations`, `/invitations/[token]`
- `/verify/prescription/[code]`

Authenticated:

- `/dashboard` — analytics overview
- `/dashboard/prescriptions`, `/dashboard/prescriptions/[id]`,
  `/dashboard/prescriptions/templates`
- `/dashboard/patients`, `/dashboard/patients/[id]`
- `/dashboard/chambers`
- `/dashboard/appointments`
- `/dashboard/finance`, `/dashboard/finance/transactions`,
  `/dashboard/finance/reports`
- `/dashboard/notifications`
- `/dashboard/profile`, `/dashboard/settings`, `/dashboard/subscription`

Admin (SUPER_ADMIN):

- `/dashboard/admin` and child pages: users, verifications, plans, features,
  subscriptions, medicines, workspaces, audit-logs

Institution (OWNER/ADMIN, feature-gated):

- `/institution`, `/institution/doctors`, `/institution/departments`,
  `/institution/invitations`, `/institution/settings`

## How auth and API calls work

- Login issues cookies. The client stores a session hint and a JS-readable access
  token cookie, then switches to the first workspace to obtain a scoped token.
- `src/lib/api-client.ts` automatically sends `x-workspace-id`, `x-chamber-id` and
  `x-workspace-scope` headers from localStorage.
- On a `401`, the client refreshes via `/auth/refresh-token` once and retries.
- `src/proxy.ts` gates protected routes and admin routes for UX. It is **not** a
  security boundary; the backend enforces authorization.

See [docs/api.md](docs/api.md) and [docs/system_design.md](docs/system_design.md).

## Important development notes

- Prefer `apiClient` (`src/lib/api-client.ts`) for new calls.
- Do not trust client-side role or entitlement checks; mirror rules on the backend.
- Keep workspace/chamber/scope state in the existing localStorage keys and headers.
- Prescription preview/print is backend HTML. The finalized Download PDF action
  requests the backend `GET /prescription/:id/pdf` endpoint and downloads a generated
  PDF. The React A4 editor canvas is an editing approximation, not the canonical
  print/PDF renderer.
- The previously reported change-password, subscription voucher/subscribe and
  institution-invitation contract mismatches are fixed. See
  [docs/progress.md](docs/progress.md) before changing those payloads.
- Institution features are hidden/blocked while the backend feature flag is disabled.
