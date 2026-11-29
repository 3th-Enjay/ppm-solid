# SkillUp Partner Management System — Business Rules & Attribution Policy

**Parent Specification:** [`../../PARTNERSHIP.md`](../../PARTNERSHIP.md)  
**Source Proposals:** [`Skillup_Partnership_Proposal.docx`](../../Skillup_Partnership_Proposal.docx) · [`Skillup_Business_Proposal.docx`](../../Skillup_Business_Proposal.docx)

---

## 1. Core Business Invariants (`D1–D12`)

1. **Approval & Onboarding Gating (`D10`):** Prospective partners never self-activate. Referral link activation and payout eligibility require completion of configured mandatory gates (application approval, terms acceptance, required KYC, orientation, payout bank details, and required administrative verification).
2. **Unified Student Registration & Payment Pipeline (`D10`, `D12`):** Referred learners always register through `/register` (`POST /api/auth/register` → Brevo OTP `POST /api/auth/verify-otp`) and pay via **Paystack** or **Admin/Finance-verified manual bank transfers** (`payments`). Partners never collect cash on SkillUp's behalf. Partners may assist learners only via secure referral/invitation links pointing to `/register`.
3. **Strict Programme Category Separation (`D1`, `D7`):**
   - **Skill Acquisition (`SKILL_ACQUISITION`):** **₦50,000** per individual course; learners buy one initial course and may purchase additional individual courses from `/dashboard`.
   - **Career Readiness (`CAREER_READINESS`):** **₦150,000** fixed fee for packaged pathways; pathways must never appear as individual Skill Acquisition purchases, and Skill Acquisition learners are never auto-converted into Career Readiness learners.
   - **Category-Switching Policy:** Whether a lifetime-attributed Skill Acquisition learner who later enrols in Career Readiness earns commission is **`PENDING_ADMIN_APPROVAL` (`D7a`)**.
4. **First-Touch Lifetime Attribution (`D7`):** A student is permanently bound to the first valid referring partner upon OTP verification. Subsequent partner clicks never overwrite an existing attribution.
5. **No Sub-Affiliate Programme (`D11`):** Disabled. Zero partner-to-partner or multi-level commissions.
6. **Zero Unauthorised Discounts (`D5`):** Partners cannot promise or create discounts. Only individually negotiated, Admin/Leadership-approved 20+ learner group quotes are valid.
7. **Immutable Audit Trail (`D9`):** Commission entries and attribution changes are append-only; reversals and admin overrides record compensating/audit entries without deleting history.

---

## 2. Referral Attribution & 60-Day Cookie Rules (`D7`)

### 2.1 Server-Validated Cookie Contract

| Attribute | Specification |
| :--- | :--- |
| **Cookie Name** | `skillup_ref` (`HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`) |
| **Signing** | HMAC-SHA256 using server secret (`JWT_SECRET`) |
| **Payload** | `{ partnerId, referralLinkId, clickId, capturedAt, expiresAt }` |
| **Click-to-Signup TTL** | **60 days** (`5,184,000` seconds) — **Approved (`D7`)** |
| **Pre-Registration Multi-Click Rule** | **First-Touch** — If a valid, unexpired `skillup_ref` cookie already exists for Partner A, subsequent clicks on Partner B's link do not overwrite it. |
| **Post-Registration Scope** | **Lifetime** permanent binding on `partner_attributions` (`UNIQUE(student_user_id)`), covering subsequent eligible Skill Acquisition purchases by the student. |

### 2.2 Attribution Edge-Case Matrix

| Scenario | System Behaviour | Database / Audit Record |
| :--- | :--- | :--- |
| **Organic visit (no `ref`)** | Student registers normally; zero attribution created | Standard unattributed student |
| **Invalid or expired `ref` code** | Student registers normally; attribution ignored | Logged in `partner_referral_clicks` (`attribution_eligible = false`, `ineligible_reason = 'invalid_code'`) |
| **Inactive / suspended / un-onboarded partner** | Student registers normally; attribution ignored | Click logged with `attribution_eligible = false`, `ineligible_reason = 'partner_not_active'` |
| **Self-referral (matching userId, email, or phone)** | Student account created, attribution blocked | `partner_attributions.status = 'ineligible'`, `ineligible_reason = 'self_referral'` |
| **Duplicate email (`409 ACCOUNT_EXISTS`)** | Existing student signs in; existing attribution preserved | No overwrite; audit log if suspicious velocity |
| **Admin manual attribution override** | Admin enters mandatory reason; updates `partner_attributions` | Appends `partner_attribution_history` + `partner_audit_logs` |

---

## 3. Student Referral & Instalment Status Lifecycle (`D4`)

Derived strictly from `users`, `programme_enrolments`, `enrollments`, `payments`, and `partner_commission_ledger`:

| Status | Meaning / Source of Truth |
| :--- | :--- |
| `clicked` | Valid click logged in `partner_referral_clicks` |
| `registered` | Student completed OTP verification + `partner_attributions` created |
| `enrolled` | `programme_enrolments` or `enrollments` record exists |
| `payment_pending` | Enrolment exists; `clearedPaid = ₦0` |
| `partially_paid` | Cleared 50% deposit (`0 < clearedPaid < totalTuition`) — proportional commission accrued, **0** monthly qualifying volume increment |
| `paid` | `clearedPaid >= totalTuition` (100% cleared) — counts as **1** qualifying student in final-payment calendar month |
| `commission_pending` | Ledger entry in `pending` state (e.g. awaiting cooling-off hold period) |
| `commission_earned` | Ledger entry in `approved` / `available` / `paid` state |
| `refunded` | `payments.status = 'refunded'` + append-only negative reversal ledger entry |
| `cancelled` | Enrolment `withdrawn` / `suspended` prior to clearance |
| `ineligible` | Self-referral, breach forfeiture, or excluded fee |

---

## 4. Dispute & Governance Rules

- **14-Day Statement Dispute Window:** Retained from [`Skillup_Partnership_Proposal.docx`](../../Skillup_Partnership_Proposal.docx) §6 — partners must raise commission statement queries within 14 days of statement visibility.
- **48-Hour Student Refund Policy vs. Commission Hold:** [`app/(public)/refund/page.tsx`](<../../app/(public)/refund/page.tsx>) defines a 48-hour student refund window; this is **not** automatically the partner commission hold period. The exact cooling-off hold period before `pending` becomes `available` is **`PENDING_ADMIN_APPROVAL` (`D8b`)**.
- **Breach & Suspension:** Misrepresentation, cash collection, or unauthorised fee discounting triggers immediate partner suspension (`status = 'suspended'`) and admin-executed forfeiture of unpaid commissions on affected learners.

---

## 5. Pre-Launch Test-Account Cleanup Procedure (`D7`)

Existing student accounts in the pre-launch database are test accounts and will be removed before production launch. There is **no** legacy existing-student referral programme.

**Controlled Cleanup Protocol:**
1. **No Automatic Production Execution:** Cleanup scripts must never run automatically during app startup or migrations.
2. **Dry-Run Identification:** Inspect `users`, `programme_enrolments`, `enrollments`, and `payments` in a staging/dry-run report to identify verified test accounts (matching test email domains/flags and zero real production Paystack settlements).
3. **Backup & Sign-Off:** Snapshot Neon database branch prior to execution; obtain written sign-off from Gideon Okeke / Nelson Nwatu.
4. **Targeted Deletion:** Delete only confirmed test records in dependency order inside an explicit transaction and verify zero real student accounts were touched.
