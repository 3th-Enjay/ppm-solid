# SKILLUP DIGITECH ACADEMY — PARTNER MANAGEMENT, REFERRAL & COMMISSION SYSTEM

**Master Product, Business Rules, Technical Architecture & Implementation Specification (Reconciled)**

| Document Metadata | Details |
| :--- | :--- |
| **Organisation** | SkillUp Digitech Academy *(Training Arm of Penthauze Media & Marketing — PMM)* |
| **Primary Domain** | `https://skillup-digitech.com.ng` |
| **Leadership** | Gideon Okeke (CEO, PMM) · Nelson Nwatu (Co-founder, SkillUp Digitech Academy) |
| **Specification Status** | Reconciled with Authoritative Leadership Decisions (`D1–D12`); Remaining Operational Parameters Marked `PENDING_ADMIN_APPROVAL` |
| **Supporting Specs** | [Business Rules](docs/partnership/PARTNER_BUSINESS_RULES.md) · [Commission Policy](docs/partnership/PARTNER_COMMISSION_POLICY.md) · [Monthly Commission Brackets](docs/partnership/PARTNER_COMMISSION_BRACKETS.md) · [Onboarding Flow](docs/partnership/PARTNER_ONBOARDING_FLOW.md) · [Technical Architecture](docs/partnership/PARTNER_TECHNICAL_ARCHITECTURE.md) · [Implementation Roadmap](docs/partnership/PARTNER_IMPLEMENTATION_ROADMAP.md) |
| **Source Proposals** | [`Skillup_Business_Proposal.docx`](Skillup_Business_Proposal.docx) · [`Skillup_Partnership_Proposal.docx`](Skillup_Partnership_Proposal.docx) · [`BUSINESS_PROPOSAL_SOURCE_RECONCILIATION.md`](docs/business-development/BUSINESS_PROPOSAL_SOURCE_RECONCILIATION.md) |

---

## 1. Executive Summary

SkillUp Digitech Academy is building a **Partner Management, Referral & Commission System** inside the existing Next.js App Router, TypeScript, Neon PostgreSQL, Drizzle ORM, Paystack, and Brevo learning management platform. The system enables SkillUp to recruit, verify, onboard, track, reward, and retain external partners—including individuals, influencers/creators, schools, churches/religious communities, NGOs, corporate HR teams, training venues/community hubs, and education consultants—who refer learners or host eligible physical/hybrid Career Readiness cohorts.

### Non-Negotiable Architecture & Governance Principles

1. **Authoritative Commercial Rules:** All programme pricing (`D1`), gross cleared commission basis (`D2`), three monthly marginal commission brackets (`D3` + qualifying fully-paid volume rule), proportional instalment commissions (`D4`), individually negotiated 20+ group discounts (`D5`), 10% Career Readiness venue share (`D6`), 60-day first-touch lifetime attribution (`D7`), ₦10,000 minimum payout (`D8`), append-only refund reversals (`D9`), KYC/onboarding gates (`D10`), disabled sub-affiliates (`D11`), and Paystack + verified bank transfer gateways (`D12`) supersede conflicting legacy drafts or proposal assumptions.
2. **Zero Redundant Infrastructure:** Referred students use the existing `/register` (`POST /api/auth/register`), Brevo OTP (`POST /api/auth/verify-otp`), `programme_enrolments`, `enrollments`, Paystack checkout (`/api/payments/*`), and `/dashboard` workflows. Partner authentication reuses the existing `users` table, JWT + HttpOnly `token` cookie (`lib/auth.ts`, `lib/jwt.ts`), and RBAC guards (`lib/authorization.ts`, `proxy.ts`). Brevo (`@getbrevo/brevo` + `notification_dispatches`) remains the sole email provider.
3. **Deterministic, Immutable Financial Ledger:** Commissions are computed exclusively server-side from verified, completed `payments` records using integer minor-unit (`kobo`) intermediate arithmetic and stored in PostgreSQL `NUMERIC(14, 2)`. Historical ledger entries are append-only and never recalculated retroactively.
4. **No Fabricated Pending Terms:** Unresolved operational parameters (commission cooling-off hold period, exact monthly batch date between the 28th or final day of the month, Skill-Acquisition-to-Career-Readiness category-switching policy, exact KYC/bank-verification/WHT/transfer-fee/payout-failure rules, and Finance RBAC payout-execution scope) are explicitly marked `PENDING_ADMIN_APPROVAL` in **Section 20**.

---

## 2. Business Model Extracted from Source Proposals & Reconciled with Leadership Decisions

### 2.1 Corporate Identity & Pedagogy (Preserved from Proposals)

- **Corporate Structure:** SkillUp Digitech Academy serves as the EdTech and practical technology training arm of **Penthauze Media & Marketing (PMM)**, a digital marketing and technology agency delivering consulting, education, and implementation.
- **Pedagogy:** Practitioner-led instruction, 12-week weekend/hybrid cohort delivery, weekly practical deliverables, public portfolio publishing on LinkedIn and YouTube, final capstone evaluation, and mandatory personal laptop (BYOL) + YouTube/LinkedIn account readiness.
- **Certification Authority:** SkillUp Digitech Academy is the sole authorised issuer of official Certificates of Proficiency and Completion (`/verify/[code]`).

### 2.2 Reconciled Programme Catalogue & Tuition Structure (`D1`)

Leadership Decision **D1** establishes two strictly distinct programme categories, preserving the repository's separation between Academic Programme Category (`academic_programmes`), Career Pathway (`programme_pathways`), Individual Master Course (`courses`), Enrolment (`programme_enrolments` / `enrollments`), and Payment (`payments`):

