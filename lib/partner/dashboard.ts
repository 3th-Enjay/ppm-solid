/**
 * Partner Portal Query, Onboarding, KYC & Privacy-Safe DTO Services
 *
 * Security invariants:
 * - Every query derives partnerId strictly from the authenticated user.id.
 * - Referred student DTOs never expose student email, phone, password, OTP, DOB, or guardian PII.
 * - All monetary totals are computed in integer kobo and converted cleanly to NGN.
 */

import { and, asc, desc, eq, inArray } from "drizzle-orm"
import { getDrizzleDb } from "@/db/client"
import {
  academicProgrammes,
  courses,
  enrollments,
  partnerAttributions,
  partnerCommissionLedger,
  partnerKycSubmissions,
  partnerMarketingResources,
  partnerOnboardingProgress,
  partnerOnboardingSteps,
  partnerPayoutRequests,
  partnerProfiles,
  partnerReferralClicks,
  partnerReferralLinks,
  payments,
  programmeEnrolments,
  users,
} from "@/db/schema"
import { resolveAppUrl } from "@/lib/email"
import { recordPartnerAuditLog } from "./audit"
import { getCalculationMonthKey, resolveMarginalBracketForNextStudent } from "./commission-engine"
import { PARTNER_COMMERCIAL_CONSTANTS } from "./constants"
import { koboToNgnNumber, ngnToKobo } from "./money"
import { PartnerWorkflowError } from "./provisioning"
import { ensurePartnerFoundationSeeded } from "./seed"
import { getPartnerSystemSettings } from "./settings"

export function toPrivacySafeStudentName(fullName: string | null | undefined): string {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "SkillUp Learner"
  if (parts.length === 1) return parts[0]
  const lastInitial = parts[parts.length - 1][0]?.toUpperCase() || ""
  return `${parts[0]} ${lastInitial}.`
}

export function toPrivacySafeStudentRef(studentUserId: string): string {
  return `STU-${studentUserId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase()}`
}

export function resolveDateFilterWindow(params: {
  range?: string | null
  from?: string | null
  to?: string | null
  now?: Date
}): { start: Date | null; end: Date } {
  const now = params.now ?? new Date()
  const end = params.to ? new Date(params.to) : now
  const range = (params.range || "30d").toLowerCase()

  if (range === "all") return { start: null, end }
  if (range === "today") {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    return { start, end }
  }
  if (range === "7d") {
    return { start: new Date(now.getTime() - 7 * 86400 * 1000), end }
  }
  if (range === "30d") {
    return { start: new Date(now.getTime() - 30 * 86400 * 1000), end }
  }
  if (range === "this_month") {
    return { start: new Date(now.getFullYear(), now.getMonth(), 1), end }
  }
  if (range === "last_month") {
    return {
      start: new Date(now.getFullYear(), now.getMonth() - 1, 1),
      end: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999),
    }
  }
  if (range === "custom" && params.from) {
    return { start: new Date(params.from), end }
  }
  return { start: new Date(now.getTime() - 30 * 86400 * 1000), end }
}

async function requirePartnerProfile(userId: string) {
  const db = getDrizzleDb()
  const [profile] = await db
    .select()
    .from(partnerProfiles)
    .where(eq(partnerProfiles.userId, userId))
    .limit(1)

  if (!profile) {
    throw new PartnerWorkflowError("Partner profile not found for this account", 404)
  }
  return profile
}

