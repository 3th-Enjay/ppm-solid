/**
 * SkillUp Digitech Academy — Partner Payouts, Batch Preparation & Reconciliation Engine
 *
 * Enforces D8, D9, R1, and concurrency invariants:
 * - Minimum ₦10,000 payout (configurable)
 * - Row-level `SELECT ... FOR UPDATE` on `partner_profiles` to prevent concurrent double-spend
 * - Encrypted bank account storage via AES-256-GCM (`lib/partner/crypto.ts`)
 * - Rejected/failed payouts immediately release in-flight balance back to partner wallet
 * - Full financial reconciliation invariant across earned, reversed, in-flight, and settled payouts
 */

import crypto from "node:crypto"
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm"
import { getDrizzleDb } from "@/db/client"
import {
  partnerCommissionLedger,
  partnerOnboardingProgress,
  partnerOnboardingSteps,
  partnerPayoutAccounts,
  partnerPayoutRequests,
  partnerPayoutTransactions,
  partnerProfiles,
  users,
} from "@/db/schema"
import { recordPartnerAuditLog } from "./audit"
import { encryptBankAccountNumber, decryptBankAccountNumber, maskBankAccountNumber } from "./crypto"
import { computeWalletSummaryFromLedger } from "./dashboard"
import { koboToNgnNumber, koboToNgnString, ngnToKobo } from "./money"
import { PartnerWorkflowError } from "./provisioning"
import { getPartnerSystemSettings } from "./settings"

export function computePayoutWithdrawalBreakdown(params: {
  requestedAmountKobo: number
  transferFeeNgn: number
  withholdingTaxPct: number
}) {
  const requestedKobo = Math.max(0, Math.round(params.requestedAmountKobo))
  const feeKobo = Math.max(0, ngnToKobo(params.transferFeeNgn))
  const taxKobo = Math.max(0, Math.round((requestedKobo * params.withholdingTaxPct) / 100))
  const netPayableKobo = requestedKobo - feeKobo - taxKobo

  if (netPayableKobo <= 0) {
    throw new PartnerWorkflowError(
      "Requested payout amount must exceed transfer fee and withholding deductions.",
      400,
    )
  }

  return {
    requestedKobo,
    feeKobo,
    taxKobo,
    netPayableKobo,
  }
}

export function validateWithdrawalEligibility(params: {
  partnerStatus: string
  kycRequiredForPayout: boolean
  kycStatus: string
  hasPayoutAccount: boolean
  payoutAccountVerificationStatus?: string
  minPayoutNgn: number
  availableNgn: number
  requestedAmountNgn: number
}) {
  if (params.partnerStatus !== "active") {
    throw new PartnerWorkflowError(
      "Partner account must be active (not onboarding or suspended) to request payouts.",
      403,
    )
  }
  if (params.kycRequiredForPayout && params.kycStatus !== "verified") {
    throw new PartnerWorkflowError(
      "Partner KYC must be verified before requesting a withdrawal.",
      400,
    )
  }
  if (!params.hasPayoutAccount) {
    throw new PartnerWorkflowError(
      "Add a bank payout account before submitting a withdrawal request.",
      400,
    )
  }
  if (params.payoutAccountVerificationStatus !== "verified") {
    throw new PartnerWorkflowError(
      "Your nominated bank payout account must be verified by Finance/Admin before withdrawals.",
      400,
    )
  }
  if (!Number.isFinite(params.requestedAmountNgn) || params.requestedAmountNgn < params.minPayoutNgn) {
    throw new PartnerWorkflowError(
      `Minimum withdrawal amount is ₦${params.minPayoutNgn.toLocaleString("en-NG")}.`,
      400,
    )
  }

  const reqKobo = ngnToKobo(params.requestedAmountNgn)
  const availKobo = ngnToKobo(params.availableNgn)
  if (availKobo <= 0) {
    throw new PartnerWorkflowError(
      "No positive available balance is currently eligible for withdrawal.",
      400,
    )
  }
  if (reqKobo > availKobo) {
    throw new PartnerWorkflowError(
      `Requested ₦${params.requestedAmountNgn.toLocaleString("en-NG")} exceeds available balance of ₦${params.availableNgn.toLocaleString("en-NG")}.`,
      400,
    )
  }
}

