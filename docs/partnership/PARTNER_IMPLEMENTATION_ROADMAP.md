# SkillUp Partner Management System — Phased Implementation Roadmap

**Parent Specification:** [`../../PARTNERSHIP.md`](../../PARTNERSHIP.md)

> **Rule:** Keep documentation and implementation phases distinct. Phase numbers and names below match `PARTNERSHIP.md` §18 identically.

---

## Phase Summary

| Phase | Name | Dependencies | Primary Deliverable |
| :---: | :--- | :---: | :--- |
| **1** | Discovery and Business-Rule Sign-Off | — | Reconciled `PARTNERSHIP.md` + `docs/partnership/*` + Leadership sign-off on pending items |
| **2** | Database and Backend Foundation | Phase 1 | `db/schema/partner.ts`, migration `0008_*`, `partner` RBAC, audit logger |
| **3** | Partner Application and Approval | Phase 2 | `/partners`, `/partners/apply`, admin review/KYC queue, provisioning, Brevo templates |
| **4** | Referral Tracking and Attribution | Phase 2, 3 | `/api/referrals/resolve`, 60-day `skillup_ref` cookie, `/register` + `/verify-otp` binding |
| **5** | Commission Engine and Ledger | Phase 2, 4 | Deterministic kobo commission engine, instalments, 10%/12.5%/15% brackets, 10% venue share, reversals |
| **6** | Partner Dashboard | Phase 3, 4, 5 | `/partner` overview, links, students (instalment view), earnings, onboarding/KYC, resources |
| **7** | Monthly Bracket Reporting | Phase 5, 6 | `/partner/brackets` + venue share breakdown + monthly bracket reconciliation |
| **8** | Administrator and Finance Workflows | Phase 3, 5, 7 | `/admin/partners/*` suite, group quote approval, attribution overrides, Finance views, CSV exports |
| **9** | Payouts and Financial Reconciliation | Phase 5, 6, 8 | Encrypted payout accounts, ₦10,000+ withdrawal locking, monthly batching, bank settlement recording |
| **10** | QA, Security, and Production Readiness | All | Full E2E + concurrency + security tests, test-account cleanup verification, lint, typecheck, build |

---

## Phase-by-Phase Technical Specification

### Phase 1 — Discovery and Business-Rule Sign-Off *(Current Phase)*
- **Objective:** Align business, product, finance, and engineering around authoritative D1–D12 decisions and flag remaining `PENDING_ADMIN_APPROVAL` parameters.
- **Dependencies:** Source proposals, repository schema/codebase audit.
- **Files Affected:** `PARTNERSHIP.md`, `docs/partnership/*.md`.
- **Database Changes:** None.
- **Acceptance Criteria:** Zero conflicting tier/payout/gateway claims; complete Leadership Decision Register (`D1–D12`, `D7a`, `D8a–d`, `D10a`, `R1`, `C1`).
- **Tests / Verification:** Repo-wide terminology grep & markdown link verification.
- **Rollback:** Pure documentation changes; revert commit if needed.

### Phase 2 — Database and Backend Foundation *(Implemented & Verified)*
- **Objective:** Provision partner tables, `partner` role RBAC, and audit logging without breaking existing LMS users/roles.
- **Dependencies:** Phase 1 sign-off (and **R1** decision if Finance RBAC changes).
- **Files Affected:** `db/schema/core.ts`, `db/schema/academy-v2.ts`, `db/schema/partner.ts`, `db/schema/index.ts`, `db/migrations/0008_round_daredevil.sql`, `lib/authorization.ts`, `lib/auth/permissions.ts`, `lib/auth/session.ts`, `lib/role-routing.ts`, `lib/types.ts`, `lib/auth.ts`, `lib/email/types.ts`, `lib/email/templates/welcome.ts`, `app/admin/users/page.tsx`, `proxy.ts`, `lib/partner/{constants,settings,audit,money,seed}.ts`, `tests/partner/phase2-foundation.test.ts`.
- **Database Changes:** Migration `0008_round_daredevil.sql` adding `'partner'` to `user_role`, nullable `campuses.venue_partner_id`, and 18 `partner_*` tables (`NUMERIC(14, 2)` financial precision, idempotent partial unique ledger constraints).
- **Acceptance Criteria:** Migration is idempotent; `admin`, `finance`, `instructor`, and `student` permissions remain intact (`finance` strictly unchanged per **R1**); `partner` routes protected by `proxy.ts`.
- **Tests:** `npx tsc --noEmit`, `npx tsx --test tests/partner/phase2-foundation.test.ts`, `npm run db:migrate`, `npm run test:security`, `npm run test:payments`, `npm run test:isolation`.
- **Rollback:** Additive tables only; reverse migration drops new tables/column without touching existing LMS data (PostgreSQL enum value retained safely or rolled back on staging branch).