export function computeWalletSummaryFromLedger(
  ledgerRows: Array<typeof partnerCommissionLedger.$inferSelect>,
  payoutRequests: Array<typeof partnerPayoutRequests.$inferSelect>,
) {
  let accruedKobo = 0
  let pendingKobo = 0
  let unlockedEarnKobo = 0
  let reversalOffsetKobo = 0
  let reversedKobo = 0
  let venueShareKobo = 0
  let referralKobo = 0

  for (const row of ledgerRows) {
    const kobo = ngnToKobo(row.commissionAmount)
    if (row.entryType === "earn") {
      accruedKobo += kobo
      if (row.entryCategory === "venue_share") venueShareKobo += kobo
      if (row.entryCategory === "referral_commission") referralKobo += kobo

      if (row.status === "pending") {
        pendingKobo += kobo
      } else if (
        row.status === "approved" ||
        row.status === "available" ||
        row.status === "withdrawal_requested" ||
        row.status === "processing" ||
        row.status === "paid"
      ) {
        unlockedEarnKobo += kobo
      }
    } else if (row.entryType === "reversal") {
      reversedKobo += Math.abs(kobo)
      // Negative reversal offsets wallet if parent was not already excluded as unpaid-'reversed'
      // (i.e. parent was 'paid', or negative manual adjustment without a reversed parent).
      if (kobo < 0) {
        const parent = row.parentLedgerId
          ? ledgerRows.find((r) => r.id === row.parentLedgerId)
          : undefined
        if (!parent || parent.status !== "reversed") {
          reversalOffsetKobo += kobo
        }
      }
    }
  }

  let withdrawalRequestedKobo = 0
  let paidOutKobo = 0
  for (const req of payoutRequests) {
    const reqKobo = ngnToKobo(req.requestedAmount)
    if (["requested", "under_review", "approved", "processing"].includes(req.status)) {
      withdrawalRequestedKobo += reqKobo
    } else if (req.status === "paid") {
      paidOutKobo += reqKobo
    }
  }

  // Exact wallet balance invariant: unlocked earnings - settled payouts - active withdrawals + post-payout/manual reversal offsets
  const netAvailableKobo =
    unlockedEarnKobo - paidOutKobo - withdrawalRequestedKobo + reversalOffsetKobo

  return {
    accruedNgn: koboToNgnNumber(accruedKobo),
    pendingNgn: koboToNgnNumber(pendingKobo),
    availableNgn: koboToNgnNumber(netAvailableKobo),
    withdrawalRequestedNgn: koboToNgnNumber(withdrawalRequestedKobo),
    paidOutNgn: koboToNgnNumber(paidOutKobo),
    reversedNgn: koboToNgnNumber(reversedKobo),
    referralEarnedNgn: koboToNgnNumber(referralKobo),
    venueShareEarnedNgn: koboToNgnNumber(venueShareKobo),
  }
}

