import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-partner-jwt-secret-key-2026"
process.env.PARTNER_ENCRYPTION_KEY =
  process.env.PARTNER_ENCRYPTION_KEY || "test-partner-aes256-gcm-key-2026"

import type { partnerCommissionLedger, partnerPayoutRequests, partnerPayoutTransactions } from "@/db/schema"
import { assertPartnerAdminMutationAccess, assertPartnerFinanceReadAccess, sanitizeCsvCell } from "@/lib/partner/admin"
import { evaluateSelfReferral } from "@/lib/partner/attribution"
import {
  createReferralCookiePayload,
  signReferralCookieValue,
  verifyReferralCookieValue,
} from "@/lib/partner/attribution-cookie"
import { buildMonthlyBracketReport } from "@/lib/partner/brackets"
import {
  determinePaymentQualification,
  getCalculationMonthKey,
  resolveMarginalBracketForNextStudent,
  simulateMonthlyMarginalBrackets,
} from "@/lib/partner/commission-engine"
import { decryptBankAccountNumber, encryptBankAccountNumber } from "@/lib/partner/crypto"
import { computeWalletSummaryFromLedger, toPrivacySafeStudentName, toPrivacySafeStudentRef } from "@/lib/partner/dashboard"
import { calculateCommissionKobo, koboToNgnNumber, koboToNgnString, ngnToKobo } from "@/lib/partner/money"
import { computePartnerReconciliationCheck, validateWithdrawalEligibility } from "@/lib/partner/payouts"
import { generateCandidatePartnerCode } from "@/lib/partner/provisioning"
import { updatePartnerSystemSettings } from "@/lib/partner/settings"
import { partnerApplicationSchema } from "@/lib/partner/validation"
import { studentRegisterSchema } from "@/lib/validation"
import { isCandidateTestStudent, parseCleanupCliArgs } from "../../scripts/cleanup-test-students"

type LedgerRow = typeof partnerCommissionLedger.$inferSelect
type ReqRow = typeof partnerPayoutRequests.$inferSelect
type TxRow = typeof partnerPayoutTransactions.$inferSelect

function makeLedger(overrides: Partial<LedgerRow>): LedgerRow {
  const now = new Date("2026-11-15T12:00:00.000Z")
  return {
    id: overrides.id ?? "led-1",
    partnerId: overrides.partnerId ?? "partner-1",
    studentUserId: overrides.studentUserId ?? "stu-1",
    programmeEnrolmentId: overrides.programmeEnrolmentId ?? null,
    paymentId: overrides.paymentId ?? "pay-1",
    paymentReference: overrides.paymentReference ?? "PAY-REF-1",
    courseId: overrides.courseId ?? null,
    groupQuoteId: overrides.groupQuoteId ?? null,
    ruleId: overrides.ruleId ?? null,
    ruleVersion: overrides.ruleVersion ?? 1,
    entryCategory: overrides.entryCategory ?? "referral_commission",
    entryType: overrides.entryType ?? "earn",
    parentLedgerId: overrides.parentLedgerId ?? null,
    adjustmentEventId: overrides.adjustmentEventId ?? null,
    calculationMonth: overrides.calculationMonth ?? "2026-11",
    bracketPosition: overrides.bracketPosition !== undefined ? overrides.bracketPosition : 1,
    countsTowardMonthlyVolume: overrides.countsTowardMonthlyVolume ?? true,
    originalTuitionAmount: overrides.originalTuitionAmount ?? "150000.00",
    approvedDiscountAmount: overrides.approvedDiscountAmount ?? "0.00",
    eligiblePaymentAmount: overrides.eligiblePaymentAmount ?? "150000.00",
    commissionRatePct: overrides.commissionRatePct ?? "10.00",
    commissionAmount: overrides.commissionAmount ?? "15000.00",
    currency: "NGN",
    status: overrides.status ?? "available",
    payoutRequestId: overrides.payoutRequestId ?? null,
    disputeStatus: overrides.disputeStatus ?? "none",
    disputeNote: overrides.disputeNote ?? null,
    eligibleAt: overrides.eligibleAt ?? now,
    calculatedAt: overrides.calculatedAt ?? now,
    createdAt: overrides.createdAt ?? now,
  }
}

