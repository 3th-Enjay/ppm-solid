# SkillUp Partner Management System — Technical Architecture

**Parent Specification:** [`../../PARTNERSHIP.md`](../../PARTNERSHIP.md)  
**Verified Existing Schema:** [`db/schema/index.ts`](../../db/schema/index.ts) · [`db/schema/core.ts`](../../db/schema/core.ts) · [`db/schema/academy-v2.ts`](../../db/schema/academy-v2.ts) · Latest migration: [`0007_violet_scrambler.sql`](../../db/migrations/0007_violet_scrambler.sql)

---

## 1. Existing Repository Integration Points (Verified)

| Layer | Verified Existing Modules | Planned Partner Extension |
| :--- | :--- | :--- |
| **App Router** | `app/(auth)/register/page.tsx`, `app/admin/layout.tsx`, `app/finance/layout.tsx`, `app/dashboard/*` | Add `app/(public)/partners/*`, `app/partner/*`, `app/admin/partners/*`, `app/api/partner/*`, `app/api/admin/partners/*`, `app/api/referrals/*`. |
| **PostgreSQL / Drizzle** | `db/client.ts`, `db/schema/core.ts`, `db/schema/academic.ts`, `db/schema/academy-v2.ts` | Extend `userRoleEnum` with `"partner"`, add nullable `venue_partner_id` to `campuses`, add `db/schema/partner.ts`, migration `0008_*`. |
| **Auth & RBAC** | `lib/auth.ts`, `lib/authorization.ts`, `lib/auth/permissions.ts`, `lib/role-routing.ts`, `proxy.ts` | Add `"partner"` role + scoped `partner:read`, `partner:update` permissions; keep `finance` strictly at `["payment:read", "payment:verify", "admin:read"]` unless **R1** is approved. |
| **Payments** | `lib/paystack.ts`, `lib/payments/verification.ts`, `lib/payments/runtime.ts`, `app/api/payments/{webhook,verify,reconcile,[id]}/route.ts`, `app/api/admin/payments/verify/route.ts` | Add `lib/payments/commission-hook.ts` triggered on `completed` and `refunded` transitions; harden auth on `app/api/payments/[id]/route.ts` before refund hook integration. |
| **Email (Brevo Only)** | `lib/email/{client,idempotency,index,notifications,service,types}.ts`, `notification_dispatches` | Add Brevo partner templates & `lib/email/partner-notifications.ts` using existing `claimNotificationDispatch` outbox. |

---

## 2. Database Schema Design (`db/schema/partner.ts`)

> **Financial Representation:** All monetary columns use `NUMERIC(14, 2)` and rates use `NUMERIC(5, 2)`. Intermediate arithmetic runs in integer minor units (`kobo`) with half-up rounding.

### 2.1 Existing Table Alterations (Minimal)

1. **`users` (`db/schema/core.ts`):** Extend `user_role` pgEnum: `["student", "instructor", "admin", "finance", "partner"]`.
2. **`campuses` (`db/schema/academy-v2.ts`):** Confirmed via schema audit that `campuses` currently has no partner column. Add `venue_partner_id text REFERENCES partner_profiles(id)` (nullable) to support **D6** Career Readiness venue share.

### 2.2 New Partner Tables (`db/schema/partner.ts`)

1. **`partner_applications`**
   - `id`, `applicant_user_id` (`FK -> users.id`, nullable), `applicant_name`, `email`, `phone`, `entity_type` (`'individual' | 'organisation'`), `organisation_name`, `partner_category`, `requested_models` (`jsonb`), `city`, `state`, `audience_description`, `marketing_channels` (`jsonb`), `reason`, `experience`, `venue_details` (`jsonb`), `terms_accepted` (`boolean`), `terms_version`, `terms_accepted_at`, `status` (`'draft' | 'submitted' | 'under_review' | 'additional_info_required' | 'approved' | 'rejected' | 'suspended'`), `internal_notes`, `applicant_feedback_request`, `rejection_reason`, `reviewed_by` (`FK -> users.id`), `reviewed_at`, `created_at`, `updated_at`.
   - Indexes: `idx_partner_apps_status (status, created_at)`, `idx_partner_apps_email (email)`.

2. **`partner_profiles`**
   - `id`, `user_id` (`UNIQUE FK -> users.id`), `application_id` (`FK -> partner_applications.id`), `partner_code` (`UNIQUE`), `entity_type`, `organisation_name`, `approved_models` (`jsonb`), `partner_category`, `phone`, `city`, `state`, `status` (`'onboarding' | 'active' | 'suspended' | 'terminated'`), `kyc_status` (`'not_submitted' | 'pending_review' | 'verified' | 'rejected'`), `onboarding_completed_at`, `agreement_accepted_at`, `agreement_expires_at`, `suspension_reason`, `internal_notes`, `created_at`, `updated_at`.