export async function getPartnerStudentsData(
  userId: string,
  filters?: { status?: string; search?: string },
) {
  const profile = await requirePartnerProfile(userId)
  const db = getDrizzleDb()

  const attributions = await db
    .select()
    .from(partnerAttributions)
    .where(eq(partnerAttributions.partnerId, profile.id))
    .orderBy(desc(partnerAttributions.attributedAt))

  if (attributions.length === 0) {
    return { students: [], counts: { total: 0, unpaid: 0, partiallyPaid: 0, paid: 0 } }
  }

  const studentIds = attributions.map((a) => a.studentUserId)

  const [studentUsers, progEnrolments, courseEnrolments, studentPayments, ledgerRows, allProgrammes, allCourses] =
    await Promise.all([
      db
        .select({ id: users.id, name: users.name, createdAt: users.createdAt })
        .from(users)
        .where(inArray(users.id, studentIds)),
      db.select().from(programmeEnrolments).where(inArray(programmeEnrolments.studentId, studentIds)),
      db.select().from(enrollments).where(inArray(enrollments.userId, studentIds)),
      db.select().from(payments).where(inArray(payments.userId, studentIds)),
      db
        .select()
        .from(partnerCommissionLedger)
        .where(eq(partnerCommissionLedger.partnerId, profile.id)),
      db.select().from(academicProgrammes),
      db.select({ id: courses.id, title: courses.title, priceNgn: courses.priceNgn }).from(courses),
    ])

  const userMap = new Map(studentUsers.map((u) => [u.id, u]))
  const progMap = new Map(allProgrammes.map((p) => [p.id, p]))
  const courseMap = new Map(allCourses.map((c) => [c.id, c]))

  const students = attributions.map((attr) => {
    const stu = userMap.get(attr.studentUserId)
    const stuProgEnrols = progEnrolments.filter((e) => e.studentId === attr.studentUserId)
    const stuCourseEnrols = courseEnrolments.filter((e) => e.userId === attr.studentUserId)
    const stuPayments = studentPayments.filter((p) => p.userId === attr.studentUserId)
    const stuLedger = ledgerRows.filter((l) => l.studentUserId === attr.studentUserId)

    const primaryEnrol = stuProgEnrols[0]
    const prog = primaryEnrol ? progMap.get(primaryEnrol.programmeId) : null
    const meta = (primaryEnrol?.metadata as Record<string, any>) || {}

    const completedPayments = stuPayments.filter((p) => p.status === "completed" || p.status === "success")
    const refundedPayments = stuPayments.filter((p) => p.status === "refunded")
    const pendingPayments = stuPayments.filter((p) =>
      ["pending", "processing", "manual_review"].includes(p.status),
    )

    const amountReceivedKobo = completedPayments.reduce((s, p) => s + ngnToKobo(p.amount), 0)
    let totalTuitionKobo = 0
    if (typeof meta.tuitionFeeNgn === "number" && meta.tuitionFeeNgn > 0) {
      totalTuitionKobo = ngnToKobo(meta.tuitionFeeNgn)
    } else if (prog?.code === "CAREER_READINESS") {
      totalTuitionKobo = ngnToKobo(150000)
    } else if (stuPayments[0]?.courseId && courseMap.get(stuPayments[0].courseId)) {
      const c = courseMap.get(stuPayments[0].courseId)!
      totalTuitionKobo = ngnToKobo(c.priceNgn > 0 ? c.priceNgn : 50000)
    } else if (prog?.code === "SKILL_ACQUISITION") {
      totalTuitionKobo = ngnToKobo(50000)
    } else if (amountReceivedKobo > 0) {
      totalTuitionKobo = amountReceivedKobo
    }

    const outstandingKobo = Math.max(0, totalTuitionKobo - amountReceivedKobo)
    const percentagePaid =
      totalTuitionKobo > 0 ? Math.min(100, Math.round((amountReceivedKobo / totalTuitionKobo) * 100)) : 0

    let paymentStatus: "unpaid" | "partially_paid" | "paid" | "refunded" = "unpaid"
    if (refundedPayments.length > 0 && amountReceivedKobo === 0) {
      paymentStatus = "refunded"
    } else if (amountReceivedKobo > 0 && totalTuitionKobo > 0 && amountReceivedKobo < totalTuitionKobo) {
      paymentStatus = "partially_paid"
    } else if (amountReceivedKobo > 0 && (totalTuitionKobo === 0 || amountReceivedKobo >= totalTuitionKobo)) {
      paymentStatus = "paid"
    }

    let accruedKobo = 0
    let pendingCommKobo = 0
    let availableCommKobo = 0
    let reversedCommKobo = 0
    for (const row of stuLedger) {
      const k = ngnToKobo(row.commissionAmount)
      if (row.entryType === "earn") {
        accruedKobo += k
        if (row.status === "pending") pendingCommKobo += k
        if (row.status === "approved" || row.status === "available" || row.status === "paid") {
          availableCommKobo += k
        }
      } else if (row.entryType === "reversal") {
        reversedCommKobo += Math.abs(k)
      }
    }

    let referralStatus = "registered"
    if (attr.status === "ineligible" || attr.status === "voided") {
      referralStatus = "ineligible"
    } else if (paymentStatus === "refunded") {
      referralStatus = "refunded"
    } else if (primaryEnrol && ["withdrawn", "suspended"].includes(primaryEnrol.status)) {
      referralStatus = "cancelled"
    } else if (availableCommKobo > 0) {
      referralStatus = "commission_earned"
    } else if (pendingCommKobo > 0) {
      referralStatus = "commission_pending"
    } else if (paymentStatus === "paid") {
      referralStatus = "paid"
    } else if (paymentStatus === "partially_paid") {
      referralStatus = "partially_paid"
    } else if (pendingPayments.length > 0 || (primaryEnrol && primaryEnrol.status === "pending_payment")) {
      referralStatus = "payment_pending"
    } else if (stuProgEnrols.length > 0 || stuCourseEnrols.length > 0) {
      referralStatus = "enrolled"
    }

    const courseTitle =
      stuCourseEnrols[0] && courseMap.get(stuCourseEnrols[0].courseId)?.title
        ? courseMap.get(stuCourseEnrols[0].courseId)!.title
        : null

    return {
      attributionId: attr.id,
      studentRef: toPrivacySafeStudentRef(attr.studentUserId),
      displayName: toPrivacySafeStudentName(stu?.name),
      registeredAt: attr.attributedAt,
      programmeCode: prog?.code ?? null,
      programmeName: prog?.name ?? (courseTitle ? "Skill Acquisition" : "Pending Programme Selection"),
      courseTitle,
      enrolledAt: primaryEnrol?.enrolledAt || stuCourseEnrols[0]?.enrolledAt || primaryEnrol?.createdAt || null,
      paymentStatus,
      referralStatus,
      totalTuitionNgn: koboToNgnNumber(totalTuitionKobo),
      amountReceivedNgn: koboToNgnNumber(amountReceivedKobo),
      outstandingBalanceNgn: koboToNgnNumber(outstandingKobo),
      percentagePaid,
      commissionAccruedNgn: koboToNgnNumber(accruedKobo),
      commissionPendingNgn: koboToNgnNumber(pendingCommKobo),
      commissionAvailableNgn: koboToNgnNumber(availableCommKobo),
      commissionReversedNgn: koboToNgnNumber(reversedCommKobo),
    }
  })

  const filtered = students.filter((s) => {
    if (filters?.status && filters.status !== "all") {
      if (s.referralStatus !== filters.status && s.paymentStatus !== filters.status) return false
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase()
      if (
        !s.displayName.toLowerCase().includes(q) &&
        !s.studentRef.toLowerCase().includes(q) &&
        !s.programmeName.toLowerCase().includes(q)
      ) {
        return false
      }
    }
    return true
  })

  return {
    students: filtered,
    counts: {
      total: students.length,
      unpaid: students.filter((s) => s.paymentStatus === "unpaid").length,
      partiallyPaid: students.filter((s) => s.paymentStatus === "partially_paid").length,
      paid: students.filter((s) => s.paymentStatus === "paid").length,
    },
  }
}

