/**
 * SkillUp Digitech Academy — Deterministic Partner Commission & Ledger Engine
 *
 * Implements D1–D6, D8b, D9, D12 and the Monthly Qualifying Student Count rule:
 * - Gross cleared tuition actually received (no Paystack fee deduction)
 * - Three calendar-month marginal brackets (1–10: 10%, 11–30: 12.5%, 31+: 15%)
 * - Proportional commission on cleared 50% deposits without advancing monthly student count
 * - Monthly qualifying student count increments only upon 100% tuition clearance
 * - 10% Venue Partner share exclusively for physical/hybrid Career Readiness cohorts
 * - Append-only immutable ledger with fixed-point kobo arithmetic & reversal rows
 */

import { and, eq, inArray, ne, sql } from "drizzle-orm"
import { getDrizzleDb } from "@/db/client"
import {
  academicProgrammes,
  campuses,
  cohorts,
  courses,
  partnerAttributions,
  partnerCommissionLedger,
  partnerCommissionRules,
  partnerGroupQuotes,
  partnerProfiles,
  payments,
  programmeEnrolments,
} from "@/db/schema"
import { recordPartnerAuditLog } from "./audit"
import { PARTNER_COMMERCIAL_CONSTANTS } from "./constants"
import {
  calculateCommissionKobo,
  koboToNgnNumber,
  koboToNgnString,
  ngnToKobo,
} from "./money"
import { ensurePartnerFoundationSeeded } from "./seed"
import { getPartnerSystemSettings } from "./settings"

export interface MarginalBracketRuleInput {
  id?: string
  version?: number
  minStudents: number
  maxStudents: number | null
  ratePct: number
  label?: string
}

export interface BracketResolution {
  ruleId: string | null
  ruleVersion: number
  ratePct: number
  ordinalSlot: number
  label: string
}

export function getCalculationMonthKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date)
  const year = parts.find((p) => p.type === "year")?.value || String(date.getUTCFullYear())
  const month = parts.find((p) => p.type === "month")?.value || String(date.getUTCMonth() + 1).padStart(2, "0")
  return `${year}-${month}`
}

export function resolveMarginalBracketForNextStudent(
  currentMonthlyQualifyingStudents: number,
  rules?: MarginalBracketRuleInput[],
): BracketResolution {
  const safeCount = Math.max(0, Math.floor(currentMonthlyQualifyingStudents))
  const ordinalSlot = safeCount + 1

  const brackets: MarginalBracketRuleInput[] =
    rules && rules.length > 0
      ? [...rules].sort((a, b) => a.minStudents - b.minStudents)
      : PARTNER_COMMERCIAL_CONSTANTS.MONTHLY_MARGINAL_BRACKETS.map((b) => ({
          minStudents: b.minStudents,
          maxStudents: b.maxStudents,
          ratePct: b.ratePct,
          label: b.label,
        }))

  const matched =
    brackets.find(
      (b) => ordinalSlot >= b.minStudents && (b.maxStudents === null || ordinalSlot <= b.maxStudents),
    ) || brackets[brackets.length - 1]

  return {
    ruleId: matched.id ?? null,
    ruleVersion: matched.version ?? 1,
    ratePct: matched.ratePct,
    ordinalSlot,
    label: matched.label ?? `Bracket (${matched.ratePct}%)`,
  }
}

export function determinePaymentQualification(params: {
  totalTuitionKobo: number
  previouslyClearedKobo: number
  currentPaymentKobo: number
  alreadyCountedInVolume: boolean
}): {
  newTotalClearedKobo: number
  isFullyPaidNow: boolean
  countsTowardMonthlyVolume: boolean
} {
  const newTotalClearedKobo = Math.max(0, params.previouslyClearedKobo) + Math.max(0, params.currentPaymentKobo)
  const isFullyPaidNow = params.totalTuitionKobo > 0 && newTotalClearedKobo >= params.totalTuitionKobo
  const countsTowardMonthlyVolume = isFullyPaidNow && !params.alreadyCountedInVolume
  return {
    newTotalClearedKobo,
    isFullyPaidNow,
    countsTowardMonthlyVolume,
  }
}