export function computePartnerReconciliationCheck(params: {
  ledgerRows: Array<typeof partnerCommissionLedger.$inferSelect>
  payoutRequests: Array<typeof partnerPayoutRequests.$inferSelect>
  payoutTransactions: Array<typeof partnerPayoutTransactions.$inferSelect>
}) {
  const wallet = computeWalletSummaryFromLedger(params.ledgerRows, params.payoutRequests)

  let grossEarnedKobo = 0
  let reversedKobo = 0
  let rejectedEarnKobo = 0
  let ledgerMarkedPaidKobo = 0

  for (const row of params.ledgerRows) {
    const kobo = ngnToKobo(row.commissionAmount)
    if (row.entryType === "earn") {
      grossEarnedKobo += kobo
      if (row.status === "rejected" || row.status === "reversed") {
        rejectedEarnKobo += kobo
      } else if (row.status === "paid") {
        ledgerMarkedPaidKobo += kobo
      }
    } else if (row.entryType === "reversal") {
      reversedKobo += Math.abs(kobo)
    }
  }

  const settledTxKobo = params.payoutTransactions
    .filter((tx) => !tx.failureReason)
    .reduce((sum, tx) => sum + ngnToKobo(tx.settledAmount), 0)

  const paidRequestsKobo = params.payoutRequests
    .filter((r) => r.status === "paid")
    .reduce((sum, r) => sum + ngnToKobo(r.requestedAmount), 0)

  // Every paid request must match recorded settlement transaction total
  const txToRequestDiffKobo = settledTxKobo - paidRequestsKobo
  const negativeDebtKobo = wallet.availableNgn < 0 ? Math.abs(ngnToKobo(wallet.availableNgn)) : 0

  return {
    isReconciled: txToRequestDiffKobo === 0,
    grossEarnedNgn: koboToNgnNumber(grossEarnedKobo),
    reversedNgn: koboToNgnNumber(reversedKobo),
    netEarnedAfterReversalsNgn: koboToNgnNumber(grossEarnedKobo - reversedKobo),
    pendingNgn: wallet.pendingNgn,
    availableNgn: wallet.availableNgn,
    withdrawalRequestedNgn: wallet.withdrawalRequestedNgn,
    paidRequestsNgn: koboToNgnNumber(paidRequestsKobo),
    settledTransactionsNgn: koboToNgnNumber(settledTxKobo),
    ledgerMarkedPaidNgn: koboToNgnNumber(ledgerMarkedPaidKobo),
    unpaidOrRejectedEarnNgn: koboToNgnNumber(rejectedEarnKobo),
    negativeCarryForwardDebtNgn: koboToNgnNumber(negativeDebtKobo),
    txToRequestDiscrepancyNgn: koboToNgnNumber(txToRequestDiffKobo),
  }
}