export async function getPartnerOverviewData(
  userId: string,
  rangeParams?: { range?: string | null; from?: string | null; to?: string | null },
) {
  const profile = await requirePartnerProfile(userId)
  const db = getDrizzleDb()
  const { start, end } = resolveDateFilterWindow(rangeParams || {})

  const [links, clicks, attributions, ledgerRows, payoutRequests, studentsResult, onboarding] =
    await Promise.all([
      db.select().from(partnerReferralLinks).where(eq(partnerReferralLinks.partnerId, profile.id)),
      db.select().from(partnerReferralClicks).where(eq(partnerReferralClicks.partnerId, profile.id)),
      db.select().from(partnerAttributions).where(eq(partnerAttributions.partnerId, profile.id)),
      db.select().from(partnerCommissionLedger).where(eq(partnerCommissionLedger.partnerId, profile.id)),
      db.select().from(partnerPayoutRequests).where(eq(partnerPayoutRequests.partnerId, profile.id)),
      getPartnerStudentsData(userId),
      getPartnerOnboardingData(userId),
    ])

  const defaultLink = links.find((l) => l.isDefault) || links[0] || null
  const appUrl = resolveAppUrl()
  const defaultReferralUrl = defaultLink
    ? `${appUrl}${defaultLink.targetPath}?ref=${encodeURIComponent(defaultLink.referralCode)}`
    : `${appUrl}/register?ref=${encodeURIComponent(profile.partnerCode)}`

  const inRange = (d: Date) => (!start || d >= start) && d <= end
  const filteredClicks = clicks.filter((c) => inRange(new Date(c.createdAt)))
  const filteredAttributions = attributions.filter((a) => inRange(new Date(a.attributedAt)))

  const wallet = computeWalletSummaryFromLedger(ledgerRows, payoutRequests)
  const totalRevenueGeneratedNgn = studentsResult.students.reduce(
    (sum, s) => sum + s.amountReceivedNgn,
    0,
  )

  const currentMonth = getCalculationMonthKey()
  const monthQualifyingSet = new Set<string>()
  for (const row of ledgerRows) {
    if (
      row.calculationMonth === currentMonth &&
      row.entryCategory === "referral_commission" &&
      row.entryType === "earn" &&
      row.countsTowardMonthlyVolume &&
      row.status !== "reversed"
    ) {
      monthQualifyingSet.add(row.studentUserId)
    }
  }
  const qualifyingCount = monthQualifyingSet.size
  const activeBracket = resolveMarginalBracketForNextStudent(qualifyingCount)
  const nextBracketAt = qualifyingCount < 10 ? 11 : qualifyingCount < 30 ? 31 : null
  const remainingToNextBracket = nextBracketAt ? Math.max(0, nextBracketAt - qualifyingCount) : 0

  // Daily chart buckets
  const bucketMap = new Map<string, { date: string; clicks: number; registrations: number; commissionsNgn: number }>()
  const touchBucket = (d: Date) => {
    const key = d.toISOString().slice(0, 10)
    if (!bucketMap.has(key)) {
      bucketMap.set(key, { date: key, clicks: 0, registrations: 0, commissionsNgn: 0 })
    }
    return bucketMap.get(key)!
  }

  for (const c of filteredClicks) {
    touchBucket(new Date(c.createdAt)).clicks += 1
  }
  for (const a of filteredAttributions) {
    touchBucket(new Date(a.attributedAt)).registrations += 1
  }
  for (const l of ledgerRows) {
    const d = new Date(l.calculatedAt)
    if (inRange(d) && l.entryType === "earn") {
      touchBucket(d).commissionsNgn += koboToNgnNumber(ngnToKobo(l.commissionAmount))
    }
  }

  const timeSeries = Array.from(bucketMap.values()).sort((a, b) => a.date.localeCompare(b.date))

  return {
    profile,
    defaultReferralUrl,
    onboardingSummary: onboarding.summary,
    kpis: {
      totalClicks: filteredClicks.length,
      totalReferrals: attributions.filter((a) => a.status === "active").length,
      registeredStudents: studentsResult.counts.total,
      enrolledStudents: studentsResult.students.filter((s) => s.enrolledAt !== null).length,
      unpaidStudents: studentsResult.counts.unpaid,
      partiallyPaidStudents: studentsResult.counts.partiallyPaid,
      fullyPaidStudents: studentsResult.counts.paid,
      totalRevenueGeneratedNgn,
      ...wallet,
      conversionRatePct:
        filteredClicks.length > 0
          ? Math.round((filteredAttributions.length / filteredClicks.length) * 1000) / 10
          : 0,
    },
    currentMonthBracket: {
      month: currentMonth,
      qualifyingStudents: qualifyingCount,
      activeRatePct: activeBracket.ratePct,
      activeLabel: activeBracket.label,
      nextBracketAt,
      remainingToNextBracket,
    },
    timeSeries,
  }
}

