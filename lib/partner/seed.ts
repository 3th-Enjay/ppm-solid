/**
 * Idempotent Seed Helpers for Partner Onboarding Steps & Default Marginal Bracket Rules
 */

import { getDrizzleDb } from "@/db/client"
import { partnerCommissionRules, partnerOnboardingSteps } from "@/db/schema"
import { DEFAULT_PARTNER_ONBOARDING_STEPS, PARTNER_COMMERCIAL_CONSTANTS } from "./constants"

export async function ensurePartnerFoundationSeeded(): Promise<void> {
  const db = getDrizzleDb()

  for (const step of DEFAULT_PARTNER_ONBOARDING_STEPS) {
    await db
      .insert(partnerOnboardingSteps)
      .values({
        stepKey: step.stepKey,
        title: step.title,
        description: step.description,
        displayOrder: step.displayOrder,
        gateType: step.gateType,
        isActive: true,
      })
      .onConflictDoNothing({ target: partnerOnboardingSteps.stepKey })
  }

  const existingRules = await db.select({ id: partnerCommissionRules.id }).from(partnerCommissionRules).limit(1)
  if (existingRules.length === 0) {
    for (const [idx, bracket] of PARTNER_COMMERCIAL_CONSTANTS.MONTHLY_MARGINAL_BRACKETS.entries()) {
      await db.insert(partnerCommissionRules).values({
        version: 1,
        name: `Referral ${bracket.label}`,
        ruleCategory: "referral_bracket",
        priority: 100 + idx,
        minMonthlyQualifyingStudents: bracket.minStudents,
        maxMonthlyQualifyingStudents: bracket.maxStudents,
        ratePct: bracket.ratePct.toFixed(2),
        calculationBasis: "gross_cleared_tuition",
        isActive: true,
      })
    }

    await db.insert(partnerCommissionRules).values({
      version: 1,
      name: "Venue Partner Facility Share (Career Readiness Hybrid/Physical)",
      ruleCategory: "venue_share",
      priority: 200,
      ratePct: PARTNER_COMMERCIAL_CONSTANTS.VENUE_SHARE_RATE_PCT.toFixed(2),
      calculationBasis: "gross_cleared_tuition",
      isActive: true,
    })
  }
}
