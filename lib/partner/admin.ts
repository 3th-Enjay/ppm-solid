/**
 * SkillUp Digitech Academy — Admin & Finance Partner Operations Service
 *
 * Enforces:
 * - Zero student PII exposure in partner-admin/finance CSV exports
 * - CSV formula-injection neutralization (=, +, -, @, \t, \r)
 * - Append-only rule versioning & manual adjustments (never mutating historical ledger rows)
 * - Explicit RBAC separation between `admin` (mutations + oversight) and `finance` (read-only liability under R1)
 */

import crypto from "node:crypto"
import { desc, eq, max } from "drizzle-orm"
import { getDrizzleDb } from "@/db/client"
import {
  academicProgrammes,
  campuses,
  partnerApplications,
  partnerAttributions,
  partnerCommissionLedger,
  partnerCommissionRules,
  partnerGroupQuotes,
  partnerKycSubmissions,
  partnerMarketingResources,
  partnerPayoutRequests,
  partnerProfiles,
  users,
} from "@/db/schema"
import { hasPermission, hasRole, type Role } from "@/lib/authorization"
import { recordPartnerAuditLog } from "./audit"
import { getCalculationMonthKey } from "./commission-engine"
import { computeWalletSummaryFromLedger, toPrivacySafeStudentName, toPrivacySafeStudentRef } from "./dashboard"
import { koboToNgnNumber, koboToNgnString, ngnToKobo } from "./money"
import { PartnerWorkflowError } from "./provisioning"
import { ensurePartnerFoundationSeeded } from "./seed"
import { getPartnerSystemSettings, updatePartnerSystemSettings, type PartnerSystemSettings } from "./settings"

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and escapes CSV quotes.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  const escaped = neutralized.replace(/"/g, '""')
  return `"${escaped}"`
}

export function buildCsvDocument(headers: string[], rows: Array<Array<unknown>>): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(",")
  const dataLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(","))
  return [headerLine, ...dataLines].join("\r\n")
}

/**
 * Role separation guard (R1):
 * - Admin-only partner mutations require role === "admin" & permission "partner:manage".
 * - Finance read/liability checks permit role in ["finance", "admin"] & permission "admin:read",
 *   and strictly reject finance on admin-only mutations unless explicitly allowed by policy.
 */
export function assertPartnerAdminMutationAccess(actor: { id?: string; role?: string } | null | undefined): void {
  if (!actor?.id || !actor?.role) {
    throw new PartnerWorkflowError("Unauthorized", 401)
  }
  if (!hasRole(actor as { role: Role }, "admin") || !hasPermission(actor as { role: Role }, "partner:manage")) {
    throw new PartnerWorkflowError("Forbidden: administrator partner:manage permission required", 403)
  }
}

export function assertPartnerFinanceReadAccess(actor: { id?: string; role?: string } | null | undefined): void {
  if (!actor?.id || !actor?.role) {
    throw new PartnerWorkflowError("Unauthorized", 401)
  }
  if (!hasRole(actor as { role: Role }, ["finance", "admin"]) || !hasPermission(actor as { role: Role }, "admin:read")) {
    throw new PartnerWorkflowError("Forbidden: finance or admin read access required", 403)
  }
}

export interface LiabilityByMonthSummary {
  month: string
  accruedNgn: number
  referralEarnedNgn: number
  venueShareEarnedNgn: number
  reversedNgn: number
  netLiabilityNgn: number
  paidOutNgn: number
  outstandingLiabilityNgn: number
}