export async function getPartnerEarningsData(userId: string) {
  const profile = await requirePartnerProfile(userId)
  const db = getDrizzleDb()
  const settings = await getPartnerSystemSettings()

  const [ledgerRows, payoutRequests, studentUsers] = await Promise.all([
    db
      .select()
      .from(partnerCommissionLedger)
      .where(eq(partnerCommissionLedger.partnerId, profile.id))
      .orderBy(desc(partnerCommissionLedger.calculatedAt)),
    db.select().from(partnerPayoutRequests).where(eq(partnerPayoutRequests.partnerId, profile.id)),
    db.select({ id: users.id, name: users.name }).from(users),
  ])

  const userMap = new Map(studentUsers.map((u) => [u.id, u.name]))
  const wallet = computeWalletSummaryFromLedger(ledgerRows, payoutRequests)
  const nowMs = Date.now()
  const disputeMs = settings.disputeWindowDays * 86400 * 1000

  const entries = ledgerRows.map((row) => ({
    id: row.id,
    calculatedAt: row.calculatedAt,
    calculationMonth: row.calculationMonth,
    studentRef: toPrivacySafeStudentRef(row.studentUserId),
    studentDisplayName: toPrivacySafeStudentName(userMap.get(row.studentUserId)),
    paymentReference: row.paymentReference,
    entryCategory: row.entryCategory,
    entryType: row.entryType,
    eligiblePaymentAmountNgn: koboToNgnNumber(ngnToKobo(row.eligiblePaymentAmount)),
    commissionRatePct: Number(row.commissionRatePct),
    commissionAmountNgn: koboToNgnNumber(ngnToKobo(row.commissionAmount)),
    countsTowardMonthlyVolume: row.countsTowardMonthlyVolume,
    bracketPosition: row.bracketPosition,
    status: row.status,
    disputeStatus: row.disputeStatus,
    disputeNote: row.disputeNote,
    canDispute:
      row.disputeStatus === "none" &&
      nowMs - new Date(row.calculatedAt).getTime() <= disputeMs,
  }))

  return {
    wallet,
    disputeWindowDays: settings.disputeWindowDays,
    entries,
  }
}