export async function upsertPartnerPayoutAccount(params: {
  userId: string
  bankName: string
  bankCode: string
  accountName: string
  accountNumber: string
}) {
  const db = getDrizzleDb()
  const [profile] = await db
    .select()
    .from(partnerProfiles)
    .where(eq(partnerProfiles.userId, params.userId))
    .limit(1)

  if (!profile) {
    throw new PartnerWorkflowError("Partner profile not found", 404)
  }

  const cleanedNumber = params.accountNumber.replace(/\D/g, "")
  if (cleanedNumber.length < 10 || cleanedNumber.length > 12) {
    throw new PartnerWorkflowError("Enter a valid 10-digit NUBAN bank account number", 400)
  }

  const encrypted = encryptBankAccountNumber(cleanedNumber)
  const { last4, masked } = maskBankAccountNumber(cleanedNumber)
  const now = new Date()

  // Demote previous primary accounts cleanly inside transaction
  const saved = await db.transaction(async (tx) => {
    await tx
      .update(partnerPayoutAccounts)
      .set({ isPrimary: false, updatedAt: now })
      .where(eq(partnerPayoutAccounts.partnerId, profile.id))

    const [created] = await tx
      .insert(partnerPayoutAccounts)
      .values({
        partnerId: profile.id,
        bankName: params.bankName.trim(),
        bankCode: params.bankCode.trim(),
        accountName: params.accountName.trim(),
        accountNumberEncrypted: encrypted,
        accountNumberLast4: last4,
        isPrimary: true,
        verificationStatus: "pending",
      })
      .returning()

    const [bankStep] = await tx
      .select()
      .from(partnerOnboardingSteps)
      .where(eq(partnerOnboardingSteps.stepKey, "payout_bank_setup"))
      .limit(1)

    if (bankStep) {
      await tx
        .insert(partnerOnboardingProgress)
        .values({ partnerId: profile.id, stepId: bankStep.id })
        .onConflictDoNothing()
    }

    await recordPartnerAuditLog(
      {
        actorId: params.userId,
        actorRole: "partner",
        partnerId: profile.id,
        action: "partner_payout_account_saved",
        entityType: "partner_payout_account",
        entityId: created.id,
        afterState: { bankName: created.bankName, accountNumberLast4: last4, verificationStatus: "pending" },
      },
      tx,
    )

    return created
  })

  return {
    id: saved.id,
    bankName: saved.bankName,
    bankCode: saved.bankCode,
    accountName: saved.accountName,
    accountNumberLast4: saved.accountNumberLast4,
    maskedAccountNumber: masked,
    verificationStatus: saved.verificationStatus,
    isPrimary: saved.isPrimary,
  }
}

export async function getPartnerPayoutPortalData(userId: string) {
  const db = getDrizzleDb()
  const settings = await getPartnerSystemSettings()

  const [profile] = await db
    .select()
    .from(partnerProfiles)
    .where(eq(partnerProfiles.userId, userId))
    .limit(1)

  if (!profile) {
    throw new PartnerWorkflowError("Partner profile not found", 404)
  }

  const [ledgerRows, accounts, requests, transactions] = await Promise.all([
    db
      .select()
      .from(partnerCommissionLedger)
      .where(eq(partnerCommissionLedger.partnerId, profile.id)),
    db
      .select()
      .from(partnerPayoutAccounts)
      .where(eq(partnerPayoutAccounts.partnerId, profile.id))
      .orderBy(desc(partnerPayoutAccounts.createdAt)),
    db
      .select()
      .from(partnerPayoutRequests)
      .where(eq(partnerPayoutRequests.partnerId, profile.id))
      .orderBy(desc(partnerPayoutRequests.requestedAt)),
    db
      .select()
      .from(partnerPayoutTransactions)
      .where(eq(partnerPayoutTransactions.partnerId, profile.id))
      .orderBy(desc(partnerPayoutTransactions.settledAt)),
  ])

  const wallet = computeWalletSummaryFromLedger(ledgerRows, requests)
  const primaryAccount = accounts.find((a) => a.isPrimary) || accounts[0] || null

  return {
    wallet,
    settings: {
      minPayoutNgn: settings.minPayoutNgn,
      kycRequiredForPayout: settings.kycRequiredForPayout,
      scheduledMonthlyBatchDay: settings.scheduledMonthlyBatchDay,
      transferFeeNgn: settings.transferFeeNgn,
      withholdingTaxPct: settings.withholdingTaxPct,
    },
    partnerStatus: profile.status,
    kycStatus: profile.kycStatus,
    payoutAccount: primaryAccount
      ? {
          id: primaryAccount.id,
          bankName: primaryAccount.bankName,
          bankCode: primaryAccount.bankCode,
          accountName: primaryAccount.accountName,
          accountNumberLast4: primaryAccount.accountNumberLast4,
          maskedAccountNumber: `******${primaryAccount.accountNumberLast4}`,
          verificationStatus: primaryAccount.verificationStatus,
        }
      : null,
    requests: requests.map((r) => ({
      id: r.id,
      batchId: r.batchId,
      requestedAmountNgn: koboToNgnNumber(ngnToKobo(r.requestedAmount)),
      feeDeductedNgn: koboToNgnNumber(ngnToKobo(r.feeDeducted)),
      taxWithheldNgn: koboToNgnNumber(ngnToKobo(r.taxWithheld)),
      netPayableAmountNgn: koboToNgnNumber(ngnToKobo(r.netPayableAmount)),
      status: r.status,
      partnerNote: r.partnerNote,
      rejectionReason: r.rejectionReason,
      requestedAt: r.requestedAt,
      reviewedAt: r.reviewedAt,
    })),
    transactions: transactions.map((t) => ({
      id: t.id,
      payoutRequestId: t.payoutRequestId,
      settledAmountNgn: koboToNgnNumber(ngnToKobo(t.settledAmount)),
      settlementChannel: t.settlementChannel,
      settlementReference: t.settlementReference,
      settledAt: t.settledAt,
    })),
  }
}