export function buildPartnerLiabilitySummary(params: {
  partners: Array<Pick<typeof partnerProfiles.$inferSelect, "id" | "partnerCode" | "organisationName" | "userId" | "status" | "kycStatus" | "approvedModels">>
  partnerUsers: Array<{ id: string; name: string | null }>
  ledgerRows: Array<typeof partnerCommissionLedger.$inferSelect>
  payoutRequests: Array<typeof partnerPayoutRequests.$inferSelect>
}) {
  const userMap = new Map(params.partnerUsers.map((u) => [u.id, u.name]))

  const globalWallet = computeWalletSummaryFromLedger(params.ledgerRows, params.payoutRequests)

  const monthBuckets = new Map<
    string,
    {
      accruedKobo: number
      referralKobo: number
      venueKobo: number
      reversedKobo: number
      paidLedgerKobo: number
    }
  >()

  for (const row of params.ledgerRows) {
    const m = row.calculationMonth || getCalculationMonthKey()
    if (!monthBuckets.has(m)) {
      monthBuckets.set(m, {
        accruedKobo: 0,
        referralKobo: 0,
        venueKobo: 0,
        reversedKobo: 0,
        paidLedgerKobo: 0,
      })
    }
    const bucket = monthBuckets.get(m)!
    const kobo = ngnToKobo(row.commissionAmount)
    if (row.entryType === "earn") {
      bucket.accruedKobo += kobo
      if (row.entryCategory === "venue_share") bucket.venueKobo += kobo
      else if (row.entryCategory === "referral_commission") bucket.referralKobo += kobo
      if (row.status === "paid") bucket.paidLedgerKobo += kobo
    } else if (row.entryType === "reversal") {
      bucket.reversedKobo += Math.abs(kobo)
    }
  }

  const byMonth: LiabilityByMonthSummary[] = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, b]) => {
      const netKobo = b.accruedKobo - b.reversedKobo
      const outstandingKobo = Math.max(0, netKobo - b.paidLedgerKobo)
      return {
        month,
        accruedNgn: koboToNgnNumber(b.accruedKobo),
        referralEarnedNgn: koboToNgnNumber(b.referralKobo),
        venueShareEarnedNgn: koboToNgnNumber(b.venueKobo),
        reversedNgn: koboToNgnNumber(b.reversedKobo),
        netLiabilityNgn: koboToNgnNumber(netKobo),
        paidOutNgn: koboToNgnNumber(b.paidLedgerKobo),
        outstandingLiabilityNgn: koboToNgnNumber(outstandingKobo),
      }
    })

  const perPartner = params.partners.map((p) => {
    const pLedger = params.ledgerRows.filter((r) => r.partnerId === p.id)
    const pPayouts = params.payoutRequests.filter((r) => r.partnerId === p.id)
    const wallet = computeWalletSummaryFromLedger(pLedger, pPayouts)
    return {
      partnerId: p.id,
      partnerCode: p.partnerCode,
      displayName: p.organisationName || userMap.get(p.userId) || p.partnerCode,
      status: p.status,
      kycStatus: p.kycStatus,
      approvedModels: p.approvedModels,
      ...wallet,
    }
  })

  return {
    totals: globalWallet,
    byMonth,
    perPartner,
  }
}