export async function submitPartnerLedgerDispute(params: {
  userId: string
  ledgerId: string
  disputeNote: string
}) {
  const profile = await requirePartnerProfile(params.userId)
  const settings = await getPartnerSystemSettings()
  const db = getDrizzleDb()

  const [entry] = await db
    .select()
    .from(partnerCommissionLedger)
    .where(
      and(
        eq(partnerCommissionLedger.id, params.ledgerId),
        eq(partnerCommissionLedger.partnerId, profile.id),
      ),
    )
    .limit(1)

  if (!entry) {
    throw new PartnerWorkflowError("Commission ledger entry not found", 404)
  }
  if (entry.disputeStatus !== "none") {
    throw new PartnerWorkflowError("This ledger entry already has a recorded dispute.", 409)
  }

  const ageMs = Date.now() - new Date(entry.calculatedAt).getTime()
  if (ageMs > settings.disputeWindowDays * 86400 * 1000) {
    throw new PartnerWorkflowError(
      `Disputes must be raised within ${settings.disputeWindowDays} days of statement visibility.`,
      400,
    )
  }

  const [updated] = await db
    .update(partnerCommissionLedger)
    .set({
      disputeStatus: "disputed",
      disputeNote: params.disputeNote.trim(),
    })
    .where(eq(partnerCommissionLedger.id, entry.id))
    .returning()

  await recordPartnerAuditLog({
    actorId: params.userId,
    actorRole: "partner",
    partnerId: profile.id,
    action: "partner_ledger_disputed",
    entityType: "partner_commission_ledger",
    entityId: entry.id,
    afterState: { disputeStatus: "disputed", disputeNote: params.disputeNote.trim() },
  })

  return updated
}

export async function getPartnerOnboardingData(userId: string) {
  await ensurePartnerFoundationSeeded()
  const profile = await requirePartnerProfile(userId)
  const db = getDrizzleDb()

  const [steps, progressRows, kycRows] = await Promise.all([
    db
      .select()
      .from(partnerOnboardingSteps)
      .where(eq(partnerOnboardingSteps.isActive, true))
      .orderBy(asc(partnerOnboardingSteps.displayOrder)),
    db
      .select()
      .from(partnerOnboardingProgress)
      .where(eq(partnerOnboardingProgress.partnerId, profile.id)),
    db
      .select()
      .from(partnerKycSubmissions)
      .where(eq(partnerKycSubmissions.partnerId, profile.id))
      .orderBy(desc(partnerKycSubmissions.createdAt)),
  ])

  const progressMap = new Map(progressRows.map((p) => [p.stepId, p.completedAt]))
  const enrichedSteps = steps.map((s) => ({
    ...s,
    completed: progressMap.has(s.id),
    completedAt: progressMap.get(s.id) ?? null,
  }))

  const linkGates = enrichedSteps.filter((s) => s.gateType === "link_activation")
  const completedLinkGates = linkGates.filter((s) => s.completed).length

  return {
    profile,
    steps: enrichedSteps,
    kycSubmissions: kycRows,
    summary: {
      totalSteps: enrichedSteps.length,
      completedSteps: enrichedSteps.filter((s) => s.completed).length,
      linkActivationGatesTotal: linkGates.length,
      linkActivationGatesCompleted: completedLinkGates,
      allLinkGatesComplete: linkGates.length === 0 || completedLinkGates === linkGates.length,
      kycStatus: profile.kycStatus,
      partnerStatus: profile.status,
    },
  }
}

