import test from "node:test"
import assert from "node:assert/strict"

import { requireRole } from "@/lib/authorization"
import { buildMonthlyBracketReport, type LedgerRowInput } from "@/lib/partner/brackets"

function makeBracketLedgerRow(overrides: Partial<LedgerRowInput> = {}): LedgerRowInput {
  return {
    id: overrides.id ?? `led-${Math.random().toString(36).slice(2, 8)}`,
    studentUserId: overrides.studentUserId ?? "stu-1",
    entryCategory: overrides.entryCategory ?? "referral_commission",
    entryType: overrides.entryType ?? "earn",
    calculationMonth: overrides.calculationMonth ?? "2026-11",
    bracketPosition: overrides.bracketPosition !== undefined ? overrides.bracketPosition : 1,
    countsTowardMonthlyVolume: overrides.countsTowardMonthlyVolume ?? true,
    commissionRatePct: overrides.commissionRatePct ?? "10.00",
    commissionAmount: overrides.commissionAmount ?? "5000.00",
    status: overrides.status ?? "available",
  }
}

test("Phase 7 Worked Example: 25 qualifying students break down cleanly into B1 (10 @ 10%) and B2 (15 @ 12.5%)", () => {
  const rows: LedgerRowInput[] = []
  for (let i = 1; i <= 25; i++) {
    const rate = i <= 10 ? "10.00" : "12.50"
    const amount = i <= 10 ? "5000.00" : "6250.00"
    rows.push(
      makeBracketLedgerRow({
        id: `led-${i}`,
        studentUserId: `stu-${i}`,
        calculationMonth: "2026-11",
        bracketPosition: i,
        countsTowardMonthlyVolume: true,
        commissionRatePct: rate,
        commissionAmount: amount,
      }),
    )
  }

  const report = buildMonthlyBracketReport({
    partnershipModel: "referral",
    ledgerRows: rows,
    partiallyPaidAwaitingCompletionCount: 3,
    currentMonth: "2026-11",
  })

  assert.equal(report.qualifyingStudentsThisMonth, 25)
  assert.equal(report.partiallyPaidAwaitingCompletionCount, 3)
  assert.equal(report.activeBracket.ratePct, 12.5)
  assert.equal(report.activeBracket.ordinalSlot, 26)
  assert.equal(report.progressToNextBracket.currentInStage, 15)
  assert.equal(report.progressToNextBracket.stageCapacity, 20)
  assert.equal(report.progressToNextBracket.remainingToUnlock, 5)
  assert.equal(report.progressToNextBracket.nextUnlockAtStudent, 31)
  assert.equal(report.progressToNextBracket.nextBracketRatePct, 15)

  assert.equal(report.currentMonthBrackets[0].qualifyingStudentsCount, 10)
  assert.equal(report.currentMonthBrackets[0].commissionEarnedNgn, 50000)
  assert.equal(report.currentMonthBrackets[1].qualifyingStudentsCount, 15)
  assert.equal(report.currentMonthBrackets[1].commissionEarnedNgn, 93750)
  assert.equal(report.currentMonthBrackets[2].qualifyingStudentsCount, 0)
  assert.equal(report.currentMonthBrackets[2].commissionEarnedNgn, 0)
  assert.equal(report.monthlyHistory[0].totalNetCommissionNgn, 143750)
})

test("Phase 7 Bracket Rollover: resets monthly counter to 0 (10%) on new month while preserving prior month history", () => {
  const octRows: LedgerRowInput[] = []
  for (let i = 1; i <= 32; i++) {
    const rate = i <= 10 ? "10.00" : i <= 30 ? "12.50" : "15.00"
    const amount = i <= 10 ? "5000.00" : i <= 30 ? "6250.00" : "7500.00"
    octRows.push(
      makeBracketLedgerRow({
        id: `oct-${i}`,
        studentUserId: `oct-stu-${i}`,
        calculationMonth: "2026-10",
        bracketPosition: i,
        countsTowardMonthlyVolume: true,
        commissionRatePct: rate,
        commissionAmount: amount,
      }),
    )
  }

  const report = buildMonthlyBracketReport({
    partnershipModel: "referral",
    ledgerRows: octRows,
    partiallyPaidAwaitingCompletionCount: 1,
    currentMonth: "2026-11",
  })

  // November starts fresh at 0 -> 10% bracket
  assert.equal(report.currentMonth, "2026-11")
  assert.equal(report.qualifyingStudentsThisMonth, 0)
  assert.equal(report.activeBracket.ratePct, 10)
  assert.equal(report.activeBracket.ordinalSlot, 1)
  assert.equal(report.progressToNextBracket.remainingToUnlock, 10)
  assert.equal(report.progressToNextBracket.nextUnlockAtStudent, 11)

  // Historical October preserves 32 students across B1 (10), B2 (20), B3 (2) and peak 15%
  assert.equal(report.monthlyHistory.length, 2)
  assert.equal(report.monthlyHistory[0].month, "2026-11")
  assert.equal(report.monthlyHistory[1].month, "2026-10")
  assert.equal(report.monthlyHistory[1].qualifyingStudentsCount, 32)
  assert.equal(report.monthlyHistory[1].bracket1Students, 10)
  assert.equal(report.monthlyHistory[1].bracket2Students, 20)
  assert.equal(report.monthlyHistory[1].bracket3Students, 2)
  assert.equal(report.monthlyHistory[1].peakRatePct, 15)
  assert.equal(report.monthlyHistory[1].referralCommissionNgn, 190000) // 50k + 125k + 15k
})

