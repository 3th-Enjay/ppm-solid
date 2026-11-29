import test from "node:test"
import assert from "node:assert/strict"

import {
  determinePaymentQualification,
  getCalculationMonthKey,
  resolveMarginalBracketForNextStudent,
  simulateMonthlyMarginalBrackets,
} from "@/lib/partner/commission-engine"
import { calculateCommissionKobo, koboToNgnString, ngnToKobo } from "@/lib/partner/money"

test("Phase 5 Marginal Brackets: 25 qualifying students @ ₦50,000 = ₦143,750.00 (worked example)", () => {
  const payments = Array.from({ length: 25 }, () => 50000)
  const result = simulateMonthlyMarginalBrackets(payments)

  assert.equal(result.qualifyingCount, 25)
  assert.equal(result.totalCommissionNgn, 143750)
  assert.equal(koboToNgnString(result.totalCommissionKobo), "143750.00")
  assert.equal(result.perStudentCommissionsKobo[0], ngnToKobo(5000)) // slot 1 -> 10%
  assert.equal(result.perStudentCommissionsKobo[9], ngnToKobo(5000)) // slot 10 -> 10%
  assert.equal(result.perStudentCommissionsKobo[10], ngnToKobo(6250)) // slot 11 -> 12.5%
  assert.equal(result.perStudentCommissionsKobo[24], ngnToKobo(6250)) // slot 25 -> 12.5%
})

test("Phase 5 Marginal Brackets: 35 qualifying students span all 3 brackets (10%, 12.5%, 15%)", () => {
  const payments = Array.from({ length: 35 }, () => 50000)
  const result = simulateMonthlyMarginalBrackets(payments)

  // 10*5000 (50,000) + 20*6250 (125,000) + 5*7500 (37,500) = 212,500
  assert.equal(result.qualifyingCount, 35)
  assert.equal(result.totalCommissionNgn, 212500)
  assert.equal(result.perStudentCommissionsKobo[29], ngnToKobo(6250)) // slot 30 -> 12.5%
  assert.equal(result.perStudentCommissionsKobo[30], ngnToKobo(7500)) // slot 31 -> 15%

  // Career Readiness ₦150,000 across brackets
  assert.equal(resolveMarginalBracketForNextStudent(0).ratePct, 10)
  assert.equal(resolveMarginalBracketForNextStudent(10).ratePct, 12.5)
  assert.equal(resolveMarginalBracketForNextStudent(30).ratePct, 15)
  assert.equal(koboToNgnString(calculateCommissionKobo(ngnToKobo(150000), 15)), "22500.00")
})

test("Phase 5 Instalment Volume Rule: 50% deposit earns proportional commission without advancing monthly count", () => {
  // 50% deposit on ₦150,000 Career Readiness
  const depositQual = determinePaymentQualification({
    totalTuitionKobo: ngnToKobo(150000),
    previouslyClearedKobo: 0,
    currentPaymentKobo: ngnToKobo(75000),
    alreadyCountedInVolume: false,
  })
  assert.equal(depositQual.isFullyPaidNow, false)
  assert.equal(depositQual.countsTowardMonthlyVolume, false)
  assert.equal(koboToNgnString(calculateCommissionKobo(ngnToKobo(75000), 10)), "7500.00")

  // Final 50% balance completes 100% tuition -> increments monthly count once
  const finalQual = determinePaymentQualification({
    totalTuitionKobo: ngnToKobo(150000),
    previouslyClearedKobo: ngnToKobo(75000),
    currentPaymentKobo: ngnToKobo(75000),
    alreadyCountedInVolume: false,
  })
  assert.equal(finalQual.isFullyPaidNow, true)
  assert.equal(finalQual.countsTowardMonthlyVolume, true)

  // Already counted enrolment does not double-count
  const duplicateCheck = determinePaymentQualification({
    totalTuitionKobo: ngnToKobo(150000),
    previouslyClearedKobo: ngnToKobo(150000),
    currentPaymentKobo: ngnToKobo(10000),
    alreadyCountedInVolume: true,
  })
  assert.equal(duplicateCheck.countsTowardMonthlyVolume, false)
})

test("Phase 5 Calendar Month Key: uses Africa/Lagos (WAT) timezone consistently", () => {
  // 2026-11-30 23:30 UTC is 2026-12-01 00:30 WAT
  const watBoundary = new Date("2026-11-30T23:30:00.000Z")
  assert.equal(getCalculationMonthKey(watBoundary), "2026-12")

  const midNov = new Date("2026-11-15T12:00:00.000Z")
  assert.equal(getCalculationMonthKey(midNov), "2026-11")
})

test("Phase 5 Group Discount & Venue Share: calculates on net discounted cleared tuition without Paystack fee deduction", () => {
  // 20+ learner Career Readiness cohort discounted from ₦150,000 to ₦120,000
  const clearedDiscountedKobo = ngnToKobo(120000)
  const referralKobo = calculateCommissionKobo(clearedDiscountedKobo, 10)
  const venueShareKobo = calculateCommissionKobo(clearedDiscountedKobo, 10)

  assert.equal(koboToNgnString(referralKobo), "12000.00")
  assert.equal(koboToNgnString(venueShareKobo), "12000.00")
  assert.equal(koboToNgnString(referralKobo + venueShareKobo), "24000.00")
})