export async function completePartnerOnboardingStep(params: {
  userId: string
  stepKey: string
}) {
  await ensurePartnerFoundationSeeded()
  const profile = await requirePartnerProfile(params.userId)
  const db = getDrizzleDb()

  const [step] = await db
    .select()
    .from(partnerOnboardingSteps)
    .where(and(eq(partnerOnboardingSteps.stepKey, params.stepKey), eq(partnerOnboardingSteps.isActive, true)))
    .limit(1)

  if (!step) {
    throw new PartnerWorkflowError("Onboarding step not found", 404)
  }

  await db
    .insert(partnerOnboardingProgress)
    .values({
      partnerId: profile.id,
      stepId: step.id,
    })
    .onConflictDoNothing()

  // Check if link activation gates are now complete -> promote onboarding -> active
  const settings = await getPartnerSystemSettings()
  const onboarding = await getPartnerOnboardingData(params.userId)

  const kycSatisfied = !settings.kycRequiredForActivation || profile.kycStatus === "verified"
  if (
    profile.status === "onboarding" &&
    onboarding.summary.allLinkGatesComplete &&
    kycSatisfied
  ) {
    const now = new Date()
    await db
      .update(partnerProfiles)
      .set({
        status: "active",
        onboardingCompletedAt: profile.onboardingCompletedAt ?? now,
        updatedAt: now,
      })
      .where(eq(partnerProfiles.id, profile.id))

    await recordPartnerAuditLog({
      actorId: params.userId,
      actorRole: "partner",
      partnerId: profile.id,
      action: "partner_onboarding_activated",
      entityType: "partner_profile",
      entityId: profile.id,
      beforeState: { status: "onboarding" },
      afterState: { status: "active" },
    })
  }

  return getPartnerOnboardingData(params.userId)
}

export async function submitPartnerKyc(params: {
  userId: string
  documentType: string
  documentNumber: string
  documentStorageUrl: string
  legalOrOrgName: string
}) {
  const profile = await requirePartnerProfile(params.userId)
  const db = getDrizzleDb()

  const rawNum = params.documentNumber.trim()
  const masked =
    rawNum.length > 4
      ? `${"*".repeat(rawNum.length - 4)}${rawNum.slice(-4)}`
      : `****${rawNum}`

  const [submission] = await db
    .insert(partnerKycSubmissions)
    .values({
      partnerId: profile.id,
      documentType: params.documentType.trim(),
      documentNumberMasked: masked,
      documentStorageUrl: params.documentStorageUrl.trim(),
      legalOrOrgName: params.legalOrOrgName.trim(),
      status: "pending",
    })
    .returning()

  await db
    .update(partnerProfiles)
    .set({ kycStatus: "pending_review", updatedAt: new Date() })
    .where(eq(partnerProfiles.id, profile.id))

  // Also mark kyc_verification onboarding step complete
  const [kycStep] = await db
    .select()
    .from(partnerOnboardingSteps)
    .where(eq(partnerOnboardingSteps.stepKey, "kyc_verification"))
    .limit(1)
  if (kycStep) {
    await db
      .insert(partnerOnboardingProgress)
      .values({ partnerId: profile.id, stepId: kycStep.id })
      .onConflictDoNothing()
  }

  await recordPartnerAuditLog({
    actorId: params.userId,
    actorRole: "partner",
    partnerId: profile.id,
    action: "partner_kyc_submitted",
    entityType: "partner_kyc_submission",
    entityId: submission.id,
    afterState: { documentType: submission.documentType, status: "pending" },
  })

  return submission
}

export async function listPublishedMarketingResources(userId: string) {
  const profile = await requirePartnerProfile(userId)
  const db = getDrizzleDb()
  const [resources, links] = await Promise.all([
    db
      .select()
      .from(partnerMarketingResources)
      .where(eq(partnerMarketingResources.isPublished, true))
      .orderBy(desc(partnerMarketingResources.createdAt)),
    db
      .select()
      .from(partnerReferralLinks)
      .where(eq(partnerReferralLinks.partnerId, profile.id)),
  ])

  const defaultLink = links.find((l) => l.isDefault) || links[0]
  const appUrl = resolveAppUrl()
  const referralUrl = defaultLink
    ? `${appUrl}${defaultLink.targetPath}?ref=${encodeURIComponent(defaultLink.referralCode)}`
    : `${appUrl}/register?ref=${encodeURIComponent(profile.partnerCode)}`

  return {
    referralUrl,
    partnerCode: profile.partnerCode,
    resources,
  }
}