### Phase 3 — Partner Application and Approval *(Implemented & Verified)*
- **Objective:** Launch public Partner With Us portal, application intake, admin review, KYC intake, and Brevo approval provisioning.
- **Dependencies:** Phase 2 (and **D10a** KYC rules).
- **Files Affected:** `app/(public)/partners/page.tsx`, `app/(public)/partners/apply/page.tsx`, `components/layout/public-{header,footer}.tsx`, `app/api/partners/apply/route.ts`, `app/api/admin/partners/applications/route.ts`, `app/api/admin/partners/applications/[id]/review/route.ts`, `app/admin/partners/applications/page.tsx`, `app/admin/layout.tsx`, `lib/partner/{validation,provisioning}.ts`, `lib/email/templates/partner.ts`, `lib/email/partner-notifications.ts`, `tests/partner/phase3-onboarding.test.ts`.
- **Database Changes:** Transactional onboarding step seeding upon partner provisioning (no new schema migration required).
- **Acceptance Criteria:** Applications never auto-approve; approval creates/assigns `users` (`role='partner'`), `partner_profiles`, default referral link, and dispatches Brevo email with `/reset-password` link (no plaintext password).
- **Tests:** `npx tsc --noEmit`, `npx tsx --test tests/partner/*.test.ts`, `npm run test:email`, `npm run test:security`.
- **Rollback:** Disable public `/partners/apply` feature flag / route without affecting existing user flows.

### Phase 4 — Referral Tracking and Attribution *(Implemented & Verified)*
- **Objective:** Implement 60-day signed `skillup_ref` cookie tracking, `/register` + `/verify-otp` lifetime first-touch attribution, and campaign links.
- **Dependencies:** Phase 2, Phase 3.
- **Files Affected:** `lib/partner/attribution-cookie.ts`, `lib/partner/attribution.ts`, `app/api/referrals/resolve/route.ts`, `lib/validation.ts`, `app/api/auth/register/route.ts`, `lib/auth.ts`, `components/auth/student-signup-form.tsx`, `app/api/partner/links/route.ts`, `app/api/partner/links/[id]/route.ts`, `app/api/admin/partners/attributions/[id]/override/route.ts`, `tests/partner/phase4-attribution.test.ts`.
- **Database Changes:** None beyond Phase 2 (`partner_referral_links`, `partner_referral_clicks`, `partner_attributions`, `partner_attribution_history`).
- **Acceptance Criteria:** 60-day TTL enforced; first valid click locks pre-signup cookie; post-registration attribution immutable; self-referrals blocked; invalid/suspended codes fail gracefully.
- **Tests:** `npx tsc --noEmit`, `npx tsx --test tests/partner/*.test.ts` (signed cookie tamper/expiry, self-referral detection, telemetry hashing, override RBAC, registration schema).
- **Rollback:** Feature-flag attribution binding inside `register`/`verify-otp`; organic student signup remains 100% functional.