3. **`partner_kyc_submissions`**
   - `id`, `partner_id` (`FK -> partner_profiles.id`), `document_type`, `document_number_masked`, `document_storage_url`, `legal_or_org_name`, `status` (`'pending' | 'verified' | 'rejected'`), `review_note`, `reviewed_by` (`FK -> users.id`), `reviewed_at`, `created_at`, `updated_at`.

4. **`partner_onboarding_steps` & `partner_onboarding_progress`**
   - Steps: `id`, `step_key` (`UNIQUE`), `title`, `description`, `display_order`, `gate_type` (`'link_activation' | 'payout_eligibility' | 'optional'`), `is_active`.
   - Progress: `id`, `partner_id`, `step_id`, `completed_at`, `UNIQUE(partner_id, step_id)`.

5. **`partner_campaigns` & `partner_referral_links`**
   - Campaigns: `id`, `partner_id`, `name`, `utm_campaign`, `target_programme_id` (`FK -> academic_programmes.id` nullable), `target_course_id` (`FK -> courses.id` nullable), `is_active`, `created_at`.
   - Links: `id`, `partner_id`, `campaign_id` (nullable), `referral_code` (`UNIQUE`), `target_path` (`'/register'`), `query_params` (`jsonb`), `is_default` (`boolean`), `is_active` (`boolean`), `clicks_count` (`integer default 0`), `created_at`, `updated_at`.

6. **`partner_referral_clicks`**
   - `id`, `partner_id`, `referral_link_id`, `referral_code`, `visitor_fingerprint_hash`, `ip_hash`, `user_agent_hash`, `landing_path`, `attribution_eligible` (`boolean`), `ineligible_reason`, `created_at`.
   - Indexes: `idx_ref_clicks_link_date (referral_link_id, created_at)`, `idx_ref_clicks_partner_date (partner_id, created_at)`.

7. **`partner_attributions` & `partner_attribution_history`**
   - Attributions: `id`, `student_user_id` (`UNIQUE FK -> users.id`), `partner_id` (`FK -> partner_profiles.id`), `referral_link_id` (`FK -> partner_referral_links.id` nullable), `click_id` (nullable), `attribution_source` (`'referral_link' | 'assisted_invite_link' | 'admin_override'`), `status` (`'active' | 'ineligible' | 'voided'`), `ineligible_reason`, `attributed_at`, `created_at`, `updated_at`.
   - History: `id`, `attribution_id`, `student_user_id`, `previous_partner_id`, `new_partner_id`, `changed_by`, `reason`, `created_at`.

8. **`partner_group_quotes`** (`D5` 20+ Learner Institutional Deals)
   - `id`, `partner_id` (`FK -> partner_profiles.id` nullable), `organisation_name`, `programme_id` (`FK -> academic_programmes.id`), `pathway_id` (`FK -> programme_pathways.id` nullable), `course_id` (`FK -> courses.id` nullable), `seat_count` (`integer`), `original_unit_price` (`numeric(14,2)`), `discount_amount_per_seat` (`numeric(14,2)`), `final_unit_price` (`numeric(14,2)`), `valid_from`, `valid_until`, `status` (`'pending' | 'approved' | 'expired' | 'revoked'`), `approved_by` (`FK -> users.id`), `approved_at`, `created_at`.

9. **`partner_commission_rules`**
   - `id`, `version` (`integer`), `name`, `rule_category` (`'referral_bracket' | 'venue_share' | 'course_override' | 'programme_override' | 'partner_override' | 'group_quote_override'`), `priority` (`integer`), `min_monthly_qualifying_students` (`integer` nullable), `max_monthly_qualifying_students` (`integer` nullable), `rate_pct` (`numeric(5,2)`), `calculation_basis` (`text default 'gross_cleared_tuition'`), `programme_id` (nullable), `course_id` (nullable), `partner_id` (nullable), `effective_from`, `effective_to` (nullable), `is_active` (`boolean`), `approved_by` (`FK -> users.id`), `created_at`.