| Category | Code | Fee Model | Structure & Rules |
| :--- | :--- | :--- | :--- |
| **Skill Acquisition** | `SKILL_ACQUISITION` | **₦50,000 per individual course** | Learner initially purchases **one** individual course (`Frontend Development`, `Backend Development`, `Digital Marketing`, `Graphic Design`, `Video Editing`, `Social Media Management`, `AI Automation`, and other approved individual courses) and may subsequently purchase additional individual Skill Acquisition courses from `/dashboard`. |
| **Career Readiness** | `CAREER_READINESS` | **₦150,000 fixed programme fee** | Packaged career pathways (`Software Development` / `SOFTWARE_ENGINEER`, `Social Media Management` / `SOCIAL_MEDIA_MANAGEMENT`, `AI Engineering` / `AI_ENGINEER`). Pathways must **not** appear as individual Skill Acquisition purchases, and Skill Acquisition learners must **not** automatically receive Career Readiness access. |

> **Reconciliation vs. Source Proposals & Existing Seeder:**
> - Source proposals ([`Skillup_Business_Proposal.docx`](Skillup_Business_Proposal.docx), [`Skillup_Partnership_Proposal.docx`](Skillup_Partnership_Proposal.docx)) quoted a flat ₦50,000 across 8 listed programmes (including LinkedIn Optimisation and YouTube Automation).
> - Existing repository seeder ([`scripts/seed-technology-catalog.ts`](scripts/seed-technology-catalog.ts)) currently seeds `BDL-101` & `AI-101` at `₦0` (foundation) and specialist courses at `₦90,000–₦150,000`, while [`lib/onsite-training-shared.ts`](lib/onsite-training-shared.ts) defaults to `₦120,000`.
> - **Resolution (`D1`):** Commissionable tuition uses configurable course/programme fee mappings implementing `₦50,000`/course for Skill Acquisition and `₦150,000` fixed fee for Career Readiness (seeder/catalog alignment to be executed separately with catalog governance; commission logic never hardcodes prices).

### 2.3 Target Markets & Student Categories

- **Adult Learners (18+)** and **Teenagers / Minors (13–18)** (`users.studentCategory: "adult" | "minor"`), with mandatory parent/guardian consent verification (`guardian_consent` Brevo token) and BYOL policy acknowledgement (`policy_acknowledgements`).
- **Institutional / Group Cohorts:** Schools, churches, NGOs, corporates, and community organisations enrolling 20+ learners under individually negotiated, admin-approved pricing (`D5`).

### 2.4 Existing Enrolment & Payment Infrastructure Audited in Repository

- **Registration & OTP:** `app/(auth)/register/page.tsx` → `POST /api/auth/register` validates via `studentRegisterSchema` ([`lib/validation.ts`](lib/validation.ts)), stores a row in `pending_registrations`, and sends a 10-minute bcrypt-hashed OTP via Brevo. `POST /api/auth/verify-otp` promotes the user to `users`, provisions `programme_enrolments` (`status: "pending_payment"`), and triggers Brevo welcome email.
- **Payment Collection (`D12`):** Paystack (`lib/paystack.ts`, `POST /api/payments/initialize`, `POST /api/payments/initialize-onsite`, `POST /api/payments/webhook`, `GET /api/payments/verify`, `GET|POST /api/payments/reconcile`) plus Admin/Finance payment verification (`POST /api/admin/payments/verify`). **Flutterwave is not integrated** and is excluded from the system and partner marketing claims.
- **Instalments (`D4`):** Existing [`app/api/admin/installments/route.ts`](app/api/admin/installments/route.ts) tracks `payments` against `programmeEnrolments` (`tuitionFeeNgn`, 50% deposit + remaining 50% balance due within 30 days).
- **Cash Prohibition:** Partners **never** collect cash on SkillUp's behalf.

---

## 3. Partnership Programme Overview & Role Model

### 3.1 Business Objective

Provide an auditable B2B2C acquisition and venue-hosting channel where approved SkillUp partners refer students through server-validated links, monitor registration/instalment/payment progress, earn proportional commissions across three monthly marginal brackets (and 10% venue share where eligible), and withdraw cleared earnings above ₦10,000—while Administrators and Finance retain full oversight.

### 3.2 System Participants & RBAC Alignment

| Role (`users.role`) | Existing Permissions (`lib/auth/permissions.ts`) | Partner System Scope |
| :--- | :--- | :--- |
| **`admin`** | Full platform permissions (`admin:read`, `admin:manage`, `payment:read`, `payment:verify`, etc.) | Reviews/approves/rejects/suspends partners; reviews KYC; configures commission rules, group discounts, and onboarding gates; links campuses to Venue Partners; investigates attributions & disputes; approves/rejects/reverses commissions; approves payouts and records settlements; uploads marketing assets; exports reports. |
| **`finance`** | `payment:read`, `payment:verify`, `admin:read` *(strictly preserved)* | Verifies manual bank transfers and Paystack reconciliations; views partner commission/venue-share reports and payout queues. **Note:** Executing payout batch approvals or recording bank settlements requires an explicit approved RBAC extension (see Decision Register **R1** in Section 20). |
| **`partner`** *(new role)* | Scoped `partner:read`, `partner:update` | Completes KYC & onboarding checklist; manages referral/campaign links; views privacy-safe referred student funnel & instalment status; views commission wallet, monthly marginal bracket progress, and venue earnings; submits payout bank details and withdrawal requests (≥ ₦10,000); raises ledger disputes within 14 days; downloads marketing kit. |
| **`student`** | `student:read`, `student:update`, `certificate:create` | Registers via `/register` (including via partner referral link), verifies OTP, enrols, pays via Paystack or verified bank transfer, and learns in `/dashboard`. |

