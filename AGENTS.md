<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes â€” APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# AGENTS.md - Presciya Frontend

Mandatory instructions for any AI coding agent working in `frontend/`. Read this file
and `docs/` before changing code.

- Architecture and flows: `docs/system_design.md`
- API integration and mismatches: `docs/api.md`
- Status, known issues and next steps: `docs/progress.md`
- Setup and commands: `README.md`

If documentation and code disagree, inspect the code, then fix the documentation in
the same task. Never invent functionality.

## Next.js 16 warning

This project uses **Next.js 16.2.6**, which has breaking changes versus older Next.js
versions. Before writing framework-level code, read the relevant guide under
`node_modules/next/dist/docs/` and heed deprecation notices (see `AGENTS.md`).

In particular:

- Route protection lives in `src/proxy.ts`, not `middleware.ts`. Next 16 compiles it
  as "Proxy (Middleware)". Preserve the exported `proxy` function and `config.matcher`.
- Page props follow Next 16 conventions (`params`/`searchParams` are promises where
  used). Do not copy older Next.js patterns.
- The build uses Turbopack.

Stale `.next/dev/types` can break `next build` with type errors. Remove `.next` and
rebuild if that happens; do not "fix" generated files.

## General development rules

1. Read the relevant docs and inspect existing implementation before creating files or
   systems.
2. Reuse existing hooks, components, API clients, constants and layout shells. Do not
   create a second auth/session, workspace, scope, entitlement, toast, confirm, upload
   or API client system.
3. Use `apiClient` from `src/lib/api-client.ts` for new API calls. Prefer existing
   hooks (`useQuery`, `useMutation`, `useMe`, `useEntitlements`, `useActiveChamber`,
   `useFinanceScope`) when they fit.
4. Follow existing styling conventions: Tailwind utility classes and design tokens
   from `globals.css` (`bg-surface`, `text-on-surface`, `border-outline-variant`,
   `primary`, etc.). Do not introduce a second design system.
5. Keep TypeScript strict-compatible. Avoid adding `any`; the current warning count is
   already high.
6. Do not introduce dependencies without checking `package.json` and whether the
   existing stack already covers the need.
7. Do not refactor unrelated code. Keep changes scoped.
8. Preserve backward compatibility unless explicitly asked otherwise.
9. Never assume a backend feature exists because a button/page exists. Check
   `backend/` and `docs/api.md`.
10. Never fabricate test/build/lint results.

## Security rules

- Never hardcode secrets or credentials in client code. Only `NEXT_PUBLIC_*` values
  may reach the browser, and they must not be sensitive.
- Never log tokens, passwords, OTPs or medical/personal data.
- The frontend is **not** an authorization boundary. Backend checks are authoritative.
- Do not rely on `localStorage`, cookies or UI state for authorization decisions.
- Do not expose patient/medical data on public pages. The public verify page must show
  only non-sensitive verification fields.
- Preserve the existing access-token cookie/session-hint flow; do not weaken it or
  store refresh tokens in JS.
- If you add a mutating action, ensure the backend enforces the same role,
  verification, workspace and entitlement checks.
- Do not bypass `FeatureGate`, `ChamberGate` or verification notices just to make a
  screen render.

## API and contract rules

- Treat backend endpoints and response shapes as external contracts. Do not invent
  endpoints; verify them in `backend/src`.
- The auth, voucher, subscribe, institution-invitation and dashboard-scope mismatches
  have been corrected. Re-verify contracts in `backend/src` before changing payloads;
  do not reintroduce a client-only workaround.
- Keep workspace/chamber/scope propagation intact:
  - `activeWorkspaceId` â†’ `x-workspace-id`
  - `activeChamberId` â†’ `x-chamber-id`
  - `workspaceScope=all` â†’ `x-workspace-scope`
  - Finance uses its own `financeScope` query params.
- Preserve the single-flight refresh behavior and auth-endpoint exclusions in
  `auth-session.ts` / `api-client.ts`.
- Handle `{ success, message, data, meta }`, raw admin responses and paginated shapes
  defensively, as existing code does.
- Do not treat prescription HTML print/view as a PDF file.
- Prescription payload mapping lives in
  `src/components/prescription/editor/editor-types.ts`. Preserve every supported
  medicine and clinical field when changing create/update data; do not silently drop
  `medicineId`, structured dosing, `advises`, `respiratoryRate` or `observationNotes`.
- The backend remains the source of truth for finalized prescription snapshots,
  authorization, entitlements and HTML print rendering.

## Prescription editor rules