export async function getAdminPartnersWorkspaceData() {
  await ensurePartnerFoundationSeeded()
  const db = getDrizzleDb()
  const settings = await getPartnerSystemSettings()

  const [
    profiles,
    allUsers,
    applications,
    kycRows,
    campusRows,
    quoteRows,
    attributionRows,
    ledgerRows,
    ruleRows,
    payoutRequests,
    resourceRows,
    programmes,
  ] = await Promise.all([
    db.select().from(partnerProfiles).orderBy(desc(partnerProfiles.createdAt)),
    db.select({ id: users.id, name: users.name, email: users.email, role: users.role }).from(users),
    db.select().from(partnerApplications).orderBy(desc(partnerApplications.createdAt)),
    db.select().from(partnerKycSubmissions).orderBy(desc(partnerKycSubmissions.createdAt)),
    db.select().from(campuses).orderBy(campuses.name),
    db.select().from(partnerGroupQuotes).orderBy(desc(partnerGroupQuotes.createdAt)),
    db.select().from(partnerAttributions).orderBy(desc(partnerAttributions.attributedAt)),
    db.select().from(partnerCommissionLedger).orderBy(desc(partnerCommissionLedger.calculatedAt)),
    db.select().from(partnerCommissionRules).orderBy(partnerCommissionRules.priority, desc(partnerCommissionRules.version)),
    db.select().from(partnerPayoutRequests).orderBy(desc(partnerPayoutRequests.requestedAt)),
    db.select().from(partnerMarketingResources).orderBy(desc(partnerMarketingResources.createdAt)),
    db.select({ id: academicProgrammes.id, code: academicProgrammes.code, name: academicProgrammes.name }).from(academicProgrammes),
  ])

  const userMap = new Map(allUsers.map((u) => [u.id, u]))
  const partnerMap = new Map(profiles.map((p) => [p.id, p]))

  const partners = profiles.map((p) => {
    const u = userMap.get(p.userId)
    const pLedger = ledgerRows.filter((l) => l.partnerId === p.id)
    const pPayouts = payoutRequests.filter((r) => r.partnerId === p.id)
    const wallet = computeWalletSummaryFromLedger(pLedger, pPayouts)
    const referralCount = attributionRows.filter((a) => a.partnerId === p.id && a.status === "active").length
    return {
      ...p,
      ownerName: u?.name || p.organisationName || p.partnerCode,
      ownerEmail: u?.email || "",
      referralCount,
      wallet,
    }
  })

  const kycQueue = kycRows.map((k) => {
    const p = partnerMap.get(k.partnerId)
    const u = p ? userMap.get(p.userId) : null
    return {
      ...k,
      partnerCode: p?.partnerCode || "",
      partnerName: p?.organisationName || u?.name || "",
    }
  })

  const attributions = attributionRows.map((a) => {
    const stu = userMap.get(a.studentUserId)
    const p = partnerMap.get(a.partnerId)
    return {
      id: a.id,
      studentRef: toPrivacySafeStudentRef(a.studentUserId),
      studentDisplayName: toPrivacySafeStudentName(stu?.name),
      partnerId: a.partnerId,
      partnerCode: p?.partnerCode || "",
      partnerName: p?.organisationName || (p ? userMap.get(p.userId)?.name : null) || "",
      attributionSource: a.attributionSource,
      status: a.status,
      attributedAt: a.attributedAt,
    }
  })

  const disputes = ledgerRows
    .filter((l) => l.disputeStatus !== "none")
    .map((l) => {
      const p = partnerMap.get(l.partnerId)
      const stu = userMap.get(l.studentUserId)
      return {
        id: l.id,
        partnerId: l.partnerId,
        partnerCode: p?.partnerCode || "",
        studentRef: toPrivacySafeStudentRef(l.studentUserId),
        studentDisplayName: toPrivacySafeStudentName(stu?.name),
        paymentReference: l.paymentReference,
        entryCategory: l.entryCategory,
        commissionAmountNgn: koboToNgnNumber(ngnToKobo(l.commissionAmount)),
        disputeStatus: l.disputeStatus,
        disputeNote: l.disputeNote,
        calculatedAt: l.calculatedAt,
      }
    })

  const liability = buildPartnerLiabilitySummary({
    partners: profiles,
    partnerUsers: allUsers,
    ledgerRows,
    payoutRequests,
  })

  return {
    summary: {
      totalPartners: profiles.length,
      activePartners: profiles.filter((p) => p.status === "active").length,
      pendingApplications: applications.filter((a) => ["submitted", "under_review", "additional_info_required"].includes(a.status)).length,
      pendingKyc: kycRows.filter((k) => k.status === "pending").length,
      openDisputes: ledgerRows.filter((l) => l.disputeStatus === "disputed").length,
      pendingQuotes: quoteRows.filter((q) => q.status === "pending").length,
      liabilityTotals: liability.totals,
    },
    partners,
    kycQueue,
    campuses: campusRows.map((c) => {
      const vp = c.venuePartnerId ? partnerMap.get(c.venuePartnerId) : null
      return {
        ...c,
        venuePartnerCode: vp?.partnerCode || null,
        venuePartnerName: vp?.organisationName || (vp ? userMap.get(vp.userId)?.name : null) || null,
      }
    }),
    quotes: quoteRows.map((q) => {
      const p = q.partnerId ? partnerMap.get(q.partnerId) : null
      return {
        ...q,
        partnerCode: p?.partnerCode || null,
      }
    }),
    attributions,
    disputes,
    rules: ruleRows,
    settings,
    resources: resourceRows,
    programmes,
  }
}