> **Authentication Invariant:** Partners log in through `/login` using the existing `users` table, JWT + HttpOnly `token` cookie (`lib/auth.ts`, `lib/jwt.ts`), and route to `/partner` via `getRoleHomePath("partner")` (`lib/role-routing.ts`) guarded by `proxy.ts`.

---

## 4. Partner Types and Eligibility

Both **Individual** and **Organisational** entities are supported across three combinable partnership models:

| Dimension | Supported Values | Notes |
| :--- | :--- | :--- |
| **Entity Type** | `individual`, `organisation` | Individual creators/consultants vs. registered schools, churches, NGOs, corporates, venues. |
| **Supported Categories (`D10`)** | `individual`, `influencer_creator`, `school`, `church_religious`, `ngo`, `corporate_hr`, `venue_community_hub`, `education_consultant`, `other_organisation` | Aligns with D10 approved partner categories. |
| **Partnership Models** | `referral`, `venue`, `institutional` *(combinable)* | **Referral:** promotes SkillUp and earns 10%/12.5%/15% marginal brackets. **Venue:** hosts physical/hybrid **Career Readiness** cohorts at a verified campus and earns 10% facility share (plus referral commission if also referrer). **Institutional:** runs 20+ learner cohorts with individually approved group pricing. |
| **Terms & Conduct** | 1-year renewable term; 30-day termination notice; no cash collection; no unauthorised discounts; IP & brand protection | Breach causes immediate suspension and forfeiture of unpaid commissions on affected learners. |

---

## 5. Partner Onboarding Lifecycle

Prospective partners never self-activate. Onboarding follows six gated stages ([`PARTNER_ONBOARDING_FLOW.md`](docs/partnership/PARTNER_ONBOARDING_FLOW.md)):

1. **Stage 1 — Discovery (`/partners`):** Public "Partner With Us" page detailing models, Skill Acquisition (₦50,000) & Career Readiness (₦150,000) programmes, marginal brackets, governance rules, and Apply CTA.
2. **Stage 2 — Application (`/partners/apply`):** Captures full name, email, phone, entity type, organisation name (if applicable), category, requested model(s), city/state, audience reach, marketing channels, motivation, experience, venue details (if venue), and terms acceptance.
3. **Stage 3 — Application Review (`/admin/partners/applications`):** Statuses `draft`, `submitted`, `under_review`, `additional_info_required`, `approved`, `rejected`, `suspended`. Admins record internal notes and request clarifications via Brevo.
4. **Stage 4 — Approval & Account Provisioning:** Inside a DB transaction: creates/assigns `users` (`role = 'partner'`), creates `partner_profiles` (`partner_code`, `status = 'onboarding'`), generates default referral link, initializes KYC & onboarding checklist, and sends Brevo approval + secure password-setup link.
5. **Stage 5 — KYC, Bank Details, Orientation & Verification (`/partner/onboarding`):** Partner accepts partnership terms, submits required KYC documents, completes orientation steps, and submits bank/payout details. Mandatory gates for **referral-link activation** vs. **payout eligibility** are enforced server-side.
6. **Stage 6 — Active Partner (`/partner`):** Once mandatory activation gates pass and admin verification (where required) completes, `partner_profiles.status = 'active'` and referral links begin tracking eligible attributions.

---

## 6. Referral Link and Attribution Rules (`D7`)

Full rules in [`PARTNER_BUSINESS_RULES.md`](docs/partnership/PARTNER_BUSINESS_RULES.md).

### 6.1 Referral & Campaign Links

- **Default Referral Link:** `https://skillup-digitech.com.ng/register?ref=<PARTNER_CODE>` (compatible with existing `app/(auth)/register/page.tsx` and `/register-online`, `/register-onsite` redirects).
- **Campaign & Assisted Links:** Partners can generate campaign-tagged links targeting specific Skill Acquisition courses or Career Readiness programmes (e.g. `/register?ref=SKP-ABC123&programme=career-readiness&utm_campaign=q1-enugu`), or share secure invitation/referral links that land on `/register` to assist learners without creating a separate registration flow (`D10`).
- **Active Gate Check:** Only `active` partners who satisfied mandatory link-activation gates generate valid attributions. Inactive/suspended/invalid codes fail silently for student UX while logging click telemetry.

### 6.2 Server-Validated Attribution & Cookie Rules (`D7`)