- The prescriptions page uses the direct A4 editor under
  `src/components/prescription/editor/`. The obsolete form-first
  `PrescriptionBuilder.tsx` was removed; do not reintroduce a parallel builder.
- Keep the editor document-first: clinical text is edited inline on the A4 surface,
  and medicines use structured rows/popovers. Do not reintroduce a separate form-first
  workflow.
- Preserve explicit Save Draft, autosave-for-existing-drafts, Ctrl/Cmd+S, dirty/saving/
  saved/error states, finalize confirmation, read-only finalized state and amendment.
- Autosave must never create duplicate prescriptions or finalize implicitly.
- Preview/print must use the existing `PrescriptionPrintModal` and canonical backend
  HTML. The Download PDF action must request the backend PDF endpoint; do not create a
  fake client-side PDF.
- Respect `prescription_design_templates` and `prescription_language` entitlements.
- Maintain keyboard navigation in medicine search/popovers and visible focus states.
- The canvas renders consecutive fixed A4 pages and redistributes medicine rows; the
  backend remains canonical for final print/PDF pagination and layout.

## State and UX rules

- Keep localStorage keys stable: `activeWorkspaceId`, `activeChamberId`,
  `workspaceScope`, `financeScope`, `presciya.session`.
- Do not create a new global store. Use local state + existing hooks.
- Preserve loading, empty, error and success states. Do not remove them.
- Use `ConfirmProvider` for destructive confirmations.
- Use `useNotification`/toaster for mutation feedback.
- Respect the institution feature gate (`/system/availability`) and owner/admin
  layout restriction.
- Preserve print behavior (`print:` classes) for prescriptions and reports.
- If you change data scope or chamber context, update all dependent pages that refetch
  on those keys.

## Validation rules

- Client validation improves UX; backend validation is authoritative.
- Reuse `src/lib/validation.ts` and existing inline validation patterns (Bangladesh
  phone regex in `lib/utils.ts`).
- Keep error messages actionable and consistent with existing wording.
- Do not remove backend-required fields from forms (for example structured prescription
  medicine fields, subscription payment method) without confirming the contract.

## Testing rules

- Node tests: `npm.cmd test` (or `npm test`) runs `tests/editor-types.test.mjs`,
  `tests/clinical-pagination.test.mjs` and `tests/prescription-idempotency.test.mjs`
  (24 tests, including medicine schedule/legacy, idempotency-key reuse and 6-day refresh recovery).
- Playwright: `npm.cmd run test:e2e` builds `.next-e2e`, provisions isolated fixtures in
  the disposable PostgreSQL database, starts ports 5100/3100, and runs 25 lifecycle,
  mobile, PDF, password visibility, upload, real-time medicine-dialog sync, creation idempotency/refresh recovery,
  responsive, console/network and visual regression tests. Set `UPLOAD_STORAGE=local` for isolated upload tests. Update
  snapshots deliberately with `npm run test:e2e:update`; never point E2E at production.
- Minimum verification for any UI change:
  - `npm run test` (or `npm.cmd test` on PowerShell) when mapping/logic changes.
  - `npm run test:e2e` for browser/workflow changes.
  - `npm run lint` (or `npm.cmd run lint` on PowerShell) â€” keep errors at 0 and
    warnings at or below the current baseline (369).
  - `npm run build` â€” must pass with a clean `.next` if stale type artifacts appear.
  - Manually verify loading, empty, error and success states.
  - Verify the affected workflow against a running backend where possible.
- Do not claim tests passed unless they were executed.

## Documentation rules (mandatory)

Whenever behavior, routes, API integration, state, feature status, dependencies or
configuration changes:

1. Update `docs/progress.md` (status, bugs, testing, next steps).
2. Update `docs/api.md` when any call, payload, response, header or endpoint changes.
3. Update `docs/system_design.md` when architecture or data flow changes.
4. Update `README.md` when setup, commands, dependencies or structure changes.
5. Update this `AGENTS.md` if rules or constraints change.

Keep docs accurate and current. Do not create bloated changelogs. Do not update
unrelated documents.

## Git rules

- Never commit, amend, push or create PRs unless explicitly requested.
- Inspect `git status` before changes. Preserve unrelated uncommitted work.
- Do not discard user changes. Do not modify `.env.local` secrets or commit them.
- Do not edit generated `.next` files.

## Final reporting

Every task must end with a concrete report containing:

1. What was inspected
2. What was implemented
3. Files changed
4. API/contract changes (and whether the backend changed too)
5. Tests executed and actual results
6. Build/lint results
7. Documentation updated
8. Known limitations
9. Remaining tasks
10. Whether anything was committed or pushed

Never report only "Done" or "Everything works".