test("Phase 10 E2E Journey (D1–D12): application -> attribution -> 50%+50% instalment + venue -> brackets -> payout & reconciliation", () => {
  // 1. Valid partner application + unambiguous partner code
  const appParsed = partnerApplicationSchema.parse({
    applicantName: "Chinedu Okonkwo",
    email: "chinedu@hub.ng",
    phone: "+2348012345678",
    entityType: "organisation",
    organisationName: "Enugu Digital Hub",
    partnerCategory: "venue_community_hub",
    requestedModels: ["referral", "venue"],
    city: "Enugu",
    state: "Enugu State",
    audienceDescription: "Tech undergraduates, NYSC members, and career switchers in Enugu.",
    marketingChannels: ["Physical Hub Events", "WhatsApp Communities & Status"],
    reason: "Provide hybrid study workspace and connect local talent to SkillUp Career Readiness.",
    venueDetails: {
      venueAddress: "14 Independence Layout, Enugu",
      seatingCapacity: 40,
      hasPowerBackup: true,
      hasReliableInternet: true,
    },
    termsAccepted: true,
  })
  assert.equal(appParsed.entityType, "organisation")
  const partnerCode = generateCandidatePartnerCode()
  assert.match(partnerCode, /^SKP-[A-Z0-9]{6}$/)

  // 2. Referral click signed 60-day cookie + registration DTO
  const cookieVal = signReferralCookieValue(
    createReferralCookiePayload({
      partnerId: "partner-1",
      referralLinkId: "link-1",
      referralCode: partnerCode,
      clickId: "click-1",
    }),
  )
  const verifiedCookie = verifyReferralCookieValue(cookieVal)
  assert.ok(verifiedCookie)
  assert.equal(verifiedCookie.partnerId, "partner-1")

  const regParsed = studentRegisterSchema.safeParse({
    name: "Ngozi Blessing Adeyemi",
    email: "ngozi.student@example.com",
    password: "Password123!",
    confirmPassword: "Password123!",
    phone: "+2348099887766",
    refCode: partnerCode,
    acceptTerms: true,
  })
  assert.equal(regParsed.success, true)

  // 3. Non-self-referral check passes
  const selfCheck = evaluateSelfReferral({
    partnerUserId: "u-partner-1",
    partnerEmail: "chinedu@hub.ng",
    partnerPhone: "+2348012345678",
    studentUserId: "u-stu-1",
    studentEmail: "ngozi.student@example.com",
    studentPhone: "+2348099887766",
  })
  assert.equal(selfCheck.isSelfReferral, false)

  // 4. Career Readiness ₦150,000 50% deposit (count=0) + 50% balance (count=+1) + Venue 10% share
  const depQual = determinePaymentQualification({
    totalTuitionKobo: ngnToKobo(150000),
    previouslyClearedKobo: 0,
    currentPaymentKobo: ngnToKobo(75000),
    alreadyCountedInVolume: false,
  })
  assert.equal(depQual.countsTowardMonthlyVolume, false)
  const depCommKobo = calculateCommissionKobo(ngnToKobo(75000), resolveMarginalBracketForNextStudent(0).ratePct)
  assert.equal(koboToNgnString(depCommKobo), "7500.00")

  const balQual = determinePaymentQualification({
    totalTuitionKobo: ngnToKobo(150000),
    previouslyClearedKobo: ngnToKobo(75000),
    currentPaymentKobo: ngnToKobo(75000),
    alreadyCountedInVolume: false,
  })
  assert.equal(balQual.countsTowardMonthlyVolume, true)

  const ledger: LedgerRow[] = [
    makeLedger({
      id: "led-dep",
      studentUserId: "u-stu-1",
      countsTowardMonthlyVolume: false,
      bracketPosition: null,
      eligiblePaymentAmount: "75000.00",
      commissionRatePct: "10.00",
      commissionAmount: "7500.00",
      status: "available",
    }),
    makeLedger({
      id: "led-bal",
      studentUserId: "u-stu-1",
      countsTowardMonthlyVolume: true,
      bracketPosition: 1,
      eligiblePaymentAmount: "75000.00",
      commissionRatePct: "10.00",
      commissionAmount: "7500.00",
      status: "available",
    }),
    makeLedger({
      id: "led-venue",
      studentUserId: "u-stu-1",
      entryCategory: "venue_share",
      countsTowardMonthlyVolume: false,
      bracketPosition: null,
      eligiblePaymentAmount: "150000.00",
      commissionRatePct: "10.00",
      commissionAmount: "15000.00",
      status: "available",
    }),
  ]

  // 5. Privacy-safe DTO + Bracket report + 35-student simulation
  assert.equal(toPrivacySafeStudentName("Ngozi Blessing Adeyemi"), "Ngozi A.")
  assert.equal(toPrivacySafeStudentRef("u-stu-1").startsWith("STU-"), true)
  const report = buildMonthlyBracketReport({
    partnershipModel: "venue",
    ledgerRows: ledger,
    partiallyPaidAwaitingCompletionCount: 0,
    currentMonth: "2026-11",
  })
  assert.equal(report.qualifyingStudentsThisMonth, 1)
  assert.equal(report.venueShare.currentMonthVenueCommissionNgn, 15000)
  assert.equal(simulateMonthlyMarginalBrackets(Array.from({ length: 25 }, () => 50000)).totalCommissionNgn, 143750)

  // 6. Bank encryption + Payout request + Settlement + Reconciliation invariant
  const encryptedAcct = encryptBankAccountNumber("0123456789")
  assert.equal(decryptBankAccountNumber(encryptedAcct), "0123456789")

  const wallet = computeWalletSummaryFromLedger(ledger, [])
  assert.equal(wallet.availableNgn, 30000)
  assert.doesNotThrow(() =>
    validateWithdrawalEligibility({
      partnerStatus: "active",
      kycRequiredForPayout: true,
      kycStatus: "verified",
      hasPayoutAccount: true,
      payoutAccountVerificationStatus: "verified",
      minPayoutNgn: 10000,
      availableNgn: wallet.availableNgn,
      requestedAmountNgn: 30000,
    }),
  )

  const settledReq: ReqRow = {
    id: "req-1",
    partnerId: "partner-1",
    payoutAccountId: "acct-1",
    batchId: "BATCH-2026-11",
    requestedAmount: "30000.00",
    feeDeducted: "0.00",
    taxWithheld: "0.00",
    netPayableAmount: "30000.00",
    currency: "NGN",
    status: "paid",
    partnerNote: null,
    adminNote: null,
    rejectionReason: null,
    reviewedBy: "admin-1",
    reviewedAt: new Date("2026-11-28T00:00:00Z"),
    requestedAt: new Date("2026-11-27T00:00:00Z"),
    createdAt: new Date("2026-11-27T00:00:00Z"),
    updatedAt: new Date("2026-11-28T00:00:00Z"),
  }
  const settledTx: TxRow = {
    id: "tx-1",
    payoutRequestId: "req-1",
    partnerId: "partner-1",
    settledAmount: "30000.00",
    currency: "NGN",
    settlementChannel: "bank_transfer",
    settlementReference: "NIP-E2E-2026-001",
    recordedBy: "admin-1",
    settledAt: new Date("2026-11-28T00:00:00Z"),
    failureReason: null,
    createdAt: new Date("2026-11-28T00:00:00Z"),
  }

  const recon = computePartnerReconciliationCheck({
    ledgerRows: ledger,
    payoutRequests: [settledReq],
    payoutTransactions: [settledTx],
  })
  assert.equal(recon.isReconciled, true)
  assert.equal(recon.availableNgn, 0)
  assert.equal(koboToNgnNumber(ngnToKobo(recon.settledTransactionsNgn)), 30000)
})