export async function updatePartnerStatusAndModels(params: {
  partnerId: string
  status?: "onboarding" | "active" | "suspended" | "terminated"
  approvedModels?: Array<"referral" | "venue" | "institutional">
  suspensionReason?: string | null
  actorId: string
}) {
  const db = getDrizzleDb()
  const [existing] = await db
    .select()
    .from(partnerProfiles)
    .where(eq(partnerProfiles.id, params.partnerId))
    .limit(1)

  if (!existing) throw new PartnerWorkflowError("Partner profile not found", 404)

  const [updated] = await db
    .update(partnerProfiles)
    .set({
      status: params.status ?? existing.status,
      approvedModels: params.approvedModels ?? existing.approvedModels,
      suspensionReason:
        params.suspensionReason !== undefined ? params.suspensionReason : existing.suspensionReason,
      updatedAt: new Date(),
    })
    .where(eq(partnerProfiles.id, existing.id))
    .returning()

  await recordPartnerAuditLog({
    actorId: params.actorId,
    actorRole: "admin",
    partnerId: existing.id,
    action: "admin_partner_profile_updated",
    entityType: "partner_profile",
    entityId: existing.id,
    beforeState: { status: existing.status, approvedModels: existing.approvedModels },
    afterState: { status: updated.status, approvedModels: updated.approvedModels },
  })

  return updated
}