/**
 * Pure simulation helper for monthly marginal brackets across a list of fully-paid student payments.
 */
export function simulateMonthlyMarginalBrackets(
  clearedTuitionAmountsNgn: number[],
  rules?: MarginalBracketRuleInput[],
): {
  totalCommissionKobo: number
  totalCommissionNgn: number
  qualifyingCount: number
  perStudentCommissionsKobo: number[]
} {
  let count = 0
  let totalCommissionKobo = 0
  const perStudentCommissionsKobo: number[] = []

  for (const amountNgn of clearedTuitionAmountsNgn) {
    const amountKobo = ngnToKobo(amountNgn)
    if (amountKobo <= 0) continue
    const bracket = resolveMarginalBracketForNextStudent(count, rules)
    const commKobo = calculateCommissionKobo(amountKobo, bracket.ratePct)
    totalCommissionKobo += commKobo
    perStudentCommissionsKobo.push(commKobo)
    count += 1
  }

  return {
    totalCommissionKobo,
    totalCommissionNgn: koboToNgnNumber(totalCommissionKobo),
    qualifyingCount: count,
    perStudentCommissionsKobo,
  }
}

export async function processPartnerCommissionForPayment(paymentId: string): Promise<{
  processed: boolean
  reason?: string
  referralLedgerId?: string
  venueLedgerId?: string
}> {
  if (!paymentId) return { processed: false, reason: "missing_payment_id" }

  await ensurePartnerFoundationSeeded()
  const settings = await getPartnerSystemSettings()
  const db = getDrizzleDb()

  return db.transaction(async (tx) => {
    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1)

    if (!payment) {
      return { processed: false, reason: "payment_not_found" }
    }
    if (payment.status !== "completed" && payment.status !== "success") {
      return { processed: false, reason: `payment_status_${payment.status}` }
    }

    const clearedAmountKobo = ngnToKobo(payment.amount)
    if (clearedAmountKobo <= 0) {
      return { processed: false, reason: "zero_amount_payment" }
    }

    // Load enrolment & programme context if linked
    let enrolment: typeof programmeEnrolments.$inferSelect | null = null
    let programmeCode: string | null = null
    let cohortRow: typeof cohorts.$inferSelect | null = null
    let campusRow: typeof campuses.$inferSelect | null = null

    if (payment.programmeEnrolmentId) {
      const [enr] = await tx
        .select()
        .from(programmeEnrolments)
        .where(eq(programmeEnrolments.id, payment.programmeEnrolmentId))
        .limit(1)
      enrolment = enr ?? null

      if (enrolment) {
        const [prog] = await tx
          .select()
          .from(academicProgrammes)
          .where(eq(academicProgrammes.id, enrolment.programmeId))
          .limit(1)
        programmeCode = prog?.code ?? null

        if (enrolment.cohortId) {
          const [c] = await tx
            .select()
            .from(cohorts)
            .where(eq(cohorts.id, enrolment.cohortId))
            .limit(1)
          cohortRow = c ?? null

          if (cohortRow?.campusId) {
            const [camp] = await tx
              .select()
              .from(campuses)
              .where(eq(campuses.id, cohortRow.campusId))
              .limit(1)
            campusRow = camp ?? null
          }
        }
      }
    }

    // Resolve applicable original tuition, approved discount, and course context
    const meta = (enrolment?.metadata as Record<string, any>) || {}
    const paystackMeta = (payment.paystackMetadata as Record<string, any>) || {}
    let originalTuitionKobo = clearedAmountKobo
    let discountKobo = 0
    let groupQuoteId: string | null = meta.groupQuoteId || paystackMeta.groupQuoteId || null

    if (groupQuoteId) {
      const [quote] = await tx
        .select()
        .from(partnerGroupQuotes)
        .where(and(eq(partnerGroupQuotes.id, groupQuoteId), eq(partnerGroupQuotes.status, "approved")))
        .limit(1)
      if (quote) {
        originalTuitionKobo = ngnToKobo(quote.originalUnitPrice)
        discountKobo = ngnToKobo(quote.discountAmountPerSeat)
      } else {
        groupQuoteId = null
      }
    } else if (typeof meta.tuitionFeeNgn === "number" && meta.tuitionFeeNgn > 0) {
      originalTuitionKobo = ngnToKobo(meta.tuitionFeeNgn)
    } else if (programmeCode === "CAREER_READINESS") {
      originalTuitionKobo = ngnToKobo(150000)
    } else if (payment.courseId) {
      const [course] = await tx
        .select()
        .from(courses)
        .where(eq(courses.id, payment.courseId))
        .limit(1)
      if (course) {
        originalTuitionKobo = course.priceNgn > 0 ? ngnToKobo(course.priceNgn) : clearedAmountKobo
      }
    }

    const applicableTuitionKobo = Math.max(0, originalTuitionKobo - discountKobo)
    if (applicableTuitionKobo <= 0) {
      return { processed: false, reason: "zero_applicable_tuition" }
    }

    const now = new Date()
    const calculationMonth = getCalculationMonthKey(now)
    const holdDays = settings.commissionHoldDays
    const initialStatus = holdDays === 0 ? "available" : "pending"
    const eligibleAt = holdDays !== null ? new Date(now.getTime() + holdDays * 86400 * 1000) : null

    // Load active rules
    const activeRules = await tx
      .select()
      .from(partnerCommissionRules)
      .where(eq(partnerCommissionRules.isActive, true))

    const bracketRules: MarginalBracketRuleInput[] = activeRules
      .filter((r) => r.ruleCategory === "referral_bracket")
      .map((r) => ({
        id: r.id,
        version: r.version,
        minStudents: r.minMonthlyQualifyingStudents ?? 1,
        maxStudents: r.maxMonthlyQualifyingStudents ?? null,
        ratePct: Number(r.ratePct),
        label: r.name,
      }))

    let referralLedgerId: string | undefined
    let venueLedgerId: string | undefined

    // -------------------------------------------------------------------------
    // 1. Referral Commission (First-Touch Lifetime Attribution)
    // -------------------------------------------------------------------------
    const [attribution] = await tx
      .select()
      .from(partnerAttributions)
      .where(
        and(
          eq(partnerAttributions.studentUserId, payment.userId),
          eq(partnerAttributions.status, "active"),
        ),
      )
      .limit(1)

    if (attribution) {
      // Row-lock partner profile so concurrent completions serialize cleanly
      const lockRes = await tx.execute(
        sql`SELECT id, status FROM partner_profiles WHERE id = ${attribution.partnerId} FOR UPDATE`,
      )
      const lockedPartner = lockRes.rows[0] as { id: string; status: string } | undefined

      if (lockedPartner && lockedPartner.status === "active") {
        // Compute previously cleared payments for this student & enrolment/payment group
        const completedPayments = await tx
          .select({
            id: payments.id,
            amount: payments.amount,
            programmeEnrolmentId: payments.programmeEnrolmentId,
          })
          .from(payments)
          .where(
            and(
              eq(payments.userId, payment.userId),
              inArray(payments.status, ["completed", "success"]),
            ),
          )

        const previouslyClearedKobo = completedPayments
          .filter((p) => {
            if (p.id === payment.id) return false
            if (payment.programmeEnrolmentId) {
              return p.programmeEnrolmentId === payment.programmeEnrolmentId
            }
            return false
          })
          .reduce((sum, p) => sum + ngnToKobo(p.amount), 0)

        // Check if this enrolment/payment already incremented monthly volume
        const existingVolumeEntries = await tx
          .select({ id: partnerCommissionLedger.id, programmeEnrolmentId: partnerCommissionLedger.programmeEnrolmentId })
          .from(partnerCommissionLedger)
          .where(
            and(
              eq(partnerCommissionLedger.partnerId, attribution.partnerId),
              eq(partnerCommissionLedger.studentUserId, payment.userId),
              eq(partnerCommissionLedger.entryCategory, "referral_commission"),
              eq(partnerCommissionLedger.entryType, "earn"),
              eq(partnerCommissionLedger.countsTowardMonthlyVolume, true),
              ne(partnerCommissionLedger.status, "reversed"),
            ),
          )

        const alreadyCountedForEnrolment = payment.programmeEnrolmentId
          ? existingVolumeEntries.some((e) => e.programmeEnrolmentId === payment.programmeEnrolmentId)
          : false

        const qual = determinePaymentQualification({
          totalTuitionKobo: applicableTuitionKobo,
          previouslyClearedKobo,
          currentPaymentKobo: clearedAmountKobo,
          alreadyCountedInVolume: alreadyCountedForEnrolment,
        })

        // Count distinct qualifying students already counted in this calendar month
        const monthlyQualifyingRows = await tx.execute(
          sql`
            SELECT COUNT(DISTINCT student_user_id)::int AS cnt
            FROM partner_commission_ledger
            WHERE partner_id = ${attribution.partnerId}
              AND calculation_month = ${calculationMonth}
              AND entry_category = 'referral_commission'
              AND entry_type = 'earn'
              AND counts_toward_monthly_volume = true
              AND status <> 'reversed'
          `,
        )
        const currentMonthlyCount = Number((monthlyQualifyingRows.rows[0] as any)?.cnt || 0)

        // Ensure same student isn't counted twice in the same month if buying multiple courses
        const studentAlreadyCountedThisMonth = await tx
          .select({ id: partnerCommissionLedger.id })
          .from(partnerCommissionLedger)
          .where(
            and(
              eq(partnerCommissionLedger.partnerId, attribution.partnerId),
              eq(partnerCommissionLedger.studentUserId, payment.userId),
              eq(partnerCommissionLedger.calculationMonth, calculationMonth),
              eq(partnerCommissionLedger.entryCategory, "referral_commission"),
              eq(partnerCommissionLedger.entryType, "earn"),
              eq(partnerCommissionLedger.countsTowardMonthlyVolume, true),
              ne(partnerCommissionLedger.status, "reversed"),
            ),
          )
          .limit(1)

        const countsTowardVolume = qual.countsTowardMonthlyVolume && studentAlreadyCountedThisMonth.length === 0
        const bracket = resolveMarginalBracketForNextStudent(currentMonthlyCount, bracketRules)

        // Check category-switching guard (D7a)
        let entryStatus = initialStatus
        let disputeNote: string | null = null
        if (programmeCode === "CAREER_READINESS" && settings.categorySwitchingPolicy === "pending_admin_approval") {
          const priorSkillEnrolment = await tx
            .select({ id: programmeEnrolments.id })
            .from(programmeEnrolments)
            .innerJoin(academicProgrammes, eq(programmeEnrolments.programmeId, academicProgrammes.id))
            .where(
              and(
                eq(programmeEnrolments.studentId, payment.userId),
                eq(academicProgrammes.code, "SKILL_ACQUISITION"),
              ),
            )
            .limit(1)
          if (priorSkillEnrolment.length > 0) {
            entryStatus = "pending"
            disputeNote = "Held pending D7a category-switching policy approval (Skill Acquisition -> Career Readiness)."
          }
        }

        const commissionKobo = calculateCommissionKobo(clearedAmountKobo, bracket.ratePct)
        if (commissionKobo > 0) {
          const [insertedRef] = await tx
            .insert(partnerCommissionLedger)
            .values({
              partnerId: attribution.partnerId,
              studentUserId: payment.userId,
              programmeEnrolmentId: payment.programmeEnrolmentId ?? null,
              paymentId: payment.id,
              paymentReference: payment.reference,
              courseId: payment.courseId ?? null,
              groupQuoteId,
              ruleId: bracket.ruleId,
              ruleVersion: bracket.ruleVersion,
              entryCategory: "referral_commission",
              entryType: "earn",
              calculationMonth,
              bracketPosition: countsTowardVolume ? bracket.ordinalSlot : null,
              countsTowardMonthlyVolume: countsTowardVolume,
              originalTuitionAmount: koboToNgnString(originalTuitionKobo),
              approvedDiscountAmount: koboToNgnString(discountKobo),
              eligiblePaymentAmount: koboToNgnString(clearedAmountKobo),
              commissionRatePct: bracket.ratePct.toFixed(2),
              commissionAmount: koboToNgnString(commissionKobo),
              currency: payment.currency || "NGN",
              status: entryStatus,
              disputeNote,
              eligibleAt: entryStatus === "available" ? now : eligibleAt,
              calculatedAt: now,
              createdAt: now,
            })
            .onConflictDoNothing()
            .returning({ id: partnerCommissionLedger.id })

          referralLedgerId = insertedRef?.id
        }
      }
    }

    // -------------------------------------------------------------------------
    // 2. Venue Partner Facility Share (D6):
    //    Exclusively 10% on physical/hybrid Career Readiness learners at linked campus
    // -------------------------------------------------------------------------
    if (
      programmeCode === "CAREER_READINESS" &&
      enrolment &&
      (enrolment.deliveryArrangement === "hybrid" || enrolment.deliveryArrangement === "physical") &&
      campusRow?.venuePartnerId
    ) {
      const [venuePartner] = await tx
        .select()
        .from(partnerProfiles)
        .where(eq(partnerProfiles.id, campusRow.venuePartnerId))
        .limit(1)

      if (
        venuePartner &&
        venuePartner.status === "active" &&
        Array.isArray(venuePartner.approvedModels) &&
        venuePartner.approvedModels.includes("venue")
      ) {
        const venueRule = activeRules.find((r) => r.ruleCategory === "venue_share")
        const venueRatePct = venueRule ? Number(venueRule.ratePct) : PARTNER_COMMERCIAL_CONSTANTS.VENUE_SHARE_RATE_PCT
        const venueCommissionKobo = calculateCommissionKobo(clearedAmountKobo, venueRatePct)

        if (venueCommissionKobo > 0) {
          const [insertedVenue] = await tx
            .insert(partnerCommissionLedger)
            .values({
              partnerId: venuePartner.id,
              studentUserId: payment.userId,
              programmeEnrolmentId: payment.programmeEnrolmentId ?? null,
              paymentId: payment.id,
              paymentReference: payment.reference,
              courseId: payment.courseId ?? null,
              groupQuoteId,
              ruleId: venueRule?.id ?? null,
              ruleVersion: venueRule?.version ?? 1,
              entryCategory: "venue_share",
              entryType: "earn",
              calculationMonth,
              bracketPosition: null,
              countsTowardMonthlyVolume: false,
              originalTuitionAmount: koboToNgnString(originalTuitionKobo),
              approvedDiscountAmount: koboToNgnString(discountKobo),
              eligiblePaymentAmount: koboToNgnString(clearedAmountKobo),
              commissionRatePct: venueRatePct.toFixed(2),
              commissionAmount: koboToNgnString(venueCommissionKobo),
              currency: payment.currency || "NGN",
              status: initialStatus,
              eligibleAt: initialStatus === "available" ? now : eligibleAt,
              calculatedAt: now,
              createdAt: now,
            })
            .onConflictDoNothing()
            .returning({ id: partnerCommissionLedger.id })

          venueLedgerId = insertedVenue?.id
        }
      }
    }

    return {
      processed: Boolean(referralLedgerId || venueLedgerId),
      referralLedgerId,
      venueLedgerId,
    }
  })
}