test("Phase 10 Security & Pre-Launch Cleanup Controls (D7): enforces cleanup safeguards and route inventory", async () => {
  // 1. Cleanup CLI refuses execution without explicit dual confirmation flags
  const dryDefault = parseCleanupCliArgs([])
  assert.equal(dryDefault.execute, false)
  const partialConfirm = parseCleanupCliArgs(["--execute", "--confirm-cleanup=YES"])
  assert.equal(partialConfirm.backupSnapshotConfirmed, false)
  const fullConfirm = parseCleanupCliArgs([
    "--execute",
    "--confirm-cleanup=YES",
    "--backup-snapshot-confirmed=YES",
    "--allowlist-email=qa@custom.org",
  ])
  assert.equal(fullConfirm.execute, true)
  assert.equal(fullConfirm.confirmCleanup, true)
  assert.equal(fullConfirm.backupSnapshotConfirmed, true)

  // 2. Non-student roles & real Paystack-settled accounts are strictly protected from cleanup
  assert.equal(
    isCandidateTestStudent({ role: "admin", email: "test@example.com", hasLiveNonTestPaystackPayment: false }),
    false,
  )
  assert.equal(
    isCandidateTestStudent({ role: "partner", email: "test@example.com", hasLiveNonTestPaystackPayment: false }),
    false,
  )
  assert.equal(
    isCandidateTestStudent({ role: "student", email: "test@example.com", hasLiveNonTestPaystackPayment: true }),
    false,
  )
  assert.equal(
    isCandidateTestStudent({ role: "student", email: "real.learner@gmail.com", hasLiveNonTestPaystackPayment: false }),
    false,
  )
  assert.equal(
    isCandidateTestStudent({ role: "student", email: "qa-test-01@example.com", hasLiveNonTestPaystackPayment: false }),
    true,
  )

  // 3. Negative security controls: CSV injection, cookie tamper, R1 separation, D11 setting lock
  assert.equal(sanitizeCsvCell("=1+1"), `"'=1+1"`)
  assert.equal(verifyReferralCookieValue("tampered.cookie"), null)
  assert.throws(() => assertPartnerAdminMutationAccess({ id: "fin-1", role: "finance" }))
  assert.doesNotThrow(() => assertPartnerFinanceReadAccess({ id: "fin-1", role: "finance" }))
  const s = await updatePartnerSystemSettings({ subAffiliateEnabled: false })
  assert.equal(s.subAffiliateEnabled, false)
  assert.match(getCalculationMonthKey(new Date("2026-11-15T12:00:00Z")), /^\d{4}-\d{2}$/)

  // 4. Production route presence check across all Partner, Admin & Finance modules
  const expectedFiles = [
    "app/(public)/partners/page.tsx",
    "app/(public)/partners/apply/page.tsx",
    "app/partner/layout.tsx",
    "app/partner/page.tsx",
    "app/partner/onboarding/page.tsx",
    "app/partner/links/page.tsx",
    "app/partner/students/page.tsx",
    "app/partner/earnings/page.tsx",
    "app/partner/brackets/page.tsx",
    "app/partner/payouts/page.tsx",
    "app/partner/resources/page.tsx",
    "app/admin/partners/page.tsx",
    "app/admin/partners/applications/page.tsx",
    "app/admin/partners/payouts/page.tsx",
    "app/finance/partners/page.tsx",
    "scripts/cleanup-test-students.ts",
  ]
  for (const relPath of expectedFiles) {
    assert.equal(fs.existsSync(path.join(process.cwd(), relPath)), true, `Missing route file: ${relPath}`)
  }
})