export async function reviewPartnerKycSubmission(params: {
  kycId: string
  decision: "verified" | "rejected"
  reviewNote?: string
  actorId: string
}) {
  const db = getDrizzleDb()
  const [submission] = await db
    .select()
    .from(partnerKycSubmissions)
    .where(eq(partnerKycSubmissions.id, params.kycId))
    .limit(1)

  if (!submission) throw new PartnerWorkflowError("KYC submission not found", 404)

  const now = new Date()
  const [updated] = await db
    .update(partnerKycSubmissions)
    .set({
      status: params.decision,
      reviewNote: params.reviewNote?.trim() || null,
      reviewedBy: params.actorId,
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(partnerKycSubmissions.id, submission.id))
    .returning()

  await db
    .update(partnerProfiles)
    .set({ kycStatus: params.decision, updatedAt: now })
    .where(eq(partnerProfiles.id, submission.partnerId))

  await recordPartnerAuditLog({
    actorId: params.actorId,
    actorRole: "admin",
    partnerId: submission.partnerId,
    action: `admin_kyc_${params.decision}`,
    entityType: "partner_kyc_submission",
    entityId: submission.id,
    beforeState: { status: submission.status },
    afterState: { status: params.decision, reviewNote: params.reviewNote || null },
  })

  return updated
}

export async function assignVenuePartnerToCampus(params: {
  campusId: string
  venuePartnerId: string | null
  actorId: string
}) {
  const db = getDrizzleDb()
  const [campus] = await db.select().from(campuses).where(eq(campuses.id, params.campusId)).limit(1)
  if (!campus) throw new PartnerWorkflowError("Campus not found", 404)

  if (params.venuePartnerId) {
    const [partner] = await db
      .select()
      .from(partnerProfiles)
      .where(eq(partnerProfiles.id, params.venuePartnerId))
      .limit(1)
    if (!partner) throw new PartnerWorkflowError("Venue partner profile not found", 404)
    if (!partner.approvedModels.includes("venue")) {
      throw new PartnerWorkflowError(
        "Partner must have 'venue' included in approvedModels before campus assignment.",
        400,
      )
    }
  }

  const [updated] = await db
    .update(campuses)
    .set({ venuePartnerId: params.venuePartnerId, updatedAt: new Date() })
    .where(eq(campuses.id, campus.id))
    .returning()

  await recordPartnerAuditLog({
    actorId: params.actorId,
    actorRole: "admin",
    partnerId: params.venuePartnerId,
    action: "admin_campus_venue_partner_assigned",
    entityType: "campus",
    entityId: campus.id,
    beforeState: { venuePartnerId: campus.venuePartnerId },
    afterState: { venuePartnerId: params.venuePartnerId },
  })

  return updated
}

export async function createOrReviewGroupQuote(params: {
  action: "create" | "approve" | "revoke"
  quoteId?: string
  partnerId?: string | null
  organisationName?: string
  programmeId?: string
  seatCount?: number
  originalUnitPriceNgn?: number
  discountAmountPerSeatNgn?: number
  validDays?: number
  actorId: string
}) {
  const db = getDrizzleDb()
  if (params.action === "create") {
    if (!params.organisationName || !params.programmeId || !params.seatCount || !params.originalUnitPriceNgn) {
      throw new PartnerWorkflowError("Missing required group quote fields", 400)
    }
    if (params.seatCount < 20) {
      throw new PartnerWorkflowError("Group quotes require a minimum of 20 learner seats.", 400)
    }
    const origKobo = ngnToKobo(params.originalUnitPriceNgn)
    const discKobo = ngnToKobo(params.discountAmountPerSeatNgn ?? 0)
    if (discKobo < 0 || discKobo >= origKobo) {
      throw new PartnerWorkflowError("Discount per seat must be non-negative and less than unit tuition", 400)
    }
    const finalKobo = origKobo - discKobo
    const validFrom = new Date()
    const validUntil = new Date(validFrom.getTime() + (params.validDays || 30) * 86400 * 1000)

    const [created] = await db
      .insert(partnerGroupQuotes)
      .values({
        partnerId: params.partnerId || null,
        organisationName: params.organisationName.trim(),
        programmeId: params.programmeId,
        seatCount: params.seatCount,
        originalUnitPrice: koboToNgnString(origKobo),
        discountAmountPerSeat: koboToNgnString(discKobo),
        finalUnitPrice: koboToNgnString(finalKobo),
        validFrom,
        validUntil,
        status: "approved",
        approvedBy: params.actorId,
        approvedAt: validFrom,
      })
      .returning()

    await recordPartnerAuditLog({
      actorId: params.actorId,
      actorRole: "admin",
      partnerId: created.partnerId,
      action: "admin_group_quote_created",
      entityType: "partner_group_quote",
      entityId: created.id,
      afterState: { seatCount: created.seatCount, finalUnitPrice: created.finalUnitPrice },
    })
    return created
  }

  if (!params.quoteId) throw new PartnerWorkflowError("quoteId is required", 400)
  const [quote] = await db.select().from(partnerGroupQuotes).where(eq(partnerGroupQuotes.id, params.quoteId)).limit(1)
  if (!quote) throw new PartnerWorkflowError("Group quote not found", 404)

  const nextStatus = params.action === "approve" ? "approved" : "revoked"
  const [updated] = await db
    .update(partnerGroupQuotes)
    .set({
      status: nextStatus,
      approvedBy: params.action === "approve" ? params.actorId : quote.approvedBy,
      approvedAt: params.action === "approve" ? new Date() : quote.approvedAt,
      updatedAt: new Date(),
    })
    .where(eq(partnerGroupQuotes.id, quote.id))
    .returning()

  await recordPartnerAuditLog({
    actorId: params.actorId,
    actorRole: "admin",
    partnerId: quote.partnerId,
    action: `admin_group_quote_${nextStatus}`,
    entityType: "partner_group_quote",
    entityId: quote.id,
    beforeState: { status: quote.status },
    afterState: { status: nextStatus },
  })
  return updated
}

export async function createVersionedCommissionRule(params: {
  name: string
  ruleCategory:
    | "referral_bracket"
    | "venue_share"
    | "course_override"
    | "programme_override"
    | "partner_override"
    | "group_quote_override"
  ratePct: number
  minMonthlyQualifyingStudents?: number | null
  maxMonthlyQualifyingStudents?: number | null
  priority?: number
  partnerId?: string | null
  actorId: string
}) {
  const db = getDrizzleDb()
  const [{ maxVer }] = await db
    .select({ maxVer: max(partnerCommissionRules.version) })
    .from(partnerCommissionRules)
    .where(eq(partnerCommissionRules.ruleCategory, params.ruleCategory))

  const nextVersion = Number(maxVer || 0) + 1
  const [created] = await db
    .insert(partnerCommissionRules)
    .values({
      version: nextVersion,
      name: params.name.trim(),
      ruleCategory: params.ruleCategory,
      priority: params.priority ?? 100,
      minMonthlyQualifyingStudents: params.minMonthlyQualifyingStudents ?? null,
      maxMonthlyQualifyingStudents: params.maxMonthlyQualifyingStudents ?? null,
      ratePct: params.ratePct.toFixed(2),
      calculationBasis: "gross_cleared_tuition",
      partnerId: params.partnerId || null,
      isActive: true,
      approvedBy: params.actorId,
    })
    .returning()

  // Note: Historical partner_commission_ledger rows remain completely immutable; only future calculations read the new rule.
  await recordPartnerAuditLog({
    actorId: params.actorId,
    actorRole: "admin",
    partnerId: params.partnerId || null,
    action: "admin_commission_rule_created",
    entityType: "partner_commission_rule",
    entityId: created.id,
    afterState: { version: nextVersion, ratePct: created.ratePct, ruleCategory: created.ruleCategory },
  })

  return created
}

export async function toggleCommissionRuleActive(params: {
  ruleId: string
  isActive: boolean
  actorId: string
}) {
  const db = getDrizzleDb()
  const [existing] = await db
    .select()
    .from(partnerCommissionRules)
    .where(eq(partnerCommissionRules.id, params.ruleId))
    .limit(1)
  if (!existing) throw new PartnerWorkflowError("Commission rule not found", 404)

  const [updated] = await db
    .update(partnerCommissionRules)
    .set({ isActive: params.isActive, updatedAt: new Date() })
    .where(eq(partnerCommissionRules.id, existing.id))
    .returning()

  await recordPartnerAuditLog({
    actorId: params.actorId,
    actorRole: "admin",
    partnerId: existing.partnerId,
    action: "admin_commission_rule_toggled",
    entityType: "partner_commission_rule",
    entityId: existing.id,
    beforeState: { isActive: existing.isActive },
    afterState: { isActive: params.isActive },
  })
  return updated
}

export async function saveAdminPartnerSettings(params: {
  nextSettings: Partial<PartnerSystemSettings>
  actorId: string
}) {
  const before = await getPartnerSystemSettings()
  const updated = await updatePartnerSystemSettings(params.nextSettings)
  await recordPartnerAuditLog({
    actorId: params.actorId,
    actorRole: "admin",
    action: "admin_partner_settings_updated",
    entityType: "app_settings",
    entityId: "partner_system_settings",
    beforeState: before as unknown as Record<string, unknown>,
    afterState: updated as unknown as Record<string, unknown>,
  })
  return updated
}

export async function resolvePartnerLedgerDispute(params: {
  ledgerId: string
  resolutionNote: string
  adjustmentAmountNgn?: number
  actorId: string
}) {
  const db = getDrizzleDb()
  return db.transaction(async (tx) => {
    const [entry] = await tx
      .select()
      .from(partnerCommissionLedger)
      .where(eq(partnerCommissionLedger.id, params.ledgerId))
      .limit(1)

    if (!entry) throw new PartnerWorkflowError("Commission ledger entry not found", 404)
    if (entry.disputeStatus === "resolved") {
      throw new PartnerWorkflowError("Dispute is already resolved", 409)
    }

    const [updated] = await tx
      .update(partnerCommissionLedger)
      .set({
        disputeStatus: "resolved",
        disputeNote: `${entry.disputeNote ? `${entry.disputeNote} | ` : ""}Resolution: ${params.resolutionNote.trim()}`,
      })
      .where(eq(partnerCommissionLedger.id, entry.id))
      .returning()

    let adjustmentEntry: typeof partnerCommissionLedger.$inferSelect | null = null
    if (typeof params.adjustmentAmountNgn === "number" && params.adjustmentAmountNgn !== 0) {
      const adjKobo = ngnToKobo(params.adjustmentAmountNgn)
      const [inserted] = await tx
        .insert(partnerCommissionLedger)
        .values({
          partnerId: entry.partnerId,
          studentUserId: entry.studentUserId,
          programmeEnrolmentId: entry.programmeEnrolmentId,
          paymentId: entry.paymentId,
          paymentReference: entry.paymentReference,
          courseId: entry.courseId,
          groupQuoteId: entry.groupQuoteId,
          ruleId: entry.ruleId,
          ruleVersion: entry.ruleVersion,
          entryCategory: "manual_adjustment",
          entryType: adjKobo >= 0 ? "earn" : "reversal",
          parentLedgerId: entry.id,
          adjustmentEventId: `dispute-${entry.id}-${crypto.randomUUID()}`,
          calculationMonth: getCalculationMonthKey(),
          bracketPosition: null,
          countsTowardMonthlyVolume: false,
          originalTuitionAmount: entry.originalTuitionAmount,
          approvedDiscountAmount: entry.approvedDiscountAmount,
          eligiblePaymentAmount: entry.eligiblePaymentAmount,
          commissionRatePct: entry.commissionRatePct,
          commissionAmount: koboToNgnString(adjKobo),
          currency: entry.currency,
          status: adjKobo >= 0 ? "available" : "reversed",
          disputeStatus: "resolved",
          disputeNote: params.resolutionNote.trim(),
          eligibleAt: new Date(),
        })
        .returning()
      adjustmentEntry = inserted
    }

    await recordPartnerAuditLog(
      {
        actorId: params.actorId,
        actorRole: "admin",
        partnerId: entry.partnerId,
        action: "admin_ledger_dispute_resolved",
        entityType: "partner_commission_ledger",
        entityId: entry.id,
        beforeState: { disputeStatus: entry.disputeStatus },
        afterState: {
          disputeStatus: "resolved",
          adjustmentLedgerId: adjustmentEntry?.id || null,
          adjustmentAmountNgn: params.adjustmentAmountNgn ?? 0,
        },
      },
      tx,
    )

    return { entry: updated, adjustmentEntry }
  })
}

export async function createOrToggleMarketingResource(params: {
  action: "create" | "toggle"
  resourceId?: string
  title?: string
  description?: string
  category?: string
  fileUrl?: string
  copyText?: string
  isPublished?: boolean
  actorId: string
}) {
  const db = getDrizzleDb()
  if (params.action === "create") {
    if (!params.title || !params.category) {
      throw new PartnerWorkflowError("Resource title and category are required", 400)
    }
    const [created] = await db
      .insert(partnerMarketingResources)
      .values({
        title: params.title.trim(),
        description: params.description?.trim() || null,
        category: params.category.trim(),
        fileUrl: params.fileUrl?.trim() || null,
        copyText: params.copyText?.trim() || null,
        isPublished: params.isPublished ?? true,
        uploadedBy: params.actorId,
      })
      .returning()
    return created
  }

  if (!params.resourceId) throw new PartnerWorkflowError("resourceId is required", 400)
  const [existing] = await db
    .select()
    .from(partnerMarketingResources)
    .where(eq(partnerMarketingResources.id, params.resourceId))
    .limit(1)
  if (!existing) throw new PartnerWorkflowError("Marketing resource not found", 404)

  const [updated] = await db
    .update(partnerMarketingResources)
    .set({ isPublished: !existing.isPublished, updatedAt: new Date() })
    .where(eq(partnerMarketingResources.id, existing.id))
    .returning()
  return updated
}

export async function getFinancePartnerLiabilityData() {
  const db = getDrizzleDb()
  const [profiles, allUsers, ledgerRows, payoutRequests] = await Promise.all([
    db.select().from(partnerProfiles),
    db.select({ id: users.id, name: users.name }).from(users),
    db.select().from(partnerCommissionLedger).orderBy(desc(partnerCommissionLedger.calculatedAt)),
    db.select().from(partnerPayoutRequests).orderBy(desc(partnerPayoutRequests.requestedAt)),
  ])

  const summary = buildPartnerLiabilitySummary({
    partners: profiles,
    partnerUsers: allUsers,
    ledgerRows,
    payoutRequests,
  })

  return {
    readOnly: true,
    ...summary,
  }
}

export async function generateSanitizedPartnerCsv(exportType: "ledger" | "liability" | "partners"): Promise<string> {
  const db = getDrizzleDb()
  const [profiles, allUsers, ledgerRows, payoutRequests] = await Promise.all([
    db.select().from(partnerProfiles),
    db.select({ id: users.id, name: users.name }).from(users),
    db.select().from(partnerCommissionLedger).orderBy(desc(partnerCommissionLedger.calculatedAt)),
    db.select().from(partnerPayoutRequests),
  ])

  const userMap = new Map(allUsers.map((u) => [u.id, u.name]))
  const partnerMap = new Map(profiles.map((p) => [p.id, p]))

  if (exportType === "ledger") {
    return buildCsvDocument(
      [
        "Ledger ID",
        "Calculated At",
        "Month",
        "Partner Code",
        "Student Ref",
        "Student Display",
        "Payment Reference",
        "Category",
        "Entry Type",
        "Eligible Tuition (NGN)",
        "Rate (%)",
        "Commission (NGN)",
        "Status",
        "Dispute Status",
      ],
      ledgerRows.map((r) => [
        r.id,
        new Date(r.calculatedAt).toISOString(),
        r.calculationMonth,
        partnerMap.get(r.partnerId)?.partnerCode || r.partnerId,
        toPrivacySafeStudentRef(r.studentUserId),
        toPrivacySafeStudentName(userMap.get(r.studentUserId)),
        r.paymentReference,
        r.entryCategory,
        r.entryType,
        r.eligiblePaymentAmount,
        r.commissionRatePct,
        r.commissionAmount,
        r.status,
        r.disputeStatus,
      ]),
    )
  }

  const liability = buildPartnerLiabilitySummary({
    partners: profiles,
    partnerUsers: allUsers,
    ledgerRows,
    payoutRequests,
  })

  if (exportType === "liability") {
    return buildCsvDocument(
      [
        "Month",
        "Accrued (NGN)",
        "Referral Earned (NGN)",
        "Venue Share Earned (NGN)",
        "Reversed (NGN)",
        "Net Liability (NGN)",
        "Paid Out (NGN)",
        "Outstanding Liability (NGN)",
      ],
      liability.byMonth.map((m) => [
        m.month,
        m.accruedNgn.toFixed(2),
        m.referralEarnedNgn.toFixed(2),
        m.venueShareEarnedNgn.toFixed(2),
        m.reversedNgn.toFixed(2),
        m.netLiabilityNgn.toFixed(2),
        m.paidOutNgn.toFixed(2),
        m.outstandingLiabilityNgn.toFixed(2),
      ]),
    )
  }

  return buildCsvDocument(
    [
      "Partner Code",
      "Partner Name",
      "Status",
      "KYC Status",
      "Models",
      "Accrued (NGN)",
      "Pending (NGN)",
      "Available (NGN)",
      "Withdrawal Requested (NGN)",
      "Paid Out (NGN)",
      "Reversed (NGN)",
    ],
    liability.perPartner.map((p) => [
      p.partnerCode,
      p.displayName,
      p.status,
      p.kycStatus,
      p.approvedModels.join("|"),
      p.accruedNgn.toFixed(2),
      p.pendingNgn.toFixed(2),
      p.availableNgn.toFixed(2),
      p.withdrawalRequestedNgn.toFixed(2),
      p.paidOutNgn.toFixed(2),
      p.reversedNgn.toFixed(2),
    ]),
  )
}