10. **`partner_commission_ledger`** *(Append-Only / Immutable)*
    - `id`, `partner_id` (`FK -> partner_profiles.id`), `student_user_id` (`FK -> users.id`), `programme_enrolment_id` (`FK -> programme_enrolments.id` nullable), `payment_id` (`FK -> payments.id`), `payment_reference`, `course_id` (`FK -> courses.id` nullable), `group_quote_id` (`FK -> partner_group_quotes.id` nullable), `rule_id` (`FK -> partner_commission_rules.id` nullable), `rule_version` (`integer`), `entry_category` (`'referral_commission' | 'venue_share' | 'manual_adjustment'`), `entry_type` (`'earn' | 'reversal'`), `parent_ledger_id` (self-FK nullable), `calculation_month` (`text`, `'YYYY-MM'`), `bracket_position` (`integer` nullable), `counts_toward_monthly_volume` (`boolean default false`), `original_tuition_amount` (`numeric(14,2)`), `approved_discount_amount` (`numeric(14,2)`), `eligible_payment_amount` (`numeric(14,2)`), `commission_rate_pct` (`numeric(5,2)`), `commission_amount` (`numeric(14,2)`), `currency` (`text default 'NGN'`), `status` (`'pending' | 'approved' | 'available' | 'withdrawal_requested' | 'processing' | 'paid' | 'reversed' | 'rejected'`), `payout_request_id` (nullable), `dispute_status` (`'none' | 'disputed' | 'resolved'`), `dispute_note`, `eligible_at` (nullable), `calculated_at`, `created_at`.
    - **Idempotency Constraint:** `UNIQUE(payment_id, partner_id, entry_category, entry_type)` (partial unique index excluding `manual_adjustment`, which uses a unique `adjustment_event_id`).

11. **`partner_payout_accounts`**, **`partner_payout_requests`**, **`partner_payout_transactions`**
    - Accounts: `id`, `partner_id`, `bank_name`, `bank_code`, `account_name`, `account_number_encrypted`, `account_number_last4`, `is_primary`, `verification_status` (`'pending' | 'verified' | 'rejected'`), `verified_by`, `verified_at`, `created_at`, `updated_at`.
    - Requests: `id`, `partner_id`, `payout_account_id`, `batch_id` (nullable), `requested_amount` (`numeric(14,2)`), `fee_deducted` (`numeric(14,2) default '0.00'`), `tax_withheld` (`numeric(14,2) default '0.00'`), `net_payable_amount` (`numeric(14,2)`), `currency` (`text default 'NGN'`), `status` (`'requested' | 'under_review' | 'approved' | 'processing' | 'paid' | 'rejected' | 'failed'`), `partner_note`, `admin_note`, `rejection_reason`, `reviewed_by`, `reviewed_at`, `requested_at`, `created_at`, `updated_at`.
    - Transactions: `id`, `payout_request_id` (`UNIQUE`), `partner_id`, `settled_amount` (`numeric(14,2)`), `currency`, `settlement_channel` (`'bank_transfer'`), `settlement_reference` (`text UNIQUE`), `recorded_by` (`FK -> users.id`), `settled_at`, `failure_reason`, `created_at`.

12. **`partner_marketing_resources`** & **`partner_audit_logs`**
    - Marketing resources: `id`, `title`, `description`, `category`, `file_url`, `copy_text`, `target_programme_code`, `target_course_slug`, `is_published`, `uploaded_by`, `created_at`, `updated_at`.
    - Audit logs: `id`, `actor_id`, `actor_role`, `partner_id` (nullable), `action`, `entity_type`, `entity_id`, `before_state` (`jsonb`), `after_state` (`jsonb`), `metadata` (`jsonb`), `created_at`.

---

## 3. Deterministic Commission Execution Flow

```
Verified Payment Transition (webhook / verify / admin verify / reconcile)
  └─► Acquire existing payment lock -> mark payments.status = 'completed'
        └─► processPartnerCommissionForPayment(payment.id) [SERIALIZED / TX]
              1. Fetch student's active partner_attributions (if any)
              2. Compute total cleared payments for this enrolment/course vs applicable tuition
                 - Check whether this payment completes 100% of applicable tuition
                 - If partially paid (50% deposit): counts_toward_monthly_volume = false
                 - If 100% cleared (and not previously counted): counts_toward_monthly_volume = true
              3. Query current calendar-month qualifying fully-paid student count for partner
                 - Resolve marginal bracket rate (1-10: 10%, 11-30: 12.5%, 31+: 15%)
              4. Compute referral_commission in kobo -> NUMERIC(14,2)
                 - INSERT INTO partner_commission_ledger ... ON CONFLICT DO NOTHING
              5. If enrolment is CAREER_READINESS (hybrid/physical) & cohort.campusId links to a Venue Partner:
                 - Compute 10% venue_share in kobo -> NUMERIC(14,2)
                 - INSERT INTO partner_commission_ledger (entry_category='venue_share') ... ON CONFLICT DO NOTHING
```

---

## 4. Deletion & Retention Policy

- Financial & attribution tables (`partner_commission_ledger`, `partner_payout_requests`, `partner_payout_transactions`, `partner_attributions`, `partner_attribution_history`, `partner_audit_logs`) are **never hard-deleted**; partners are soft-terminated (`status = 'terminated'`) preserving a 7-year audit trail.
- `partner_referral_clicks` stores only salted SHA-256 hashes of IP/User-Agent (no raw IP PII).