export async function submitPartnerWithdrawalRequest(params: {
  userId: string
  requestedAmountNgn: number
  partnerNote?: string
}) {
  const db = getDrizzleDb()
  const settings = await getPartnerSystemSettings()

  return db.transaction(async (tx) => {
    // Serialize concurrent withdrawal requests per partner with row-level lock
    const lockRes = await tx.execute(
      sql`SELECT id, status, kyc_status FROM partner_profiles WHERE user_id = ${params.userId} FOR UPDATE`,
    )
    const lockedProfile = lockRes.rows[0] as { id: string; status: string; kyc_status: string } | undefined
    if (!lockedProfile) {
      throw new PartnerWorkflowError("Partner profile not found", 404)
    }

    const [primaryAccount] = await tx
      .select()
      .from(partnerPayoutAccounts)
      .where(and(eq(partnerPayoutAccounts.partnerId, lockedProfile.id), eq(partnerPayoutAccounts.isPrimary, true)))
      .limit(1)

    const [ledgerRows, existingRequests] = await Promise.all([
      tx
        .select()
        .from(partnerCommissionLedger)
        .where(eq(partnerCommissionLedger.partnerId, lockedProfile.id)),
      tx
        .select()
        .from(partnerPayoutRequests)
        .where(eq(partnerPayoutRequests.partnerId, lockedProfile.id)),
    ])

    const wallet = computeWalletSummaryFromLedger(ledgerRows, existingRequests)

    validateWithdrawalEligibility({
      partnerStatus: lockedProfile.status,
      kycRequiredForPayout: settings.kycRequiredForPayout,
      kycStatus: lockedProfile.kyc_status,
      hasPayoutAccount: Boolean(primaryAccount),
      payoutAccountVerificationStatus: primaryAccount?.verificationStatus,
      minPayoutNgn: settings.minPayoutNgn,
      availableNgn: wallet.availableNgn,
      requestedAmountNgn: params.requestedAmountNgn,
    })

    const breakdown = computePayoutWithdrawalBreakdown({
      requestedAmountKobo: ngnToKobo(params.requestedAmountNgn),
      transferFeeNgn: settings.transferFeeNgn,
      withholdingTaxPct: settings.withholdingTaxPct,
    })

    const [created] = await tx
      .insert(partnerPayoutRequests)
      .values({
        partnerId: lockedProfile.id,
        payoutAccountId: primaryAccount!.id,
        requestedAmount: koboToNgnString(breakdown.requestedKobo),
        feeDeducted: koboToNgnString(breakdown.feeKobo),
        taxWithheld: koboToNgnString(breakdown.taxKobo),
        netPayableAmount: koboToNgnString(breakdown.netPayableKobo),
        currency: "NGN",
        status: "requested",
        partnerNote: params.partnerNote?.trim() || null,
      })
      .returning()

    await recordPartnerAuditLog(
      {
        actorId: params.userId,
        actorRole: "partner",
        partnerId: lockedProfile.id,
        action: "partner_payout_requested",
        entityType: "partner_payout_request",
        entityId: created.id,
        afterState: {
          requestedAmount: created.requestedAmount,
          netPayableAmount: created.netPayableAmount,
          status: created.status,
        },
      },
      tx,
    )

    return created
  })
}