### Phase 5 — Commission Engine and Ledger *(Implemented & Verified)*
- **Objective:** Build deterministic kobo-precision commission engine handling `D1` pricing, `D2` gross cleared tuition, `D3` marginal brackets + qualifying volume rule, `D4` proportional instalments, `D6` Career Readiness venue share, and `D9` reversals.
- **Dependencies:** Phase 2, Phase 4, and **C1** catalog fee alignment + **D8b** cooling-off hold decision.
- **Files Affected:** `lib/partner/commission-engine.ts`, `lib/payments/commission-hook.ts`, `app/api/payments/webhook/route.ts`, `app/api/payments/verify/route.ts`, `app/api/admin/payments/verify/route.ts`, `app/api/payments/reconcile/route.ts`, `app/api/payments/[id]/route.ts` *(hardened `GET`/`PATCH` auth + refund reversal hook)*, `tests/partner/phase5-commission-engine.test.ts`.
- **Database Changes:** Idempotent seed of default `partner_commission_rules` (`1–10: 10%`, `11–30: 12.5%`, `31+: 15%`, `venue_share: 10%`) via `ensurePartnerFoundationSeeded()`.
- **Acceptance Criteria:** Worked example (25 fully paid @ ₦50,000 = ₦143,750) passes exact kobo match; 50% deposit accrues proportional commission without advancing monthly count; 100% completion advances count in final-payment month; duplicate webhook/verify retries create zero duplicate rows; refunds append negative reversals.
- **Tests:** `npx tsc --noEmit`, `npx tsx --test tests/partner/*.test.ts`, `npm run test:payments`.
- **Rollback:** Disable `commission-hook` invocation; Paystack verification and student enrolments continue uninterrupted.

### Phase 6 — Partner Dashboard *(Implemented & Verified)*
- **Objective:** Deliver the full Rebrand V2 Partner Portal (`/partner/*`).
- **Dependencies:** Phase 3, 4, 5.
- **Files Affected:** `lib/partner/dashboard.ts`, `app/partner/layout.tsx`, `app/partner/page.tsx`, `app/partner/onboarding/page.tsx`, `app/partner/links/page.tsx`, `app/partner/students/page.tsx`, `app/partner/earnings/page.tsx`, `app/partner/resources/page.tsx`, `app/api/partner/{overview,onboarding,kyc,students,earnings,earnings/[ledgerId]/dispute,resources}/route.ts`, `tests/partner/phase6-dashboard.test.ts`.
- **Database Changes:** None.
- **Acceptance Criteria:** Answers all partner KPIs including instalment progress (`Unpaid`/`Partially Paid`/`Paid`, `% paid`, `commission accrued/pending/available/reversed`); zero PII leakage; cross-partner IDOR and non-partner roles return `403`.
- **Tests:** `tests/partner/phase6-dashboard.test.ts` covering privacy-safe student DTO helpers, date windows, ledger wallet aggregation (pending/available/withdrawal requested/paid/post-payout reversals/venue share), and RBAC/zero-PII checks.
- **Rollback:** Hide `/partner` navigation link or restrict route via `proxy.ts`.

### Phase 7 — Monthly Bracket Reporting *(Implemented & Verified)*
- **Objective:** Deliver `/partner/brackets` and venue-share reporting aligned strictly with the three marginal brackets (`10%`, `12.5%`, `15%`).
- **Dependencies:** Phase 5, Phase 6.
- **Files Affected:** `lib/partner/brackets.ts`, `app/partner/brackets/page.tsx`, `app/api/partner/brackets/route.ts`, `tests/partner/phase7-brackets.test.ts`.
- **Database Changes:** None.
- **Acceptance Criteria:** Accurately displays active monthly bracket, qualifying fully-paid count vs. partially-paid pending completions, per-bracket student counts & commissions, venue-share earnings & linked campuses, and historical monthly totals.
- **Tests:** `tests/partner/phase7-brackets.test.ts` covering the 25-student worked example, monthly calendar rollover reset, cross-month 50%+50% final-instalment qualification, venue-share & reversal aggregation, and RBAC enforcement.
- **Rollback:** Route-level revert only.