export async function processPartnerCommissionReversal(params: {
  paymentId: string
  refundAmountNgn?: number
  reason?: string
  actorId?: string | null
}): Promise<{ reversedCount: number; reversalLedgerIds: string[] }> {
  const db = getDrizzleDb()

  return db.transaction(async (tx) => {
    const earnRows = await tx
      .select()
      .from(partnerCommissionLedger)
      .where(
        and(
          eq(partnerCommissionLedger.paymentId, params.paymentId),
          eq(partnerCommissionLedger.entryType, "earn"),
        ),
      )

    if (earnRows.length === 0) {
      return { reversedCount: 0, reversalLedgerIds: [] }
    }

    const now = new Date()
    const calculationMonth = getCalculationMonthKey(now)
    const reversalLedgerIds: string[] = []

    for (const earn of earnRows) {
      await tx.execute(sql`SELECT id FROM partner_profiles WHERE id = ${earn.partnerId} FOR UPDATE`)

      const earnKobo = ngnToKobo(earn.commissionAmount)
      let reversalKobo = earnKobo
      if (typeof params.refundAmountNgn === "number" && params.refundAmountNgn > 0) {
        const refundKobo = ngnToKobo(params.refundAmountNgn)
        const eligibleKobo = ngnToKobo(earn.eligiblePaymentAmount)
        if (refundKobo < eligibleKobo) {
          reversalKobo = Math.min(
            earnKobo,
            calculateCommissionKobo(refundKobo, Number(earn.commissionRatePct)),
          )
        }
      }

      if (reversalKobo <= 0) continue

      const [insertedReversal] = await tx
        .insert(partnerCommissionLedger)
        .values({
          partnerId: earn.partnerId,
          studentUserId: earn.studentUserId,
          programmeEnrolmentId: earn.programmeEnrolmentId,
          paymentId: earn.paymentId,
          paymentReference: earn.paymentReference,
          courseId: earn.courseId,
          groupQuoteId: earn.groupQuoteId,
          ruleId: earn.ruleId,
          ruleVersion: earn.ruleVersion,
          entryCategory: earn.entryCategory,
          entryType: "reversal",
          parentLedgerId: earn.id,
          calculationMonth,
          bracketPosition: null,
          countsTowardMonthlyVolume: false,
          originalTuitionAmount: earn.originalTuitionAmount,
          approvedDiscountAmount: earn.approvedDiscountAmount,
          eligiblePaymentAmount:
            typeof params.refundAmountNgn === "number"
              ? koboToNgnString(-ngnToKobo(params.refundAmountNgn))
              : koboToNgnString(-ngnToKobo(earn.eligiblePaymentAmount)),
          commissionRatePct: earn.commissionRatePct,
          commissionAmount: koboToNgnString(-reversalKobo),
          currency: earn.currency,
          status: "reversed",
          disputeNote: params.reason || "Commission reversed due to payment refund.",
          calculatedAt: now,
          createdAt: now,
        })
        .onConflictDoNothing()
        .returning({ id: partnerCommissionLedger.id })

      if (insertedReversal) {
        reversalLedgerIds.push(insertedReversal.id)

        // Only mark parent earn row as 'reversed' if it has not already been paid out;
        // if already 'paid', keep historical status 'paid' and let negative reversal offset future balance (D9).
        if (earn.status === "pending" || earn.status === "approved" || earn.status === "available") {
          await tx
            .update(partnerCommissionLedger)
            .set({ status: "reversed" })
            .where(eq(partnerCommissionLedger.id, earn.id))
        }

        await recordPartnerAuditLog(
          {
            actorId: params.actorId ?? null,
            actorRole: params.actorId ? "admin" : "system",
            partnerId: earn.partnerId,
            action: "partner_commission_reversed",
            entityType: "partner_commission_ledger",
            entityId: insertedReversal.id,
            beforeState: { parentLedgerId: earn.id, parentStatus: earn.status, amount: earn.commissionAmount },
            afterState: { reversalLedgerId: insertedReversal.id, reversalAmount: koboToNgnString(-reversalKobo) },
            metadata: { paymentId: earn.paymentId, reason: params.reason || "refund" },
          },
          tx,
        )
      }
    }

    return {
      reversedCount: reversalLedgerIds.length,
      reversalLedgerIds,
    }
  })
}