1. **Click Capture (`GET /api/referrals/resolve`):** Validates `ref`, records hashed click telemetry in `partner_referral_clicks` (salted SHA-256 IP/UA hashes, rate-limited), and sets a **server-signed HttpOnly first-party cookie** (`skillup_ref`, HMAC-SHA256) with a **60-day TTL (`D7`)**.
2. **Pre-Registration First-Touch Lock:** If a prospective student already holds a valid, unexpired `skillup_ref` cookie from Partner A, subsequent clicks on Partner B's link within the 60-day window do **not** overwrite Partner A's cookie.
3. **Registration Binding (`POST /api/auth/register` → `POST /api/auth/verify-otp`):** `register` snapshots verified `skillup_ref` metadata into `pending_registrations.registration_draft`. Upon OTP verification (`verify-otp`), the server validates anti-self-referral rules and inserts a **permanent, lifetime** record into `partner_attributions` (`UNIQUE(student_user_id)`).
4. **Post-Registration Immutability:** Once attributed, subsequent clicks on any other partner's link never overwrite `partner_attributions`.
5. **Subsequent Purchases & Category Separation (`D7`):** Lifetime attribution applies to subsequent eligible Skill Acquisition course purchases by that attributed student from `/dashboard`. Skill Acquisition learners are never auto-converted into Career Readiness learners; cross-category switching policy is marked `PENDING_ADMIN_APPROVAL`.
6. **Existing Test-Account Cleanup (`D7`):** Existing student accounts in the pre-launch database are test accounts to be removed before production launch using a documented, reviewed, non-automatic cleanup runbook (`docs/partnership/PARTNER_BUSINESS_RULES.md` §5). No legacy existing-student referral programme will be built.
7. **Admin Manual Overrides:** Only `admin` may override or void an attribution with a mandatory reason, logged immutably in `partner_attribution_history` and `partner_audit_logs`.

---

## 7. Student Referral Lifecycle

Derived strictly from `users`, `programme_enrolments`, `enrollments`, `payments`, and `partner_commission_ledger`:

| Status | Meaning & Source of Truth |
| :--- | :--- |
| `clicked` | Valid click recorded in `partner_referral_clicks` (pre-signup) |
| `registered` | Student completed OTP verification (`users.email_verified = true` + `partner_attributions` bound) |
| `enrolled` | Student has `programme_enrolments` or `enrollments` record |
| `payment_pending` | Enrolment exists; verified paid amount = ₦0 (pending/processing/manual_review payment) |
| `partially_paid` | Cleared 50% deposit (or `0 < clearedPaid < totalTuition`) (`D4`) |
| `paid` | `clearedPaid >= totalTuition` (100% applicable tuition cleared) |
| `commission_pending` | Ledger entry exists in `pending` state (e.g., awaiting cooling-off hold period) |
| `commission_earned` | Ledger entry in `approved` / `available` / `paid` state |
| `refunded` | `payments.status = 'refunded'` + negative reversal entry in ledger |
| `cancelled` | Enrolment `withdrawn` / `suspended` prior to clearance |
| `ineligible` | Self-referral, duplicate/fraud block, or breach forfeiture |

Partners view **unpaid, partially paid, and fully paid** counts, **total tuition, amount received, outstanding balance, percentage paid**, and **commission accrued, pending, available, and reversed** (`D4`), without ever exposing student passwords, OTPs, tokens, DOBs, guardian contacts, or coursework.

---

## 8. Commission Calculation Rules (`D2`, `D3`, `D4`, `D5`, `D6`, `D9`)

Full specification and worked examples in [`PARTNER_COMMISSION_POLICY.md`](docs/partnership/PARTNER_COMMISSION_POLICY.md) and [`PARTNER_COMMISSION_BRACKETS.md`](docs/partnership/PARTNER_COMMISSION_BRACKETS.md).

### 8.1 Calculation Basis (`D2`)

```
Commission Basis = Gross Cleared Tuition Actually Received (after approved discounts, before Paystack fees)
Commission Amount (kobo) = ROUND_HALF_UP(Commission Basis (kobo) × Applied Rate (bps) / 10000)
```

- Verified Paystack payments (`completed`) and Admin/Finance-verified manual bank transfers only.
- Failed, pending, expired, `manual_review`, or initiated payments earn **₦0**.

### 8.2 Three Monthly Marginal Commission Brackets (`D3` + Qualifying Count Rule)

| Monthly Qualifying Fully-Paid Student Bracket *(Calendar Month)* | Commission Rate | Per ₦50,000 Skill Acquisition Course | Per ₦150,000 Career Readiness Fee |
| :--- | :---: | :---: | :---: |
| **First 1 – 10 qualifying students** | **10.0%** | ₦5,000.00 | ₦15,000.00 |
| **Next 11 – 30 qualifying students** | **12.5%** | ₦6,250.00 | ₦18,750.00 |
| **Students 31 onward** | **15.0%** | ₦7,500.00 | ₦22,500.00 |

- **Qualifying Student Volume Rule (Authoritative):** A referred learner counts toward a partner's monthly qualifying student count **only when 100% of their applicable tuition fee has cleared**.
  - A cleared **50% deposit** earns proportional commission immediately at the partner's active bracket rate at the time of deposit clearance, **without** advancing the monthly qualifying student count.
  - When the final instalment clears (reaching 100% of applicable tuition), the learner increments the partner's qualifying student count by 1 **in the calendar month the final instalment clears**, and the final instalment earns commission under the approved marginal bracket rules with its applied rate locked in the ledger.
  - Historical ledger rows are **never** recalculated retroactively when a partner moves into a higher bracket later in the month or when rules change.

### 8.3 Group Discounts (`D5`) & Venue Partner Share (`D6`)

- **Group Pricing (`D5`):** 20+ learner cohorts use individually negotiated, Admin-approved quotes (`partner_group_quotes`). Commission is calculated on gross cleared tuition actually paid after the approved discount.
- **Venue Share (`D6`):** Verified Venue Partners earn an additional **10.0%** facility share on gross cleared tuition for **physical or hybrid Career Readiness** learners assigned to the partner's linked `campuses` record. Skill Acquisition individual-course learners are excluded. Stored as a separate ledger row (`entry_category = 'venue_share'`).

### 8.4 Refunds & Reversals (`D9`)

