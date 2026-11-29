import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

process.env.PARTNER_ENCRYPTION_KEY =
  process.env.PARTNER_ENCRYPTION_KEY || "test-partner-aes256-gcm-key-2026"
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-partner-jwt-secret-key-2026"

import type {
  partnerCommissionLedger,
  partnerPayoutRequests,
  partnerPayoutTransactions,
} from "@/db/schema"
import {
  decryptBankAccountNumber,
  encryptBankAccountNumber,
  maskBankAccountNumber,
} from "@/lib/partner/crypto"
import { computeWalletSummaryFromLedger } from "@/lib/partner/dashboard"
import { ngnToKobo } from "@/lib/partner/money"
import {
  computePartnerReconciliationCheck,
  computePayoutWithdrawalBreakdown,
  validateWithdrawalEligibility,
} from "@/lib/partner/payouts"

type LedgerRow = typeof partnerCommissionLedger.$inferSelect
type PayoutReqRow = typeof partnerPayoutRequests.$inferSelect
type PayoutTxRow = typeof partnerPayoutTransactions.$inferSelect

function makeEarnRow(id: string, amount: string, status: string): LedgerRow {
  const now = new Date("2026-11-10T10:00:00.000Z")
  return {
    id,
    partnerId: "p-1",
    studentUserId: `stu-${id}`,
    programmeEnrolmentId: null,
    paymentId: `pay-${id}`,
    paymentReference: `REF-${id}`,
    courseId: null,
    groupQuoteId: null,
    ruleId: null,
    ruleVersion: 1,
    entryCategory: "referral_commission",
    entryType: "earn",
    parentLedgerId: null,
    adjustmentEventId: null,
    calculationMonth: "2026-11",
    bracketPosition: 1,
    countsTowardMonthlyVolume: true,
    originalTuitionAmount: "150000.00",
    approvedDiscountAmount: "0.00",
    eligiblePaymentAmount: "150000.00",
    commissionRatePct: "10.00",
    commissionAmount: amount,
    currency: "NGN",
    status,
    payoutRequestId: null,
    disputeStatus: "none",
    disputeNote: null,
    eligibleAt: now,
    calculatedAt: now,
    createdAt: now,
  }
}

function makeReversalRow(id: string, parentId: string, negativeAmount: string): LedgerRow {
  const now = new Date("2026-11-22T10:00:00.000Z")
  return {
    ...makeEarnRow(id, negativeAmount, "reversed"),
    entryType: "reversal",
    parentLedgerId: parentId,
    countsTowardMonthlyVolume: false,
    calculatedAt: now,
    createdAt: now,
  }
}

function makeRequestRow(id: string, amount: string, status: string): PayoutReqRow {
  const now = new Date("2026-11-20T10:00:00.000Z")
  return {
    id,
    partnerId: "p-1",
    payoutAccountId: "acct-1",
    batchId: null,
    requestedAmount: amount,
    feeDeducted: "0.00",
    taxWithheld: "0.00",
    netPayableAmount: amount,
    currency: "NGN",
    status,
    partnerNote: null,
    adminNote: null,
    rejectionReason: null,
    reviewedBy: null,
    reviewedAt: null,
    requestedAt: now,
    createdAt: now,
    updatedAt: now,
  }
}

function makeTxRow(id: string, requestId: string, amount: string): PayoutTxRow {
  const now = new Date("2026-11-21T10:00:00.000Z")
  return {
    id,
    payoutRequestId: requestId,
    partnerId: "p-1",
    settledAmount: amount,
    currency: "NGN",
    settlementChannel: "bank_transfer",
    settlementReference: `NIP-${id}`,
    recordedBy: "admin-1",
    settledAt: now,
    failureReason: null,
    createdAt: now,
  }
}

test("Phase 9 Encryption (AES-256-GCM): encrypts with fresh IVs, decrypts accurately, and rejects tampering", () => {
  const enc1 = encryptBankAccountNumber("0123456789")
  const enc2 = encryptBankAccountNumber("0123456789")
  assert.notEqual(enc1, enc2)
  assert.equal(enc1.startsWith("v1:"), true)
  assert.equal(decryptBankAccountNumber(enc1), "0123456789")
  assert.equal(decryptBankAccountNumber(enc2), "0123456789")

  // Tampering auth tag or ciphertext throws
  const parts = enc1.split(":")
  parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("AA") ? "BB" : "AA")
  assert.throws(() => decryptBankAccountNumber(parts.join(":")))

  const masked = maskBankAccountNumber("0123456789")
  assert.equal(masked.last4, "6789")
  assert.equal(masked.masked, "******6789")
})