export async function getAdminPayoutsWorkspaceData() {
  const db = getDrizzleDb()
  const settings = await getPartnerSystemSettings()

  const [profiles, allUsers, accounts, requests, transactions, ledgerRows] = await Promise.all([
    db.select().from(partnerProfiles),
    db.select({ id: users.id, name: users.name, email: users.email }).from(users),
    db.select().from(partnerPayoutAccounts).orderBy(desc(partnerPayoutAccounts.createdAt)),
    db.select().from(partnerPayoutRequests).orderBy(desc(partnerPayoutRequests.requestedAt)),
    db.select().from(partnerPayoutTransactions).orderBy(desc(partnerPayoutTransactions.settledAt)),
    db.select().from(partnerCommissionLedger),
  ])

  const partnerMap = new Map(profiles.map((p) => [p.id, p]))
  const userMap = new Map(allUsers.map((u) => [u.id, u]))
  const accountMap = new Map(accounts.map((a) => [a.id, a]))
  const txMap = new Map(transactions.map((t) => [t.payoutRequestId, t]))

  const reconciliation = computePartnerReconciliationCheck({
    ledgerRows,
    payoutRequests: requests,
    payoutTransactions: transactions,
  })

  return {
    settings,
    reconciliation,
    payoutAccounts: accounts.map((a) => {
      const p = partnerMap.get(a.partnerId)
      const u = p ? userMap.get(p.userId) : null
      let decryptedAccountNumber = `******${a.accountNumberLast4}`
      try {
        decryptedAccountNumber = decryptBankAccountNumber(a.accountNumberEncrypted)
      } catch {
        // fallback if key rotated
      }
      return {
        id: a.id,
        partnerId: a.partnerId,
        partnerCode: p?.partnerCode || "",
        partnerName: p?.organisationName || u?.name || "",
        bankName: a.bankName,
        bankCode: a.bankCode,
        accountName: a.accountName,
        accountNumberLast4: a.accountNumberLast4,
        accountNumberForSettlement: decryptedAccountNumber,
        verificationStatus: a.verificationStatus,
        isPrimary: a.isPrimary,
        createdAt: a.createdAt,
      }
    }),
    payoutRequests: requests.map((r) => {
      const p = partnerMap.get(r.partnerId)
      const u = p ? userMap.get(p.userId) : null
      const acct = accountMap.get(r.payoutAccountId)
      const settledTx = txMap.get(r.id)
      let settlementAccountNumber = acct ? `******${acct.accountNumberLast4}` : ""
      if (acct) {
        try {
          settlementAccountNumber = decryptBankAccountNumber(acct.accountNumberEncrypted)
        } catch {
          // keep masked fallback
        }
      }
      return {
        id: r.id,
        partnerId: r.partnerId,
        partnerCode: p?.partnerCode || "",
        partnerName: p?.organisationName || u?.name || "",
        batchId: r.batchId,
        requestedAmountNgn: koboToNgnNumber(ngnToKobo(r.requestedAmount)),
        feeDeductedNgn: koboToNgnNumber(ngnToKobo(r.feeDeducted)),
        taxWithheldNgn: koboToNgnNumber(ngnToKobo(r.taxWithheld)),
        netPayableAmountNgn: koboToNgnNumber(ngnToKobo(r.netPayableAmount)),
        status: r.status,
        partnerNote: r.partnerNote,
        adminNote: r.adminNote,
        rejectionReason: r.rejectionReason,
        requestedAt: r.requestedAt,
        reviewedAt: r.reviewedAt,
        bankSummary: acct
          ? {
              bankName: acct.bankName,
              bankCode: acct.bankCode,
              accountName: acct.accountName,
              accountNumberForSettlement: settlementAccountNumber,
              verificationStatus: acct.verificationStatus,
            }
          : null,
        settlementTransaction: settledTx
          ? {
              id: settledTx.id,
              settlementReference: settledTx.settlementReference,
              settledAmountNgn: koboToNgnNumber(ngnToKobo(settledTx.settledAmount)),
              settledAt: settledTx.settledAt,
            }
          : null,
      }
    }),
  }
}