- When a payment is refunded (Paystack `refund.processed` webhook or admin refund), the engine inserts immutable negative reversal rows (`entry_type = 'reversal'`) referencing `parent_ledger_id` for both `referral_commission` and `venue_share` (if applicable).
- Deductions apply to `pending` commission first, then `available` commission. If already paid out, the resulting negative wallet balance carries forward and offsets future earnings (unless leadership approves an alternative recovery method).

---

## 9. Monthly Marginal Commission Brackets (Replacing Five Named Tiers)

> **Change Notice:** The previously proposed five named tiers (*Starter, Bronze, Silver, Gold, Platinum*) and all tier-based financial bonuses/demotions have been **removed** per Leadership Decision **D3**.

All partners operate uniformly under the **three calendar-month marginal commission brackets** (`1–10: 10%`, `11–30: 12.5%`, `31+: 15%`) documented in [`PARTNER_COMMISSION_BRACKETS.md`](docs/partnership/PARTNER_COMMISSION_BRACKETS.md). The Partner Dashboard replaces tier-badge views with a dedicated **Monthly Commission Brackets** view showing current bracket, qualifying fully-paid student count for the current month, students in each bracket (`1–10`, `11–30`, `31+`), progress bar to next bracket, commission earned per bracket, and monthly/historical totals.

---

## 10. Partner Dashboard Requirements (`/partner/*`)

Built using Rebrand V2 tokens and existing dashboard patterns (`RoleDashboardShell`, `RoleAnalyticsCard`, Recharts, `MotifLoadingState`):

- **Overview (`/partner`):** Onboarding/KYC status gate banner; KPI cards (Total Attributed, Registered, Enrolled, Unpaid / Partially Paid / Fully Paid counts, Total Tuition & Amount Received, Outstanding Balance, Commission Accrued / Pending / Available / Reversed, Paid Out, Current Monthly Bracket); time-series funnel chart (`Today`, `7d`, `30d`, `This month`, `Last month`, `Custom`).
- **Referral Links (`/partner/links`):** Default `/register?ref=...` copy/share/QR tools + campaign link builder + per-link click/registration/paid conversion stats.
- **Referred Students (`/partner/students`):** Privacy-safe table with filters across referral & instalment statuses, showing total tuition, amount received, outstanding balance, percentage paid, and commission breakdown (`accrued`, `pending`, `available`, `reversed`).
- **Earnings & Ledger (`/partner/earnings`):** Immutable transaction ledger showing `referral_commission`, `venue_share`, and `reversal` entries, rule/rate snapshot, and 14-day dispute flag.
- **Monthly Commission Brackets (`/partner/brackets`):** Live calendar-month marginal bracket breakdown (`1–10`, `11–30`, `31+`), qualifying fully-paid student progress, and historical monthly statements. *(Venue Partners also see a dedicated Venue Earnings breakdown tab/section.)*
- **Payouts (`/partner/payouts`):** Available balance, withdrawal request form (enforced minimum **₦10,000**), bank account management, statuses (`requested`, `under_review`, `approved`, `processing`, `paid`, `rejected`, `failed`), and settlement references.
- **Marketing Resources (`/partner/resources`):** Read/download official Rebrand V2 flyers, brochures, WhatsApp copy, and FAQs (Paystack / bank transfer accurate—no Flutterwave claims).
- **Onboarding & KYC (`/partner/onboarding`):** Guided onboarding, terms acceptance, KYC submission, orientation checklist, and payout bank setup.

---

## 11. Administrator & Finance Dashboard Requirements (`/admin/partners/*`, `/finance/*`)

- **Admin Partner Suite (`/admin/partners/*` — protected by `admin`):**
  - Overview & programme liability metrics.
  - Application & KYC review queue (`submitted`, `under_review`, `additional_info_required`, `approved`, `rejected`, `suspended`).
  - Partner profiles, campus linkage for Venue Partners, group discount quote approvals (`20+` learners), suspension/reactivation.
  - Referral attribution investigation & audited manual overrides.
  - Configurable commission rules & bracket settings (historical snapshot preservation).
  - Monthly marginal bracket & venue-share reconciliation reports.
  - Refund/reversal & 14-day dispute investigation.
  - Payout request approvals, monthly payout batch preparation, and bank settlement reference recording.
  - Marketing kit management & sanitized CSV exports.
- **Finance Role Oversight (`/finance/*` — preserving existing `payment:read`, `payment:verify`, `admin:read`):**
  - Verifies manual bank transfers and Paystack reconciliations (which trigger commission accrual).
  - Read access to partner commission liabilities, venue-share reconciliation, and payout batch schedules.
  - Any grant of payout-batch execution or settlement-marking rights to `finance` requires explicit approval of **R1** in Section 20.

---

## 12. Payout and Financial Policies (`D8`, `D9`)

- **Minimum Withdrawal:** **₦10,000.00**.
- **On-Demand & Monthly Batching:** Partners may request withdrawal before month-end once `available_balance >= ₦10,000`. Finance/Admin may also initiate a monthly automatic payout batch; exact scheduled monthly batch date (**28th or final day of the month**) is marked `PENDING_ADMIN_APPROVAL` (**D8a**) so only one deterministic schedule is implemented.
- **Manual Bank Settlement:** Preserved until an approved transfer integration exists. All payout requests use PostgreSQL `SELECT ... FOR UPDATE` row locking to prevent double-spend.
- **Statement Dispute Window:** **14 days** from statement visibility (retained from source proposal).
- **48-Hour Student Refund Policy vs. Commission Hold:** SkillUp's 48-hour student refund policy ([`app/(public)/refund/page.tsx`](<app/(public)/refund/page.tsx>)) is distinct from the partner commission cooling-off hold period. The cooling-off hold duration is marked `PENDING_ADMIN_APPROVAL` (**D8b**) and must not be invented.
- **Other Configurable Pending Policies:** KYC verification rules (**D10a**), bank-account name matching (**D10b**), transfer fees (**D8c**), withholding tax / WHT (**D8d**), monthly batch cut-off time (**D8e**), and failed payout retry/reversal handling (**D8f**).

