# SkillUp Partner Management System — Monthly Marginal Commission Brackets

**Parent Specification:** [`../../PARTNERSHIP.md`](../../PARTNERSHIP.md)  
**Commission Policy:** [`PARTNER_COMMISSION_POLICY.md`](PARTNER_COMMISSION_POLICY.md)

> **Supersession Notice:** Per Leadership Decision **D3**, the previously proposed five named tiers (*Starter, Bronze, Silver, Gold, Platinum*) and all separate tier-based financial perks have been **removed**. Partners are rewarded exclusively through the three calendar-month marginal commission brackets below.

---

## 1. Three Monthly Marginal Commission Brackets (`D3`)

Evaluated per **calendar month** (`YYYY-MM` in Africa/Lagos timezone or configured academy timezone) using qualifying **100% fully paid** referred students:

| Bracket | Monthly Qualifying Fully-Paid Students | Marginal Rate | Per ₦50,000 Skill Acquisition Course | Per ₦150,000 Career Readiness Fee |
| :---: | :--- | :---: | :---: | :---: |
| **Bracket 1** | **First 1 – 10 students** | **10.0%** | ₦5,000.00 | ₦15,000.00 |
| **Bracket 2** | **Next 11 – 30 students** *(20 slots)* | **12.5%** | ₦6,250.00 | ₦18,750.00 |
| **Bracket 3** | **Students 31 onward** | **15.0%** | ₦7,500.00 | ₦22,500.00 |

### Marginal (Non-Retroactive) Calculation Semantics

Moving into Bracket 2 (`12.5%`) or Bracket 3 (`15.0%`) applies **only** to qualifying students in that bracket and above. Earlier students in the month stay locked at their bracket rate.

### Worked Example — 25 Fully-Paid Qualifying Students in One Calendar Month (at ₦50,000 each)

| Bracket | Student Range | Count | Rate | Per Student | Subtotal |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Bracket 1** | Students 1 – 10 | 10 | 10.0% | ₦5,000.00 | **₦50,000.00** |
| **Bracket 2** | Students 11 – 25 | 15 | 12.5% | ₦6,250.00 | **₦93,750.00** |
| **Total** | — | **25** | *Marginal* | — | **₦143,750.00** |

*(If the partner reaches 35 qualifying students in that same month, students 26–30 earn 12.5% = ₦6,250 each, and students 31–35 earn 15.0% = ₦7,500 each.)*

---

## 2. Qualification Rule for Monthly Volume Count

A referred student increments the partner's monthly qualifying student count **only when 100% of their applicable tuition fee has been successfully received and cleared**:
- **50% Deposit:** Earns proportional commission immediately on the cleared amount, but **0** increment to monthly qualifying student volume.
- **Final 50% Balance Cleared:** Increments the partner's qualifying count by **+1** in the **calendar month the final instalment clears**, locking the applicable bracket rate on the ledger row.
- **Resets Monthly:** At `00:00` on the 1st of each calendar month, the qualifying monthly counter starts at `0` (Bracket 1: `10%`). Historical ledger entries from prior months are never recalculated.

---

## 3. Partner & Admin Dashboard Visibility

### Partner Dashboard (`/partner/brackets`)
- Current active marginal bracket (`10%`, `12.5%`, or `15%`).
- Current calendar-month **fully paid qualifying student count** (plus separate count of partially paid learners awaiting balance clearance).
- Students counted in each bracket (`1–10`, `11–30`, `31+`).
- Progress bar showing remaining fully paid students needed to unlock the next bracket.
- Commission earned per bracket for the current month + historical monthly breakdown.

### Admin Reporting (`/admin/partners/commissions` & `/admin/partners/reports`)
- System-wide monthly bracket distribution across all active partners.
- Cohort/month reconciliation comparing qualifying student counts against locked ledger `bracket_position` and `commission_rate_pct`.