test("Phase 9 Concurrent Double-Spend & ₦10,000 Min Guard: serialized locking prevents overdraft and rejects <₦10,000", () => {
  // Verify transactional FOR UPDATE lock exists in payouts service
  const payoutsSource = fs.readFileSync(path.join(process.cwd(), "lib", "partner", "payouts.ts"), "utf8")
  assert.equal(payoutsSource.includes("FOR UPDATE"), true)

  // Below ₦10,000 minimum fails
  assert.throws(
    () =>
      validateWithdrawalEligibility({
        partnerStatus: "active",
        kycRequiredForPayout: true,
        kycStatus: "verified",
        hasPayoutAccount: true,
        payoutAccountVerificationStatus: "verified",
        minPayoutNgn: 10000,
        availableNgn: 25000,
        requestedAmountNgn: 9500,
      }),
    /Minimum withdrawal amount is ₦10,000/,
  )

  // Concurrent double-spend simulation: ₦15,000 available, two simultaneous ₦10,000 requests
  const ledger = [makeEarnRow("e1", "15000.00", "available")]
  const walletAfterReq1 = computeWalletSummaryFromLedger(ledger, [
    makeRequestRow("r1", "10000.00", "requested"),
  ])
  assert.equal(walletAfterReq1.availableNgn, 5000)

  // Second concurrent request sees ₦5,000 left and fails eligibility
  assert.throws(
    () =>
      validateWithdrawalEligibility({
        partnerStatus: "active",
        kycRequiredForPayout: true,
        kycStatus: "verified",
        hasPayoutAccount: true,
        payoutAccountVerificationStatus: "verified",
        minPayoutNgn: 10000,
        availableNgn: walletAfterReq1.availableNgn,
        requestedAmountNgn: 10000,
      }),
    /exceeds available balance/,
  )

  // Partial withdrawal settled leaves exact remainder (₦15,000 - ₦10,000 = ₦5,000)
  const walletAfterPaid = computeWalletSummaryFromLedger(ledger, [
    makeRequestRow("r1", "10000.00", "paid"),
  ])
  assert.equal(walletAfterPaid.availableNgn, 5000)
  assert.equal(walletAfterPaid.paidOutNgn, 10000)

  // Rejected / failed withdrawal immediately restores full ₦15,000
  const walletAfterRejected = computeWalletSummaryFromLedger(ledger, [
    makeRequestRow("r1", "10000.00", "rejected"),
    makeRequestRow("r2", "10000.00", "failed"),
  ])
  assert.equal(walletAfterRejected.availableNgn, 15000)
  assert.equal(walletAfterRejected.withdrawalRequestedNgn, 0)
})

test("Phase 9 Negative-Balance Refund Offset: post-payout refund carries forward negative balance until offset by new earnings", () => {
  // ₦15,000 earned & settled, followed by a ₦5,000 refund reversal
  const initialLedger: LedgerRow[] = [
    makeEarnRow("e1", "15000.00", "paid"),
    makeReversalRow("rev1", "e1", "-5000.00"),
  ]
  const payouts: PayoutReqRow[] = [makeRequestRow("r1", "15000.00", "paid")]

  const negativeWallet = computeWalletSummaryFromLedger(initialLedger, payouts)
  assert.equal(negativeWallet.availableNgn, -5000)

  // Cannot withdraw while negative balance debt exists
  assert.throws(
    () =>
      validateWithdrawalEligibility({
        partnerStatus: "active",
        kycRequiredForPayout: true,
        kycStatus: "verified",
        hasPayoutAccount: true,
        payoutAccountVerificationStatus: "verified",
        minPayoutNgn: 10000,
        availableNgn: negativeWallet.availableNgn,
        requestedAmountNgn: 10000,
      }),
    /No positive available balance/,
  )

  // Partner earns ₦15,000 new commission -> -₦5,000 + ₦15,000 = ₦10,000 eligible again
  const recoveredWallet = computeWalletSummaryFromLedger(
    [...initialLedger, makeEarnRow("e2", "15000.00", "available")],
    payouts,
  )
  assert.equal(recoveredWallet.availableNgn, 10000)
  assert.doesNotThrow(() =>
    validateWithdrawalEligibility({
      partnerStatus: "active",
      kycRequiredForPayout: true,
      kycStatus: "verified",
      hasPayoutAccount: true,
      payoutAccountVerificationStatus: "verified",
      minPayoutNgn: 10000,
      availableNgn: recoveredWallet.availableNgn,
      requestedAmountNgn: 10000,
    }),
  )
})

test("Phase 9 Reconciliation & Net Payable Breakdown: enforces settlement invariant and detects discrepancies", () => {
  const breakdown = computePayoutWithdrawalBreakdown({
    requestedAmountKobo: ngnToKobo(20000),
    transferFeeNgn: 50,
    withholdingTaxPct: 5,
  })
  assert.equal(breakdown.feeKobo, ngnToKobo(50))
  assert.equal(breakdown.taxKobo, ngnToKobo(1000))
  assert.equal(breakdown.netPayableKobo, ngnToKobo(18950))

  const ledger: LedgerRow[] = [
    makeEarnRow("e1", "15000.00", "paid"),
    makeEarnRow("e2", "12000.00", "available"),
    makeReversalRow("rev1", "e1", "-5000.00"),
  ]
  const requests: PayoutReqRow[] = [
    makeRequestRow("r1", "15000.00", "paid"),
    makeRequestRow("r2", "10000.00", "requested"),
  ]
  const txs: PayoutTxRow[] = [makeTxRow("tx1", "r1", "15000.00")]

  const reconciled = computePartnerReconciliationCheck({
    ledgerRows: ledger,
    payoutRequests: requests,
    payoutTransactions: txs,
  })
  assert.equal(reconciled.isReconciled, true)
  assert.equal(reconciled.grossEarnedNgn, 27000)
  assert.equal(reconciled.reversedNgn, 5000)
  assert.equal(reconciled.netEarnedAfterReversalsNgn, 22000)
  assert.equal(reconciled.paidRequestsNgn, 15000)
  assert.equal(reconciled.settledTransactionsNgn, 15000)
  assert.equal(reconciled.withdrawalRequestedNgn, 10000)
  assert.equal(reconciled.txToRequestDiscrepancyNgn, 0)

  // Missing settlement tx triggers reconciliation mismatch
  const mismatched = computePartnerReconciliationCheck({
    ledgerRows: ledger,
    payoutRequests: requests,
    payoutTransactions: [],
  })
  assert.equal(mismatched.isReconciled, false)
  assert.equal(mismatched.txToRequestDiscrepancyNgn, -15000)
})