---

## 13. Security and Privacy Requirements

1. **Server-Derived Partner Identity:** All `/api/partner/*` handlers derive `partnerId` strictly from the verified JWT session (`getCurrentUserFromRequest`).
2. **RBAC Isolation:** Extend `userRoleEnum` with `'partner'`, add `partner` to `lib/authorization.ts`, `lib/auth/permissions.ts`, `lib/role-routing.ts`, and `proxy.ts` (`PROTECTED_PREFIXES`). Keep `admin` and `finance` boundaries intact.
3. **Signed HttpOnly Cookie:** `skillup_ref` (`HttpOnly`, `SameSite=Lax`, `Secure` in production, HMAC-SHA256 signed).
4. **Anti-Fraud & Rate Limiting:** Self-referral blocking (email, phone, userId), salted-hash click deduplication & IP rate limiting, duplicate account flagging.
5. **Immutable Financial Ledger & Safe Concurrency:** Unique constraint on `(payment_id, partner_id, entry_category, entry_type)`; `SELECT ... FOR UPDATE` on payout creation/approval; integer kobo calculations; encrypted bank account numbers at rest (`AES-256-GCM`) with masked display (`****1234`).
6. **Student & Minor Privacy:** Partner DTOs never return passwords, OTP hashes, JWTs, Paystack customer tokens, DOBs, guardian email/phone details, or learning submissions.

---

## 14. Proposed Database Architecture

All new entities reside in the existing **Neon PostgreSQL** database (`db/schema/partner.ts`, exported in `db/schema/index.ts`) and build on existing `users`, `payments`, `programme_enrolments`, `enrollments`, `courses`, `academic_programmes`, `programme_pathways`, `cohorts`, and `campuses` (see [`PARTNER_TECHNICAL_ARCHITECTURE.md`](docs/partnership/PARTNER_TECHNICAL_ARCHITECTURE.md) for full columns, FKs, indexes, and retention):

- **Existing Table Extensions (Minimal):**
  - `users`: add `'partner'` to `user_role` enum (`db/schema/core.ts`).
  - `campuses` (`db/schema/academy-v2.ts` — verified has no partner link): add nullable `venue_partner_id` FK → `partner_profiles.id` (or `partner_campus_assignments` mapping table).
- **New Partner Tables (`db/schema/partner.ts`):**
  - `partner_applications`, `partner_profiles`, `partner_kyc_submissions`, `partner_onboarding_steps`, `partner_onboarding_progress`
  - `partner_campaigns`, `partner_referral_links`, `partner_referral_clicks`, `partner_attributions`, `partner_attribution_history`
  - `partner_commission_rules`, `partner_group_quotes`, `partner_commission_ledger` *(immutable, `NUMERIC(14,2)`, categories `'referral_commission' | 'venue_share' | 'manual_adjustment'`)*
  - `partner_payout_accounts`, `partner_payout_requests`, `partner_payout_transactions`
  - `partner_marketing_resources`, `partner_audit_logs`

---

## 15. API and Backend Requirements

Detailed contracts in [`PARTNER_TECHNICAL_ARCHITECTURE.md`](docs/partnership/PARTNER_TECHNICAL_ARCHITECTURE.md):

- **Public & Referral Tracking:** `POST /api/partners/apply`, `GET /api/referrals/resolve`.
- **Partner APIs (`/api/partner/*`):** `overview`, `onboarding`, `kyc`, `links`, `students`, `earnings`, `earnings/[id]/dispute`, `brackets`, `payout-account`, `payouts`, `resources`.
- **Admin Partner APIs (`/api/admin/partners/*`):** `overview`, `applications`, `applications/[id]/review`, `[id]`, `[id]/kyc`, `group-quotes`, `attributions/[id]/override`, `commission-rules`, `commissions`, `payouts`, `payouts/[id]/review`, `payout-batches`, `resources`, `reports/export`.
- **Payment & Registration Hooks:**
  - `app/api/auth/register/route.ts` & `app/api/auth/verify-otp/route.ts` for attribution capture & lifetime binding.
  - `lib/payments/commission-hook.ts` called inside `app/api/payments/webhook/route.ts`, `app/api/payments/verify/route.ts`, `app/api/admin/payments/verify/route.ts`, and `app/api/payments/reconcile/route.ts` (plus refund path in `app/api/payments/[id]/route.ts` once auth-hardened).

---

## 16. Email Notification Requirements (Brevo Only)

Extends `lib/email/` (`@getbrevo/brevo` + durable `notification_dispatches` outbox):
- **Partner:** Application received, Application approved (with secure password-setup link), Application rejected / info requested, KYC status update, Onboarding reminder, Commission earned / reversed, Payout requested / approved / rejected / paid / failed.
- **Admin / Finance:** New partner application, KYC pending review, Unusual referral / self-referral alert, New payout request / failed payout alert, Refund reversal alert.

---

## 17. Reporting and Analytics

