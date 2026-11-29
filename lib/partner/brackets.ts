/**
 * SkillUp Digitech Academy — Monthly Marginal Bracket & Venue-Share Reporting
 *
 * Implements Phase 7 visibility for D3 (three calendar-month marginal brackets:
 * 1–10 @ 10%, 11–30 @ 12.5%, 31+ @ 15%), D4 (50% deposits vs. 100% cleared volume),
 * and D6 (10% Venue Partner share on physical/hybrid Career Readiness learners).
 */

import { desc, eq } from "drizzle-orm"
import { getDrizzleDb } from "@/db/client"
import { campuses, partnerCommissionLedger, partnerProfiles } from "@/db/schema"
import { getCalculationMonthKey, resolveMarginalBracketForNextStudent } from "./commission-engine"
import { PARTNER_COMMERCIAL_CONSTANTS } from "./constants"
import { getPartnerStudentsData } from "./dashboard"
import { koboToNgnNumber, ngnToKobo } from "./money"
import { PartnerWorkflowError } from "./provisioning"

export type LedgerRowInput = Pick<
  typeof partnerCommissionLedger.$inferSelect,
  | "id"
  | "studentUserId"
  | "entryCategory"
  | "entryType"
  | "calculationMonth"
  | "bracketPosition"
  | "countsTowardMonthlyVolume"
  | "commissionRatePct"
  | "commissionAmount"
  | "status"
>

export interface LinkedCampusSummary {
  id: string
  name: string
  city: string
  isActive: boolean
}

export interface BracketTierBreakdown {
  bracketNumber: 1 | 2 | 3
  label: string
  rangeLabel: string
  ratePct: number
  qualifyingStudentsCount: number
  depositOnlyEntriesCount: number
  commissionEarnedNgn: number
}

export interface MonthlyBracketHistoryRow {
  month: string
  qualifyingStudentsCount: number
  peakRatePct: number
  bracket1Students: number
  bracket2Students: number
  bracket3Students: number
  referralCommissionNgn: number
  venueShareCommissionNgn: number
  reversedCommissionNgn: number
  totalNetCommissionNgn: number
}

export interface MonthlyBracketReport {
  currentMonth: string
  partnershipModel: string
  activeBracket: {
    ratePct: number
    label: string
    ordinalSlot: number
  }
  qualifyingStudentsThisMonth: number
  partiallyPaidAwaitingCompletionCount: number
  progressToNextBracket: {
    currentInStage: number
    stageCapacity: number | null
    nextBracketNumber: 2 | 3 | null
    nextBracketRatePct: number | null
    nextUnlockAtStudent: number | null
    remainingToUnlock: number
    progressPct: number
  }
  currentMonthBrackets: BracketTierBreakdown[]
  venueShare: {
    isVenuePartner: boolean
    venueShareRatePct: number
    linkedCampuses: LinkedCampusSummary[]
    currentMonthVenueLearnersCount: number
    currentMonthVenueCommissionNgn: number
    allTimeVenueCommissionNgn: number
  }
  monthlyHistory: MonthlyBracketHistoryRow[]
}

function resolveBracketIndexForRow(row: LedgerRowInput): 0 | 1 | 2 {
  if (typeof row.bracketPosition === "number" && row.bracketPosition >= 1) {
    if (row.bracketPosition <= 10) return 0
    if (row.bracketPosition <= 30) return 1
    return 2
  }
  const rate = Number(row.commissionRatePct)
  if (rate >= 15) return 2
  if (rate >= 12.5) return 1
  return 0
}

function buildEmptyBracketBuckets(): BracketTierBreakdown[] {
  return PARTNER_COMMERCIAL_CONSTANTS.MONTHLY_MARGINAL_BRACKETS.map((b, idx) => ({
    bracketNumber: (idx + 1) as 1 | 2 | 3,
    label: b.label,
    rangeLabel: b.maxStudents === null ? `${b.minStudents}+` : `${b.minStudents}–${b.maxStudents}`,
    ratePct: b.ratePct,
    qualifyingStudentsCount: 0,
    depositOnlyEntriesCount: 0,
    commissionEarnedNgn: 0,
  }))
}

