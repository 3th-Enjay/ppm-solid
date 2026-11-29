# SkillUp Partner Management System — Commission Policy & Ledger Specification

**Parent Specification:** [`../../PARTNERSHIP.md`](../../PARTNERSHIP.md)  
**Brackets Reference:** [`PARTNER_COMMISSION_BRACKETS.md`](PARTNER_COMMISSION_BRACKETS.md)

---

## 1. Commission Calculation Basis (`D2`)

Commissions are calculated strictly on **gross cleared tuition actually received**:
- **Included:** Verified tuition payments with `payments.status IN ('completed', 'success')` via Paystack or Admin/Finance-verified manual bank transfer (`D12`).
- **Discounts:** Approved discounts (`D5`) reduce the tuition paid by the learner, so they reduce the commission basis accordingly.
- **Gateway Fees:** Paystack transaction fees (`payments.gatewayFee`) are **not** deducted from the commission basis.
- **Excluded:** Failed, pending, processing, expired, `manual_review`, or merely initiated payments earn **₦0**.

### Audit Snapshot Fields per Ledger Entry

Every `partner_commission_ledger` entry records:
- `original_tuition_amount`, `approved_discount_amount`, `eligible_payment_amount` (gross cleared amount received)
- `payment_id`, `payment_reference`, `programme_enrolment_id`, `course_id`
- `rule_id`, `rule_version`, `calculation_basis = 'gross_cleared_tuition'`
- `commission_rate_pct` (e.g., `10.00`, `12.50`, `15.00`), `bracket_position` (for referral entries)
- `commission_amount` (`NUMERIC(14, 2)`)

---

## 2. Arithmetic Precision & Rounding Rule

To prevent IEEE-754 floating-point drift:
1. Convert `eligible_payment_amount` (NGN) to integer **kobo** (`amountKobo = Math.round(Number(amount) * 100)`).
2. Convert `commission_rate_pct` to integer **basis points** (`rateBps = Math.round(Number(ratePct) * 100)`, e.g. `12.5% = 1250 bps`).
3. Compute half-up integer rounding in kobo:
   ```
   commissionKobo = Math.floor((amountKobo * rateBps + 5000) / 10000)
   ```
4. Store `commissionKobo / 100` formatted to 2 decimal places in PostgreSQL `NUMERIC(14, 2)`.

---

## 3. Proportional Instalments & Monthly Qualifying Student Rule (`D3`, `D4`)

SkillUp supports **50% deposit + 50% balance within 30 days** (`app/api/admin/installments/route.ts`):

1. **Deposit Cleared (`50%`):**
   - Learner's payment status transitions to `partially_paid`.
   - Partner earns **proportional commission immediately** on the cleared deposit amount at the partner's active marginal bracket rate in that calendar month.
   - **Volume Rule:** The partially paid learner does **not** increment the partner's monthly qualifying student count.
2. **Final Instalment Cleared (`100%` Total Paid):**
   - Learner's payment status transitions to `paid`.
   - Once `SUM(completed cleared payments) >= applicable tuition`, the learner increments the partner's monthly qualifying student count by **+1** in the **calendar month in which the final instalment clears**.
   - The final instalment earns proportional commission on the additional cleared amount, locked at the applicable marginal bracket rate in the ledger.
   - **Non-Retroactivity:** Earlier cleared deposit ledger rows remain locked at their recorded rate and are never modified.

### Worked Instalment Example (₦150,000 Career Readiness)

- Month 1 (Partner currently has 10 fully-paid qualifying students → active marginal rate for next student #11 is `12.5%`, or if 9 fully-paid → `#10` is `10%`):
  - Suppose Partner has 9 fully-paid qualifying students in November. Learner X pays **₦75,000** (50% deposit) on Nov 20.
  - Nov 20 Ledger Row: `₦75,000 × 10.0% = ₦7,500.00` (locked). Monthly qualifying count remains **9**.
  - On Dec 5 (new calendar month; count starts at 0 → `10%`), Learner X pays remaining **₦75,000**.
  - Learner X now reaches 100% paid → becomes qualifying student **#1** for December (`10%`). Dec 5 Ledger Row: `₦75,000 × 10.0% = ₦7,500.00` (locked).

---

## 4. Group Pricing (`D5`) & Venue Partner Share (`D6`)

- **Group Pricing (`D5`):** Institutional/group cohorts of 20+ learners use an Admin-approved `partner_group_quotes` record (`original_price`, `discount_amount`, `final_price`, `valid_until`, `approved_by`, `approved_at`). Commission is calculated on gross cleared tuition actually received after the approved discount.
- **Venue Partner Share (`D6`):**
  - **Rate:** **10.0%** of gross cleared tuition actually received.
  - **Eligibility:** Exclusively **physical or hybrid Career Readiness** (`CAREER_READINESS`) learners assigned to a cohort at an approved `campuses` record linked to the Venue Partner (`campuses.venue_partner_id = partner.id`).
  - **Exclusion:** Skill Acquisition (`SKILL_ACQUISITION`) individual-course-only learners are **excluded**.
  - **Stacking & Wallet:** Paid into the same partner wallet alongside referral commission when the Venue Partner also referred the learner, stored as a separate immutable ledger row (`entry_category = 'venue_share'`).

---

## 5. Refunds, Chargebacks & Append-Only Reversals (`D9`)

When a payment transitions to `refunded` (via Paystack `refund.processed` webhook or verified admin refund):
1. Locate all positive `earn` rows in `partner_commission_ledger` for `payment_id` (both `referral_commission` and `venue_share` if present).
2. Insert new negative rows (`entry_type = 'reversal'`, `commission_amount = -original_amount`, `parent_ledger_id = original.id`). Never update or delete the original earn row.
3. **Deduction Waterfall:**
   - Deduct against `pending` commission balance first.
   - Then deduct against `available` commission balance.
   - If the original commission was already `paid` out, the negative entry creates a **negative wallet balance** carried forward and automatically offset against future earnings (unless leadership approves an alternative recovery method).
4. **Partial Refunds:** Reversal amount is proportional (`-ROUND_HALF_UP(refundedAmountKobo * rateBps / 10000)`), capped so total reversals never exceed original earned amount.

---

## 6. Idempotency & Concurrency Guarantees (`D12`)

- **Database Unique Constraint:** `UNIQUE(payment_id, partner_id, entry_category, entry_type)` guarantees that Paystack webhook retries, concurrent `/api/payments/verify` calls, `/api/admin/payments/verify`, and `/api/payments/reconcile` sweeps can never generate duplicate commissions.
- **Rule Version Immutability:** Updating rates in `partner_commission_rules` creates a new version (`effective_from`, `version`) and leaves all existing `partner_commission_ledger` entries untouched.