- **Partner Reporting:** Clicks, registrations, enrolments, unpaid/partially-paid/fully-paid breakdown, gross cleared revenue, proportional & settled commissions, monthly marginal bracket progress (`1–10`, `11–30`, `31+`), venue share earnings (for Venue Partners), payout history.
- **Admin & Finance Reporting:** Partner acquisition & approval funnel, attribution & conversion rates, monthly bracket distribution, Career Readiness venue-share reconciliation, refund reversal summary, ledger-to-payout liability reconciliation, formula-sanitized CSV exports.

---

## 18. Implementation Phases

Aligned identically with [`PARTNER_IMPLEMENTATION_ROADMAP.md`](docs/partnership/PARTNER_IMPLEMENTATION_ROADMAP.md):

1. **Phase 1 — Discovery and Business-Rule Sign-Off**
2. **Phase 2 — Database and Backend Foundation**
3. **Phase 3 — Partner Application and Approval**
4. **Phase 4 — Referral Tracking and Attribution**
5. **Phase 5 — Commission Engine and Ledger**
6. **Phase 6 — Partner Dashboard**
7. **Phase 7 — Monthly Bracket Reporting**
8. **Phase 8 — Administrator and Finance Workflows**
9. **Phase 9 — Payouts and Financial Reconciliation**
10. **Phase 10 — QA, Security, and Production Readiness**

---

## 19. Acceptance Criteria

### 19.1 End-to-End Acceptance Journey

1. Visitor applies on `/partners/apply`; admin reviews and approves in `/admin/partners/applications`.
2. User receives `partner` role, `partner_code`, default link, and Brevo approval email; completes mandatory KYC, orientation, and bank setup gates.
3. Partner shares link (`?ref=SKP-...`); student clicks (sets 60-day signed `skillup_ref` cookie), registers on `/register`, verifies OTP on `/verify-otp`, and is permanently attributed.
4. Student enrols in Skill Acquisition (₦50,000) or Career Readiness (₦150,000) and pays 50% deposit via Paystack (or admin-verified bank transfer).
5. Commission engine awards proportional commission on cleared deposit without incrementing the monthly qualifying student count.
6. Student pays remaining 50% balance; engine awards proportional commission on final instalment and increments the monthly qualifying student count by 1 in the final-payment calendar month.
7. If student belongs to an approved physical/hybrid Career Readiness cohort at a Venue Partner's campus, a separate `venue_share` (10%) ledger row is created.
8. Partner requests withdrawal (≥ ₦10,000); Admin approves and records bank settlement reference; partner views settled payout and updated balance.
9. Refund on a paid student appends immutable negative `reversal` rows for both referral commission and venue share without altering original rows.

### 19.2 Mandatory Negative & Security Cases

- Organic registration without `ref`; invalid/suspended referral code; duplicate registration (`409 ACCOUNT_EXISTS`); post-registration click non-overwrite; self-referral block; failed/pending payment zero-commission; duplicate Paystack webhook idempotency; concurrent verify+webhook race; cross-partner IDOR (`403`); client-side payload tampering; rejected/failed payout balance restoration; minor student guardian-data redaction.

---

## 20. Leadership Decision Register

### 20.1 Approved Authoritative Decisions

| ID | Topic | Approved Rule | Status |
| :-: | :--- | :--- | :---: |
| **D1** | Programme Catalogue & Tuition | Skill Acquisition = **₦50,000/course** (individual course + dashboard add-ons); Career Readiness = **₦150,000 fixed** (packaged pathways, never sold as individual Skill Acquisition courses). Configurable fee mappings. | **APPROVED** |
| **D2** | Commission Calculation Basis | **Gross cleared tuition actually received** (after approved discounts; Paystack fees **not** deducted; failed/pending/unverified = ₦0; manual transfers after verification only). | **APPROVED** |
| **D3** | Monthly Marginal Brackets | **1–10: 10%**, **11–30: 12.5%**, **31+: 15%** per calendar month (marginal, non-retroactive; 5 named tiers removed). | **APPROVED** |
| **D3a** | Monthly Qualifying Student Volume | Learner counts toward monthly qualifying student count **only when 100% of applicable tuition has cleared**, in the calendar month the final instalment clears. | **APPROVED** |
| **D4** | Instalments | **50% deposit + 50% balance within 30 days**; proportional commission on each cleared instalment; deposit does not advance monthly qualifying count. | **APPROVED** |
| **D5** | Group Pricing (20+ Learners) | Individually negotiated; mandatory Admin/Leadership approval; logged original/discount/final/approver; commission on net cleared tuition paid. | **APPROVED** |
| **D6** | Venue Partner Share | **10% facility share** exclusively on physical/hybrid **Career Readiness** learners assigned to the Venue Partner's linked campus (excludes Skill Acquisition); stackable with referral commission in separate `venue_share` ledger category. | **APPROVED** |
| **D7** | Referral Attribution | **60-day** click-to-signup cookie TTL; **first-touch** attribution; **lifetime** permanent student binding; test accounts removed via reviewed pre-launch cleanup (no legacy existing-student programme). | **APPROVED** |
| **D8** | Minimum Payout & Requests | **₦10,000** minimum; partners can request early once ≥ ₦10,000; manual bank settlement preserved; 14-day dispute window retained. | **APPROVED** |
| **D9** | Refunds & Reversals | Append-only negative ledger entries reversing referral commission and venue share; deduct `pending` then `available`; carry negative balance forward against future earnings. | **APPROVED** |
| **D10** | Partner Categories & Intake | All 9 partner categories supported; partner-assisted registration uses referral/invitation links to `/register` only; gated by KYC, terms, orientation, bank setup. | **APPROVED** |
| **D11** | Sub-Affiliate Programme | **Disabled** (zero multi-level / partner-to-partner commissions). | **APPROVED** |
| **D12** | Payment Gateways | **Paystack + Admin/Finance-verified manual bank transfers** only. Flutterwave excluded. | **APPROVED** |

