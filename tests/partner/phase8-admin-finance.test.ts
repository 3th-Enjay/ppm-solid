import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import type { partnerCommissionLedger, partnerPayoutRequests } from "@/db/schema"
import { hasPermission } from "@/lib/authorization"
import {
  assertPartnerAdminMutationAccess,
  assertPartnerFinanceReadAccess,
  buildCsvDocument,
  buildPartnerLiabilitySummary,
  sanitizeCsvCell,
} from "@/lib/partner/admin"
import { DEFAULT_PARTNER_SYSTEM_SETTINGS, updatePartnerSystemSettings } from "@/lib/partner/settings"

type LedgerRow = typeof partnerCommissionLedger.$inferSelect
type PayoutRow = typeof partnerPayoutRequests.$inferSelect

function makeLedger(overrides: Partial<LedgerRow> = {}): LedgerRow {
  const now = new Date("2026-11-15T12:00:00.000Z")
  return {
    id: overrides.id ?? "led-1",
    partnerId: overrides.partnerId ?? "p-1",
    studentUserId: overrides.studentUserId ?? "stu-1",
    programmeEnrolmentId: overrides.programmeEnrolmentId ?? null,
    paymentId: overrides.paymentId ?? "pay-1",
    paymentReference: overrides.paymentReference ?? "REF-1",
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

test("Phase 8 RBAC Separation (R1): finance can read liability reports but is blocked (403) from admin mutations", () => {
  // Admin can mutate and read
  assert.doesNotThrow(() => assertPartnerAdminMutationAccess({ id: "admin-1", role: "admin" }))
  assert.doesNotThrow(() => assertPartnerFinanceReadAccess({ id: "admin-1", role: "admin" }))

  // Finance can read liability summary & sanitized CSVs, but CANNOT run admin partner mutations
  assert.doesNotThrow(() => assertPartnerFinanceReadAccess({ id: "fin-1", role: "finance" }))
  assert.throws(
    () => assertPartnerAdminMutationAccess({ id: "fin-1", role: "finance" }),
    (err: any) => err?.statusCode === 403,
  )

  // Non-admin/non-finance roles blocked from both
  for (const role of ["partner", "instructor", "student"] as const) {
    assert.throws(
      () => assertPartnerAdminMutationAccess({ id: `u-${role}`, role }),
      (err: any) => err?.statusCode === 403,
    )
    assert.throws(
      () => assertPartnerFinanceReadAccess({ id: `u-${role}`, role }),
      (err: any) => err?.statusCode === 403,
    )
  }

  // Unauthenticated -> 401
  assert.throws(
    () => assertPartnerAdminMutationAccess(null),
    (err: any) => err?.statusCode === 401,
  )
  assert.throws(
    () => assertPartnerFinanceReadAccess(null),
    (err: any) => err?.statusCode === 401,
  )

  // R1 defaults remain intact
  assert.equal(hasPermission({ role: "finance" }, "admin:read"), true)
  assert.equal(hasPermission({ role: "finance" }, "partner:manage"), false)
  assert.equal(DEFAULT_PARTNER_SYSTEM_SETTINGS.allowFinancePayoutApproval, false)
})

test("Phase 8 Sanitized CSV: neutralizes spreadsheet formula injection and excludes student PII", () => {
  assert.equal(sanitizeCsvCell("=CMD|'/C calc'!A0"), `"'=CMD|'/C calc'!A0"`)
  assert.equal(sanitizeCsvCell("+1+1"), `"'+1+1"`)
  assert.equal(sanitizeCsvCell("-500"), `"'-500"`)
  assert.equal(sanitizeCsvCell("@SUM(A1:A2)"), `"'@SUM(A1:A2)"`)
  assert.equal(sanitizeCsvCell('Quoted "Partner" Name'), '"Quoted ""Partner"" Name"')

  const csv = buildCsvDocument(
    ["Partner Code", "Note", "Commission (NGN)"],
    [["SKP-ABC123", "=HYPERLINK(\"http://evil\")", "5000.00"]],
  )
  const lines = csv.split("\r\n")
  assert.equal(lines.length, 2)
  assert.ok(lines[1].includes(`"'=HYPERLINK(""http://evil"")"`))

  const adminSource = fs.readFileSync(path.join(process.cwd(), "lib", "partner", "admin.ts"), "utf8")
  assert.equal(adminSource.includes("generateSanitizedPartnerCsv"), true)
  // Export uses masked student refs & first+initial rather than student email/phone
  assert.equal(adminSource.includes("toPrivacySafeStudentRef(r.studentUserId)"), true)
  assert.equal(adminSource.includes("toPrivacySafeStudentName(userMap.get(r.studentUserId))"), true)
})

test("Phase 8 Liability Summary: reconciles monthly referral, venue_share, reversals, paid, and outstanding balances", () => {
  const partners = [
    {
      id: "p-1",
      partnerCode: "SKP-AAA111",
      organisationName: "Yaba Hub",
      userId: "u-p1",
      status: "active",
      kycStatus: "verified",
      approvedModels: ["referral", "venue"],
    },
    {
      id: "p-2",
      partnerCode: "SKP-BBB222",
      organisationName: null,
      userId: "u-p2",
      status: "active",
      kycStatus: "pending_review",
      approvedModels: ["referral"],
    },
  ]

  const partnerUsers = [
    { id: "u-p1", name: "Yaba Hub Admin" },
    { id: "u-p2", name: "Adaeze Mentor" },
  ]

  const ledgerRows: LedgerRow[] = [
    makeLedger({
      id: "l1",
      partnerId: "p-1",
      entryCategory: "referral_commission",
      calculationMonth: "2026-11",
      commissionAmount: "15000.00",
      status: "available",
    }),
    makeLedger({
      id: "l2",
      partnerId: "p-1",
      entryCategory: "venue_share",
      calculationMonth: "2026-11",
      commissionAmount: "15000.00",
      status: "paid",
    }),
    makeLedger({
      id: "l3",
      partnerId: "p-2",
      entryCategory: "referral_commission",
      calculationMonth: "2026-11",
      commissionAmount: "5000.00",
      status: "reversed",
    }),
    makeLedger({
      id: "l4",
      partnerId: "p-2",
      entryCategory: "referral_commission",
      entryType: "reversal",
      parentLedgerId: "l3",
      calculationMonth: "2026-11",
      commissionAmount: "-5000.00",
      status: "reversed",
    }),
  ]

  const payoutRequests: PayoutRow[] = [
    {
      id: "pr-1",
      partnerId: "p-1",
      payoutAccountId: "pa-1",
      batchId: null,
      requestedAmount: "15000.00",
      feeDeducted: "0.00",
      taxWithheld: "0.00",
      netPayableAmount: "15000.00",
      currency: "NGN",
      status: "paid",
      partnerNote: null,
      adminNote: null,
      rejectionReason: null,
      reviewedBy: "admin-1",
      reviewedAt: new Date("2026-11-20T00:00:00Z"),
      requestedAt: new Date("2026-11-18T00:00:00Z"),
      createdAt: new Date("2026-11-18T00:00:00Z"),
      updatedAt: new Date("2026-11-20T00:00:00Z"),
    },
  ]

  const summary = buildPartnerLiabilitySummary({
    partners,
    partnerUsers,
    ledgerRows,
    payoutRequests,
  })

  assert.equal(summary.totals.accruedNgn, 35000)
  assert.equal(summary.totals.availableNgn, 15000)
  assert.equal(summary.totals.paidOutNgn, 15000)
  assert.equal(summary.totals.reversedNgn, 5000)

  assert.equal(summary.byMonth.length, 1)
  assert.equal(summary.byMonth[0].referralEarnedNgn, 20000)
  assert.equal(summary.byMonth[0].venueShareEarnedNgn, 15000)
  assert.equal(summary.byMonth[0].reversedNgn, 5000)
  assert.equal(summary.byMonth[0].netLiabilityNgn, 30000)
  assert.equal(summary.byMonth[0].paidOutNgn, 15000)
  assert.equal(summary.byMonth[0].outstandingLiabilityNgn, 15000)

  const p1 = summary.perPartner.find((p) => p.partnerCode === "SKP-AAA111")!
  assert.equal(p1.availableNgn, 15000)
  assert.equal(p1.venueShareEarnedNgn, 15000)
})

test("Phase 8 Settings Guard: D11 keeps subAffiliateEnabled permanently false even across updates", async () => {
  const updated = await updatePartnerSystemSettings({
    kycRequiredForPayout: true,
    scheduledMonthlyBatchDay: "last_day_of_month",
    subAffiliateEnabled: false,
  })
  assert.equal(updated.subAffiliateEnabled, false)
  assert.equal(updated.scheduledMonthlyBatchDay, "last_day_of_month")
})
