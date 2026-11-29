import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import type { partnerCommissionLedger, partnerPayoutRequests } from "@/db/schema"
import { hasPermission, requireRole } from "@/lib/authorization"
import {
  computeWalletSummaryFromLedger,
  resolveDateFilterWindow,
  toPrivacySafeStudentName,
  toPrivacySafeStudentRef,
} from "@/lib/partner/dashboard"

type LedgerRow = typeof partnerCommissionLedger.$inferSelect
type PayoutRequestRow = typeof partnerPayoutRequests.$inferSelect

function makeLedgerRow(overrides: Partial<LedgerRow> = {}): LedgerRow {
  const now = new Date("2026-11-15T12:00:00.000Z")
  return {
    id: overrides.id ?? "led-1",
    partnerId: overrides.partnerId ?? "partner-1",
    studentUserId: overrides.studentUserId ?? "student-1",
    programmeEnrolmentId: overrides.programmeEnrolmentId ?? null,
    paymentId: overrides.paymentId ?? "pay-1",
    paymentReference: overrides.paymentReference ?? "REF-001",
    courseId: overrides.courseId ?? null,
    groupQuoteId: overrides.groupQuoteId ?? null,
    ruleId: overrides.ruleId ?? null,
    ruleVersion: overrides.ruleVersion ?? 1,
    entryCategory: overrides.entryCategory ?? "referral_commission",
    entryType: overrides.entryType ?? "earn",
    parentLedgerId: overrides.parentLedgerId ?? null,
    adjustmentEventId: overrides.adjustmentEventId ?? null,
    calculationMonth: overrides.calculationMonth ?? "2026-11",
    bracketPosition: overrides.bracketPosition ?? 1,
    countsTowardMonthlyVolume: overrides.countsTowardMonthlyVolume ?? true,
    originalTuitionAmount: overrides.originalTuitionAmount ?? "50000.00",
    approvedDiscountAmount: overrides.approvedDiscountAmount ?? "0.00",
    eligiblePaymentAmount: overrides.eligiblePaymentAmount ?? "50000.00",
    commissionRatePct: overrides.commissionRatePct ?? "10.00",
    commissionAmount: overrides.commissionAmount ?? "5000.00",
    currency: overrides.currency ?? "NGN",
    status: overrides.status ?? "available",
    payoutRequestId: overrides.payoutRequestId ?? null,
    disputeStatus: overrides.disputeStatus ?? "none",
    disputeNote: overrides.disputeNote ?? null,
    eligibleAt: overrides.eligibleAt ?? now,
    calculatedAt: overrides.calculatedAt ?? now,
    createdAt: overrides.createdAt ?? now,
  }
}

function makePayoutRequestRow(overrides: Partial<PayoutRequestRow> = {}): PayoutRequestRow {
  const now = new Date("2026-11-16T12:00:00.000Z")
  return {
    id: overrides.id ?? "payout-1",
    partnerId: overrides.partnerId ?? "partner-1",
    payoutAccountId: overrides.payoutAccountId ?? "acct-1",
    batchId: overrides.batchId ?? null,
    requestedAmount: overrides.requestedAmount ?? "10000.00",
    feeDeducted: overrides.feeDeducted ?? "0.00",
    taxWithheld: overrides.taxWithheld ?? "0.00",
    netPayableAmount: overrides.netPayableAmount ?? "10000.00",
    currency: overrides.currency ?? "NGN",
    status: overrides.status ?? "requested",
    partnerNote: overrides.partnerNote ?? null,
    adminNote: overrides.adminNote ?? null,
    rejectionReason: overrides.rejectionReason ?? null,
    reviewedBy: overrides.reviewedBy ?? null,
    reviewedAt: overrides.reviewedAt ?? null,
    requestedAt: overrides.requestedAt ?? now,
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  }
}

test("Phase 6 Privacy DTOs: masks full names to First + Last initial and normalizes studentRef", () => {
  assert.equal(toPrivacySafeStudentName("Adaeze Chidinma Okafor"), "Adaeze O.")
  assert.equal(toPrivacySafeStudentName("  tunde   bakare "), "tunde B.")
  assert.equal(toPrivacySafeStudentName("Chidi"), "Chidi")
  assert.equal(toPrivacySafeStudentName("   "), "SkillUp Learner")
  assert.equal(toPrivacySafeStudentName(null), "SkillUp Learner")

  const ref = toPrivacySafeStudentRef("9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d")
  assert.equal(ref, "STU-9B1DEB4D")
  assert.equal(ref.includes("@"), false)
})