### Phase 8 — Administrator and Finance Workflows *(Implemented & Verified)*
- **Objective:** Deliver `/admin/partners/*` management tools and Finance read/reconciliation views respecting RBAC separation (**R1**).
- **Dependencies:** Phase 3, 5, 7.
- **Files Affected:** `lib/partner/admin.ts`, `app/admin/layout.tsx`, `app/admin/partners/page.tsx`, `app/admin/partners/applications/page.tsx`, `app/api/admin/partners/{route,kyc/[id]/review/route,venues/route,quotes/route,rules/route,disputes/[ledgerId]/resolve/route,resources/route,export/route}.ts`, `app/finance/layout.tsx`, `app/finance/partners/page.tsx`, `app/api/finance/partners/route.ts`, `tests/partner/phase8-admin-finance.test.ts`.
- **Database Changes:** None.
- **Acceptance Criteria:** Admin can review applications/KYC, link campuses to Venue Partners, approve 20+ group quotes, configure rules without altering history, override attributions with audit log, resolve 14-day disputes, and export sanitized CSVs.
- **Tests:** `tests/partner/phase8-admin-finance.test.ts` verifying **R1** `admin` vs `finance` separation, CSV formula-injection neutralization & PII omission, monthly/partner liability reconciliation, and **D11** settings invariant.
- **Rollback:** Remove admin/finance partner nav entries without affecting core `/admin` or `/finance` routes.

### Phase 9 — Payouts and Financial Reconciliation *(Implemented & Verified)*
- **Objective:** Enable ₦10,000+ withdrawal requests, encrypted bank account management, scheduled monthly batch preparation (**D8a**), and manual bank settlement recording.
- **Dependencies:** Phase 5, 6, 8, and sign-off on **D8a–d**, **D10a**, **R1**.
- **Files Affected:** `lib/partner/crypto.ts`, `lib/partner/payouts.ts`, `lib/partner/dashboard.ts`, `app/partner/payouts/page.tsx`, `app/api/partner/payouts/route.ts`, `app/api/partner/payout-account/route.ts`, `app/admin/partners/payouts/page.tsx`, `app/admin/layout.tsx`, `app/admin/partners/page.tsx`, `app/api/admin/partners/payouts/{route,[id]/decision/route}.ts`, `tests/partner/phase9-payouts.test.ts`.
- **Database Changes:** None beyond Phase 2.
- **Acceptance Criteria:** Enforces ₦10,000 minimum; concurrent withdrawal requests serialize via `SELECT ... FOR UPDATE`; bank account numbers encrypted at rest (`AES-256-GCM`); rejected/failed payouts restore available balance; ledger totals reconcile 100%.
- **Tests:** `tests/partner/phase9-payouts.test.ts` covering AES-256-GCM encryption/tamper checks, serialized `FOR UPDATE` double-spend protection & ₦10,000 minimum, negative-balance post-payout refund carry-forward offset, partial/rejected restoration, and reconciliation invariant checks.
- **Rollback:** Pause withdrawal submission endpoint while preserving ledger integrity.

### Phase 10 — QA, Security, and Production Readiness *(Implemented & Verified)*
- **Objective:** Execute full end-to-end verification, controlled pre-launch test-account cleanup (`D7`), security regression, and production build.
- **Dependencies:** Phases 1–9.
- **Files Affected:** `tests/partner/phase10-e2e-security.test.ts`, `scripts/cleanup-test-students.ts` (dry-run-first, non-automatic).
- **Database Changes:** Pre-launch test-account cleanup (`--dry-run` verified against Neon; `--execute` requires `--confirm-cleanup=YES --backup-snapshot-confirmed=YES`).
- **Acceptance Criteria:** End-to-end partner journey, negative/security scenarios, `npm run lint`, `npx tsc --noEmit`, `npm run test:*`, and `npm run build` succeed with zero errors.
- **Tests:** `tests/partner/*.test.ts` (`42/42` pass), `npm run test:payments` (`6/6`), `npm run test:email` (`45/45`), `npm run test:isolation` (`16/16`), `npm run test:security` (`19/19`, 1 `TEST_POSTGRES_URL` integration suite skipped), `npm run test:academic` (`22/22`, 2 `TEST_POSTGRES_URL` integration suites skipped), `npm run lint`, `npx tsc --noEmit`, and `npm run build`.
- **Rollback:** Neon DB branch snapshot created prior to test-account cleanup and migration deployment.