test("Phase 7 Cross-Month Final Instalment: 50% deposit stays count=0 in Oct; final 50% counts in Nov clearing month", () => {
  const rows: LedgerRowInput[] = [
    // Oct: 50% deposit on Career Readiness ₦150,000 -> proportional ₦7,500, no volume increment
    makeBracketLedgerRow({
      id: "cr-deposit",
      studentUserId: "stu-cr-1",
      calculationMonth: "2026-10",
      bracketPosition: null,
      countsTowardMonthlyVolume: false,
      commissionRatePct: "10.00",
      commissionAmount: "7500.00",
    }),
    // Nov: Final 50% balance -> ₦7,500 AND increments Nov volume (+1)
    makeBracketLedgerRow({
      id: "cr-balance",
      studentUserId: "stu-cr-1",
      calculationMonth: "2026-11",
      bracketPosition: 1,
      countsTowardMonthlyVolume: true,
      commissionRatePct: "10.00",
      commissionAmount: "7500.00",
    }),
  ]

  const report = buildMonthlyBracketReport({
    partnershipModel: "referral",
    ledgerRows: rows,
    partiallyPaidAwaitingCompletionCount: 2,
    currentMonth: "2026-11",
  })

  assert.equal(report.qualifyingStudentsThisMonth, 1)
  assert.equal(report.partiallyPaidAwaitingCompletionCount, 2)
  assert.equal(report.currentMonthBrackets[0].qualifyingStudentsCount, 1)
  assert.equal(report.currentMonthBrackets[0].commissionEarnedNgn, 7500)

  const octHistory = report.monthlyHistory.find((m) => m.month === "2026-10")!
  assert.equal(octHistory.qualifyingStudentsCount, 0)
  assert.equal(octHistory.referralCommissionNgn, 7500)
})

test("Phase 7 Venue Partner Share & Reversals: tracks venue_share separately and subtracts reversals in net totals", () => {
  const rows: LedgerRowInput[] = [
    makeBracketLedgerRow({
      id: "ref-1",
      studentUserId: "stu-v1",
      entryCategory: "referral_commission",
      calculationMonth: "2026-11",
      bracketPosition: 1,
      countsTowardMonthlyVolume: true,
      commissionRatePct: "10.00",
      commissionAmount: "15000.00",
    }),
    makeBracketLedgerRow({
      id: "ven-1",
      studentUserId: "stu-v1",
      entryCategory: "venue_share",
      calculationMonth: "2026-11",
      bracketPosition: null,
      countsTowardMonthlyVolume: false,
      commissionRatePct: "10.00",
      commissionAmount: "15000.00",
    }),
    makeBracketLedgerRow({
      id: "ven-oct",
      studentUserId: "stu-v0",
      entryCategory: "venue_share",
      calculationMonth: "2026-10",
      bracketPosition: null,
      countsTowardMonthlyVolume: false,
      commissionRatePct: "10.00",
      commissionAmount: "12000.00",
    }),
    // Refund reversal on a prior referral entry
    makeBracketLedgerRow({
      id: "rev-1",
      studentUserId: "stu-v2",
      entryCategory: "referral_commission",
      entryType: "reversal",
      calculationMonth: "2026-11",
      bracketPosition: null,
      countsTowardMonthlyVolume: false,
      commissionRatePct: "10.00",
      commissionAmount: "-5000.00",
      status: "reversed",
    }),
  ]

  const report = buildMonthlyBracketReport({
    partnershipModel: "venue",
    ledgerRows: rows,
    partiallyPaidAwaitingCompletionCount: 0,
    linkedCampuses: [{ id: "camp-1", name: "Yaba Innovation Hub", city: "Lagos", isActive: true }],
    currentMonth: "2026-11",
  })

  assert.equal(report.venueShare.isVenuePartner, true)
  assert.equal(report.venueShare.venueShareRatePct, 10)
  assert.equal(report.venueShare.currentMonthVenueLearnersCount, 1)
  assert.equal(report.venueShare.currentMonthVenueCommissionNgn, 15000)
  assert.equal(report.venueShare.allTimeVenueCommissionNgn, 27000)
  assert.equal(report.venueShare.linkedCampuses[0].name, "Yaba Innovation Hub")

  const novRow = report.monthlyHistory.find((m) => m.month === "2026-11")!
  assert.equal(novRow.referralCommissionNgn, 10000) // 15000 - 5000
  assert.equal(novRow.venueShareCommissionNgn, 15000)
  assert.equal(novRow.reversedCommissionNgn, 5000)
  assert.equal(novRow.totalNetCommissionNgn, 25000)
})

test("Phase 7 RBAC Guard: /api/partner/brackets only authorizes partner role", () => {
  assert.doesNotThrow(() => requireRole({ id: "p-1", role: "partner" }, "partner"))
  for (const role of ["student", "instructor", "finance", "admin"] as const) {
    assert.throws(() => requireRole({ id: `u-${role}`, role }, "partner"), /Forbidden/)
  }
})