test("Phase 6 Date Windows: resolves today, 7d, 30d, this_month, last_month, all, and custom cleanly", () => {
  const anchor = new Date(2026, 10, 29, 14, 30, 0, 0)

  const today = resolveDateFilterWindow({ range: "today", now: anchor })
  assert.ok(today.start)
  assert.equal(today.start.getHours(), 0)
  assert.equal(today.start.getDate(), 29)

  const d7 = resolveDateFilterWindow({ range: "7d", now: anchor })
  assert.ok(d7.start)
  assert.equal(Math.round((d7.end.getTime() - d7.start.getTime()) / 86400000), 7)

  const d30 = resolveDateFilterWindow({ range: "30d", now: anchor })
  assert.ok(d30.start)
  assert.equal(Math.round((d30.end.getTime() - d30.start.getTime()) / 86400000), 30)

  const thisMonth = resolveDateFilterWindow({ range: "this_month", now: anchor })
  assert.ok(thisMonth.start)
  assert.equal(thisMonth.start.getFullYear(), 2026)
  assert.equal(thisMonth.start.getMonth(), 10)
  assert.equal(thisMonth.start.getDate(), 1)

  const lastMonth = resolveDateFilterWindow({ range: "last_month", now: anchor })
  assert.ok(lastMonth.start)
  assert.equal(lastMonth.start.getMonth(), 9)
  assert.equal(lastMonth.start.getDate(), 1)
  assert.equal(lastMonth.end.getMonth(), 9)
  assert.equal(lastMonth.end.getDate(), 31)

  const all = resolveDateFilterWindow({ range: "all", now: anchor })
  assert.equal(all.start, null)

  const custom = resolveDateFilterWindow({
    range: "custom",
    from: "2026-10-01T00:00:00.000Z",
    to: "2026-10-15T23:59:59.000Z",
    now: anchor,
  })
  assert.equal(custom.start?.toISOString(), "2026-10-01T00:00:00.000Z")
  assert.equal(custom.end.toISOString(), "2026-10-15T23:59:59.000Z")
})

test("Phase 6 Wallet Summary: aggregates pending, available, in-flight withdrawals, paid, venue share, and post-payout negative reversals", () => {
  const ledgerRows: LedgerRow[] = [
    // Pending 50% deposit commission
    makeLedgerRow({
      id: "led-pending",
      entryCategory: "referral_commission",
      commissionAmount: "7500.00",
      status: "pending",
    }),
    // Available referral commission
    makeLedgerRow({
      id: "led-avail-ref",
      entryCategory: "referral_commission",
      commissionAmount: "15000.00",
      status: "available",
    }),
    // Approved venue share commission (also counts toward available wallet)
    makeLedgerRow({
      id: "led-avail-venue",
      entryCategory: "venue_share",
      commissionAmount: "12000.00",
      status: "approved",
    }),
    // Previously paid referral commission that was subsequently refunded
    makeLedgerRow({
      id: "led-paid-parent",
      entryCategory: "referral_commission",
      commissionAmount: "5000.00",
      status: "paid",
    }),
    makeLedgerRow({
      id: "led-reversal",
      entryCategory: "referral_commission",
      entryType: "reversal",
      parentLedgerId: "led-paid-parent",
      commissionAmount: "-5000.00",
      status: "reversed",
    }),
  ]

  const payoutRequests: PayoutRequestRow[] = [
    makePayoutRequestRow({ id: "req-active", requestedAmount: "10000.00", status: "under_review" }),
    makePayoutRequestRow({ id: "req-paid", requestedAmount: "5000.00", status: "paid" }),
    makePayoutRequestRow({ id: "req-rejected", requestedAmount: "9999.00", status: "rejected" }),
  ]

  const summary = computeWalletSummaryFromLedger(ledgerRows, payoutRequests)

  // Accrued = 7500 + 15000 + 12000 + 5000 = 39500
  assert.equal(summary.accruedNgn, 39500)
  assert.equal(summary.pendingNgn, 7500)
  // Available before withdrawal = 15000 + 12000 - 5000 (reversal of paid parent) = 22000; minus active withdrawal 10000 = 12000
  assert.equal(summary.availableNgn, 12000)
  assert.equal(summary.withdrawalRequestedNgn, 10000)
  assert.equal(summary.paidOutNgn, 5000)
  assert.equal(summary.reversedNgn, 5000)
  assert.equal(summary.referralEarnedNgn, 27500)
  assert.equal(summary.venueShareEarnedNgn, 12000)
})

test("Phase 6 RBAC & PII Guard: /partner routes reject non-partner roles and students DTO excludes PII fields", () => {
  assert.doesNotThrow(() => requireRole({ id: "u-partner", role: "partner" }, "partner"))

  for (const role of ["student", "instructor", "finance", "admin"] as const) {
    assert.throws(() => requireRole({ id: `u-${role}`, role }, "partner"), /Forbidden/)
  }

  // Finance role permissions remain unchanged (no partner management or admin:manage)
  assert.equal(hasPermission({ role: "finance" }, "payment:verify"), true)
  assert.equal(hasPermission({ role: "finance" }, "partner:manage"), false)
  assert.equal(hasPermission({ role: "finance" }, "admin:manage"), false)

  // Verify dashboard query & routes never leak student email/phone in DTO keys
  const dashboardSource = fs.readFileSync(
    path.join(process.cwd(), "lib", "partner", "dashboard.ts"),
    "utf8",
  )
  assert.equal(dashboardSource.includes("users.email"), false)
  assert.equal(dashboardSource.includes("users.phone"), false)
  assert.equal(dashboardSource.includes("passwordHash"), false)
})