export function buildMonthlyBracketReport(params: {
  partnershipModel: string
  ledgerRows: LedgerRowInput[]
  partiallyPaidAwaitingCompletionCount: number
  linkedCampuses?: LinkedCampusSummary[]
  currentMonth?: string
}): MonthlyBracketReport {
  const currentMonth = params.currentMonth || getCalculationMonthKey()
  const linkedCampuses = params.linkedCampuses ?? []

  const monthMap = new Map<string, LedgerRowInput[]>()
  monthMap.set(currentMonth, [])
  for (const row of params.ledgerRows) {
    const m = row.calculationMonth || currentMonth
    const list = monthMap.get(m)
    if (list) list.push(row)
    else monthMap.set(m, [row])
  }

  let currentMonthBrackets = buildEmptyBracketBuckets()
  let currentMonthQualifyingCount = 0
  let currentMonthVenueLearnersCount = 0
  let currentMonthVenueCommissionKobo = 0
  let allTimeVenueCommissionKobo = 0

  const monthlyHistory: MonthlyBracketHistoryRow[] = []

  const sortedMonths = Array.from(monthMap.keys()).sort((a, b) => b.localeCompare(a))

  for (const month of sortedMonths) {
    const rows = monthMap.get(month) ?? []
    const qualifyingSet = new Set<string>()
    const bracketStudentSets: [Set<string>, Set<string>, Set<string>] = [
      new Set<string>(),
      new Set<string>(),
      new Set<string>(),
    ]
    const bracketCommissionKobo = [0, 0, 0]
    const bracketDepositCounts = [0, 0, 0]
    const venueStudentSet = new Set<string>()

    let referralNetKobo = 0
    let venueNetKobo = 0
    let reversedAbsKobo = 0
    let peakRatePct = 10

    for (const row of rows) {
      const amountKobo = ngnToKobo(row.commissionAmount)

      if (row.entryType === "reversal") {
        reversedAbsKobo += Math.abs(amountKobo)
        if (row.entryCategory === "referral_commission") {
          referralNetKobo += amountKobo
        } else if (row.entryCategory === "venue_share") {
          venueNetKobo += amountKobo
        }
        continue
      }

      // Earn entry
      if (row.entryCategory === "referral_commission") {
        referralNetKobo += amountKobo
        const bIdx = resolveBracketIndexForRow(row)

        if (row.status !== "reversed") {
          bracketCommissionKobo[bIdx] += amountKobo
          const rate = Number(row.commissionRatePct)
          if (rate > peakRatePct) peakRatePct = rate

          if (row.countsTowardMonthlyVolume) {
            qualifyingSet.add(row.studentUserId)
            bracketStudentSets[bIdx].add(row.studentUserId)
          } else {
            bracketDepositCounts[bIdx] += 1
          }
        }
      } else if (row.entryCategory === "venue_share") {
        venueNetKobo += amountKobo
        if (row.status !== "reversed") {
          venueStudentSet.add(row.studentUserId)
        }
      } else if (row.entryCategory === "manual_adjustment") {
        referralNetKobo += amountKobo
      }
    }

    allTimeVenueCommissionKobo += venueNetKobo

    const qualifyingCount = qualifyingSet.size
    const b1 = bracketStudentSets[0].size
    const b2 = bracketStudentSets[1].size
    const b3 = bracketStudentSets[2].size

    monthlyHistory.push({
      month,
      qualifyingStudentsCount: qualifyingCount,
      peakRatePct: qualifyingCount > 0 ? peakRatePct : 10,
      bracket1Students: b1,
      bracket2Students: b2,
      bracket3Students: b3,
      referralCommissionNgn: koboToNgnNumber(referralNetKobo),
      venueShareCommissionNgn: koboToNgnNumber(venueNetKobo),
      reversedCommissionNgn: koboToNgnNumber(reversedAbsKobo),
      totalNetCommissionNgn: koboToNgnNumber(referralNetKobo + venueNetKobo),
    })

    if (month === currentMonth) {
      currentMonthQualifyingCount = qualifyingCount
      currentMonthVenueLearnersCount = venueStudentSet.size
      currentMonthVenueCommissionKobo = venueNetKobo
      currentMonthBrackets = PARTNER_COMMERCIAL_CONSTANTS.MONTHLY_MARGINAL_BRACKETS.map((b, idx) => ({
        bracketNumber: (idx + 1) as 1 | 2 | 3,
        label: b.label,
        rangeLabel: b.maxStudents === null ? `${b.minStudents}+` : `${b.minStudents}–${b.maxStudents}`,
        ratePct: b.ratePct,
        qualifyingStudentsCount: bracketStudentSets[idx].size,
        depositOnlyEntriesCount: bracketDepositCounts[idx],
        commissionEarnedNgn: koboToNgnNumber(bracketCommissionKobo[idx]),
      }))
    }
  }

  const activeBracket = resolveMarginalBracketForNextStudent(currentMonthQualifyingCount)

  let progressToNextBracket: MonthlyBracketReport["progressToNextBracket"]
  if (currentMonthQualifyingCount < 10) {
    const remaining = 10 - currentMonthQualifyingCount
    progressToNextBracket = {
      currentInStage: currentMonthQualifyingCount,
      stageCapacity: 10,
      nextBracketNumber: 2,
      nextBracketRatePct: 12.5,
      nextUnlockAtStudent: 11,
      remainingToUnlock: remaining,
      progressPct: Math.round((currentMonthQualifyingCount / 10) * 100),
    }
  } else if (currentMonthQualifyingCount < 30) {
    const inStage = currentMonthQualifyingCount - 10
    const remaining = 30 - currentMonthQualifyingCount
    progressToNextBracket = {
      currentInStage: inStage,
      stageCapacity: 20,
      nextBracketNumber: 3,
      nextBracketRatePct: 15,
      nextUnlockAtStudent: 31,
      remainingToUnlock: remaining,
      progressPct: Math.round((inStage / 20) * 100),
    }
  } else {
    progressToNextBracket = {
      currentInStage: currentMonthQualifyingCount - 30,
      stageCapacity: null,
      nextBracketNumber: null,
      nextBracketRatePct: null,
      nextUnlockAtStudent: null,
      remainingToUnlock: 0,
      progressPct: 100,
    }
  }

  const hasVenueActivity =
    params.partnershipModel === "venue" ||
    linkedCampuses.length > 0 ||
    params.ledgerRows.some((r) => r.entryCategory === "venue_share")

  return {
    currentMonth,
    partnershipModel: params.partnershipModel,
    activeBracket: {
      ratePct: activeBracket.ratePct,
      label: activeBracket.label,
      ordinalSlot: activeBracket.ordinalSlot,
    },
    qualifyingStudentsThisMonth: currentMonthQualifyingCount,
    partiallyPaidAwaitingCompletionCount: Math.max(0, params.partiallyPaidAwaitingCompletionCount),
    progressToNextBracket,
    currentMonthBrackets,
    venueShare: {
      isVenuePartner: hasVenueActivity,
      venueShareRatePct: PARTNER_COMMERCIAL_CONSTANTS.VENUE_SHARE_RATE_PCT,
      linkedCampuses,
      currentMonthVenueLearnersCount,
      currentMonthVenueCommissionNgn: koboToNgnNumber(currentMonthVenueCommissionKobo),
      allTimeVenueCommissionNgn: koboToNgnNumber(allTimeVenueCommissionKobo),
    },
    monthlyHistory,
  }
}

export async function getPartnerBracketReportingData(userId: string): Promise<MonthlyBracketReport> {
  const db = getDrizzleDb()
  const [profile] = await db
    .select()
    .from(partnerProfiles)
    .where(eq(partnerProfiles.userId, userId))
    .limit(1)

  if (!profile) {
    throw new PartnerWorkflowError("Partner profile not found for this account", 404)
  }

  const [ledgerRows, studentsData, linkedCampuses] = await Promise.all([
    db
      .select()
      .from(partnerCommissionLedger)
      .where(eq(partnerCommissionLedger.partnerId, profile.id))
      .orderBy(desc(partnerCommissionLedger.calculatedAt)),
    getPartnerStudentsData(userId),
    db
      .select({
        id: campuses.id,
        name: campuses.name,
        city: campuses.city,
        isActive: campuses.isActive,
      })
      .from(campuses)
      .where(eq(campuses.venuePartnerId, profile.id)),
  ])

  return buildMonthlyBracketReport({
    partnershipModel: profile.approvedModels.includes("venue")
      ? "venue"
      : profile.approvedModels[0] || "referral",
    ledgerRows,
    partiallyPaidAwaitingCompletionCount: studentsData.counts.partiallyPaid,
    linkedCampuses,
  })
}