### 20.2 Decisions Awaiting Approval (`PENDING_ADMIN_APPROVAL`)

| ID | Unresolved Item | Dependency | Responsible Owner |
| :-: | :--- | :--- | :--- |
| **D7a** | **Category-Switching Policy:** Whether a lifetime-attributed Skill Acquisition learner who later enrols in Career Readiness generates commission (and at what rule) without auto-converting records. | Phase 5 (`commission-engine.ts`) | **Nelson Nwatu** (Co-founder) & **Gideon Okeke** (CEO, PMM) |
| **D8a** | **Scheduled Monthly Batch Date:** Choose **28th** OR **final day of the month** for Finance monthly payout batching (replaces proposal's "10th of following month"). | Phase 9 (Payout batch scheduler) | **Gideon Okeke** & **Finance Lead** |
| **D8b** | **Commission Cooling-Off Hold Period:** Exact days a cleared commission stays `pending` before becoming `available` (distinct from 48-hour student refund policy). | Phase 5 & Phase 9 | **Gideon Okeke** & **Finance Lead** |
| **D8c** | **Transfer Fees & Withholding Tax (WHT):** Whether bank transfer charges or statutory WHT are deducted from partner payouts or absorbed by SkillUp/PMM. | Phase 9 (Payout calculation) | **Finance Lead** & **Gideon Okeke** |
| **D8d** | **Monthly Batch Cut-Off & Payout Failure Handling:** Cut-off timestamp before batch run, retry limits, and notification/re-credit rules on failed bank transfers. | Phase 9 | **Finance Lead** |
| **D10a** | **Exact KYC & Bank Verification Rules:** Required documents for Individual vs. Organisational partners, bank-account name-match rules, and mandatory vs. optional orientation steps. | Phase 3 & Phase 6 (Activation/Payout gates) | **Nelson Nwatu** & **Admin Operations** |
| **R1** | **Finance Role RBAC Boundary:** Confirm whether `finance` stays read/verify-only (`payment:read`, `payment:verify`, `admin:read`) while `admin` executes payout approvals/settlements, or approve explicit `payout:*` permissions for `finance`. | Phase 2 & Phase 8/9 | **Gideon Okeke** & **Engineering Lead** |
| **C1** | **Seeder / Catalog Fee Alignment:** Approve updating `scripts/seed-technology-catalog.ts` (`₦0`/`₦90k–₦150k`) and `lib/onsite-training-shared.ts` (`₦120k`) to reflect D1 (`₦50k` Skill Acquisition / `₦150k` Career Readiness). | Pre-Phase 5 | **Nelson Nwatu** & **Curriculum Lead** |

### 20.3 Conflicts Between Source Proposals and Leadership Decisions

| Area | Source Proposal (`Skillup_Partnership_Proposal.docx` / `Skillup_Business_Proposal.docx`) | Authoritative Leadership Decision | Resolution |
| :--- | :--- | :--- | :--- |
| **Tuition Pricing** | Flat ₦50,000 across 8 programmes | **D1:** Skill Acquisition = ₦50,000/course; Career Readiness = ₦150,000 fixed | **D1** governs; proposals require future revision if circulated externally |
| **Payout Timing** | Monthly by the **10th of the following month** | **D8:** Early requests ≥ ₦10,000 + monthly batch on **28th or final day** (`PENDING_ADMIN_APPROVAL`) | **D8** governs |
| **Venue Share Scope** | 10% of fees for learners trained at partner venue (unrestricted) | **D6:** Exclusively **physical/hybrid Career Readiness** cohorts; Skill Acquisition excluded | **D6** governs |
| **Flutterwave** | Listed alongside Paystack | **D12:** Paystack + manual bank transfers only; Flutterwave not integrated | **D12** governs; remove Flutterwave claims from partner kit |
| **Direct Partner Registration** | "Register learners directly" on partner dashboard | **D10:** Assist via referral/invitation links pointing to `/register` only | **D10** governs |

---

## 21. Risks and Mitigations

| Risk | Severity | Mitigation |
| :--- | :---: | :--- |
| **Duplicate Commissions on Retried Webhooks / Concurrent Verify** | Critical | `UNIQUE(payment_id, partner_id, entry_category, entry_type)` on `partner_commission_ledger` + reuse existing `acquirePaymentVerificationLock`. |
| **Double-Spend on Concurrent Withdrawals / Batch Runs** | Critical | `SELECT ... FOR UPDATE` inside PostgreSQL transaction checking `available_balance >= requested_amount`. |
| **Catalog Pricing Drift Between LMS & Partner Rules** | High | Execute `C1` catalog alignment before Phase 5; snapshot `tuition_amount`, `discount_amount`, `cleared_amount`, `rate_pct`, and `rule_id` on every ledger row. |
| **Unauthorised Finance Privilege Escalation** | High | Preserve existing `finance` RBAC strictly until **R1** is formally approved. |
| **Unsecured `PATCH /api/payments/[id]` Endpoint** | High | Repository audit observed `app/api/payments/[id]/route.ts` lacks role/session checks on `GET`/`PATCH`; harden authentication & admin/finance RBAC before attaching refund reversal hooks in Phase 5. |
| **Destructive Cleanup of Real Student Accounts** | High | Gate pre-launch test-account cleanup behind dry-run verification, explicit allowlist/flagging, and manual sign-off (`D7`). |