export async function verifyPartnerPayoutAccount(params: {
  accountId: string
  decision: "verified" | "rejected"
  actorId: string
}) {
  const db = getDrizzleDb()
  const [account] = await db
    .select()
    .from(partnerPayoutAccounts)
    .where(eq(partnerPayoutAccounts.id, params.accountId))
    .limit(1)

  if (!account) throw new PartnerWorkflowError("Payout bank account not found", 404)

  const now = new Date()
  const [updated] = await db
    .update(partnerPayoutAccounts)
    .set({
      verificationStatus: params.decision,
      verifiedBy: params.actorId,
      verifiedAt: now,
      updatedAt: now,
    })
    .where(eq(partnerPayoutAccounts.id, account.id))
    .returning()

  await recordPartnerAuditLog({
    actorId: params.actorId,
    actorRole: "admin",
    partnerId: account.partnerId,
    action: `admin_payout_account_${params.decision}`,
    entityType: "partner_payout_account",
    entityId: account.id,
    beforeState: { verificationStatus: account.verificationStatus },
    afterState: { verificationStatus: params.decision },
  })

  return updated
}

export async function prepareMonthlyPayoutBatch(params: {
  batchLabel?: string
  actorId: string
}) {
  const db = getDrizzleDb()
  return db.transaction(async (tx) => {
    const eligible = await tx
      .select()
      .from(partnerPayoutRequests)
      .where(
        and(
          isNull(partnerPayoutRequests.batchId),
          inArray(partnerPayoutRequests.status, ["requested", "under_review", "approved"]),
        ),
      )

    if (eligible.length === 0) {
      return { batchId: null, batchedCount: 0 }
    }

    const now = new Date()
    const batchId =
      params.batchLabel?.trim() ||
      `BATCH-${now.toISOString().slice(0, 10)}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`

    const ids = eligible.map((r) => r.id)
    await tx
      .update(partnerPayoutRequests)
      .set({
        batchId,
        status: "approved",
        reviewedBy: params.actorId,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(inArray(partnerPayoutRequests.id, ids))

    await recordPartnerAuditLog(
      {
        actorId: params.actorId,
        actorRole: "admin",
        action: "admin_payout_batch_prepared",
        entityType: "partner_payout_batch",
        entityId: batchId,
        afterState: { batchedCount: ids.length, requestIds: ids },
      },
      tx,
    )

    return { batchId, batchedCount: ids.length }
  })
}

export async function processAdminPayoutDecision(params: {
  requestId: string
  action: "approve" | "processing" | "reject" | "fail" | "settle"
  settlementReference?: string
  settlementChannel?: string
  rejectionReason?: string
  adminNote?: string
  actorId: string
}) {
  const db = getDrizzleDb()

  return db.transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(partnerPayoutRequests)
      .where(eq(partnerPayoutRequests.id, params.requestId))
      .limit(1)

    if (!request) {
      throw new PartnerWorkflowError("Payout request not found", 404)
    }

    await tx.execute(sql`SELECT id FROM partner_profiles WHERE id = ${request.partnerId} FOR UPDATE`)

    if (request.status === "paid" || request.status === "rejected" || request.status === "failed") {
      throw new PartnerWorkflowError(`Payout request is already finalized (${request.status})`, 409)
    }

    const now = new Date()

    if (params.action === "approve" || params.action === "processing") {
      const nextStatus = params.action === "approve" ? "approved" : "processing"
      const [updated] = await tx
        .update(partnerPayoutRequests)
        .set({
          status: nextStatus,
          adminNote: params.adminNote?.trim() || request.adminNote,
          reviewedBy: params.actorId,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(partnerPayoutRequests.id, request.id))
        .returning()

      await recordPartnerAuditLog(
        {
          actorId: params.actorId,
          actorRole: "admin",
          partnerId: request.partnerId,
          action: `admin_payout_${nextStatus}`,
          entityType: "partner_payout_request",
          entityId: request.id,
          beforeState: { status: request.status },
          afterState: { status: nextStatus },
        },
        tx,
      )
      return { request: updated, transaction: null }
    }

    if (params.action === "reject" || params.action === "fail") {
      const nextStatus = params.action === "reject" ? "rejected" : "failed"
      if (!params.rejectionReason || params.rejectionReason.trim().length < 5) {
        throw new PartnerWorkflowError("A rejection or failure reason (min 5 chars) is required.", 400)
      }

      const [updated] = await tx
        .update(partnerPayoutRequests)
        .set({
          status: nextStatus,
          rejectionReason: params.rejectionReason.trim(),
          adminNote: params.adminNote?.trim() || request.adminNote,
          reviewedBy: params.actorId,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(partnerPayoutRequests.id, request.id))
        .returning()

      // Release any ledger rows tagged to this request back to available
      await tx
        .update(partnerCommissionLedger)
        .set({ status: "available", payoutRequestId: null })
        .where(eq(partnerCommissionLedger.payoutRequestId, request.id))

      await recordPartnerAuditLog(
        {
          actorId: params.actorId,
          actorRole: "admin",
          partnerId: request.partnerId,
          action: `admin_payout_${nextStatus}`,
          entityType: "partner_payout_request",
          entityId: request.id,
          beforeState: { status: request.status },
          afterState: { status: nextStatus, reason: params.rejectionReason.trim() },
        },
        tx,
      )
      return { request: updated, transaction: null }
    }

    // Settle manually via bank transfer reference
    const ref = params.settlementReference?.trim()
    if (!ref || ref.length < 4) {
      throw new PartnerWorkflowError("A unique bank settlement reference is required.", 400)
    }

    const [dupRef] = await tx
      .select({ id: partnerPayoutTransactions.id })
      .from(partnerPayoutTransactions)
      .where(eq(partnerPayoutTransactions.settlementReference, ref))
      .limit(1)
    if (dupRef) {
      throw new PartnerWorkflowError("Settlement reference already recorded.", 409)
    }

    const [updated] = await tx
      .update(partnerPayoutRequests)
      .set({
        status: "paid",
        adminNote: params.adminNote?.trim() || request.adminNote,
        reviewedBy: params.actorId,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(partnerPayoutRequests.id, request.id))
      .returning()

    const [settlementTx] = await tx
      .insert(partnerPayoutTransactions)
      .values({
        payoutRequestId: request.id,
        partnerId: request.partnerId,
        settledAmount: request.requestedAmount,
        currency: request.currency,
        settlementChannel: params.settlementChannel || "bank_transfer",
        settlementReference: ref,
        recordedBy: params.actorId,
        settledAt: now,
      })
      .returning()

    // Mark FIFO available/approved earn ledger entries up to requestedAmount as 'paid'
    const eligibleLedger = await tx
      .select()
      .from(partnerCommissionLedger)
      .where(
        and(
          eq(partnerCommissionLedger.partnerId, request.partnerId),
          eq(partnerCommissionLedger.entryType, "earn"),
          inArray(partnerCommissionLedger.status, ["available", "approved"]),
        ),
      )

    let remainingToCoverKobo = ngnToKobo(request.requestedAmount)
    const coveredLedgerIds: string[] = []
    for (const row of eligibleLedger) {
      if (remainingToCoverKobo <= 0) break
      const rowKobo = ngnToKobo(row.commissionAmount)
      if (rowKobo <= remainingToCoverKobo) {
        coveredLedgerIds.push(row.id)
        remainingToCoverKobo -= rowKobo
      }
    }

    if (coveredLedgerIds.length > 0) {
      await tx
        .update(partnerCommissionLedger)
        .set({ status: "paid", payoutRequestId: request.id })
        .where(inArray(partnerCommissionLedger.id, coveredLedgerIds))
    }

    await recordPartnerAuditLog(
      {
        actorId: params.actorId,
        actorRole: "admin",
        partnerId: request.partnerId,
        action: "admin_payout_settled",
        entityType: "partner_payout_transaction",
        entityId: settlementTx.id,
        afterState: {
          payoutRequestId: request.id,
          settledAmount: settlementTx.settledAmount,
          settlementReference: ref,
          coveredLedgerCount: coveredLedgerIds.length,
        },
      },
      tx,
    )

    return { request: updated, transaction: settlementTx }
  })
}
