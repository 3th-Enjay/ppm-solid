/**
 * Server-Validated Referral Tracking, Link Management & First-Touch Lifetime Attribution
 */

import crypto from "node:crypto"
import { and, desc, eq, gte, sql } from "drizzle-orm"
import { getDrizzleDb } from "@/db/client"
import {
  academicProgrammes,
  courses,
  partnerAttributionHistory,
  partnerAttributions,
  partnerCampaigns,
  partnerOnboardingProgress,
  partnerOnboardingSteps,
  partnerProfiles,
  partnerReferralClicks,
  partnerReferralLinks,
  users,
} from "@/db/schema"
import { getJwtSecret } from "@/lib/session-token"
import { recordPartnerAuditLog } from "./audit"
import {
  createReferralCookiePayload,
  readReferralCookieFromRequest,
  signReferralCookieValue,
} from "./attribution-cookie"
import { PARTNER_COMMERCIAL_CONSTANTS } from "./constants"
import { PartnerWorkflowError } from "./provisioning"
import { getPartnerSystemSettings } from "./settings"

export interface PreRegistrationReferralMeta {
  partnerId: string
  referralLinkId: string
  referralCode: string
  clickId: string | null
  source: "referral_link" | "assisted_invite_link"
  capturedAt: number
  expiresAt: number
}

export function hashTelemetryValue(rawValue: string): string {
  const salt = process.env.REFERRAL_TELEMETRY_SALT?.trim() || getJwtSecret()
  return crypto.createHmac("sha256", salt).update(rawValue).digest("hex").slice(0, 32)
}

export function normalizePhoneForComparison(phone: string | null | undefined): string {
  if (!phone) return ""
  const digits = phone.replace(/\D/g, "")
  if (digits.length >= 10) {
    return digits.slice(-10)
  }
  return digits
}

export function evaluateSelfReferral(params: {
  partnerUserId: string
  partnerEmail?: string | null
  partnerPhone?: string | null
  studentUserId?: string | null
  studentEmail?: string | null
  studentPhone?: string | null
}): { isSelfReferral: boolean; reason: string | null } {
  if (params.studentUserId && params.partnerUserId === params.studentUserId) {
    return { isSelfReferral: true, reason: "self_referral" }
  }
  if (
    params.partnerEmail &&
    params.studentEmail &&
    params.partnerEmail.trim().toLowerCase() === params.studentEmail.trim().toLowerCase()
  ) {
    return { isSelfReferral: true, reason: "self_referral" }
  }
  const pPhone = normalizePhoneForComparison(params.partnerPhone)
  const sPhone = normalizePhoneForComparison(params.studentPhone)
  if (pPhone.length >= 7 && sPhone.length >= 7 && pPhone === sPhone) {
    return { isSelfReferral: true, reason: "self_referral" }
  }
  return { isSelfReferral: false, reason: null }
}

export async function isPartnerEligibleForReferral(partnerId: string): Promise<{
  eligible: boolean
  reason?: string
  profile?: typeof partnerProfiles.$inferSelect
}> {
  const db = getDrizzleDb()
  const [profile] = await db
    .select()
    .from(partnerProfiles)
    .where(eq(partnerProfiles.id, partnerId))
    .limit(1)

  if (!profile) {
    return { eligible: false, reason: "partner_not_found" }
  }
  if (profile.status !== "active") {
    return { eligible: false, reason: `partner_${profile.status}`, profile }
  }

  const settings = await getPartnerSystemSettings()
  if (settings.kycRequiredForActivation && profile.kycStatus !== "verified") {
    return { eligible: false, reason: "partner_kyc_unverified", profile }
  }

  // Verify mandatory link_activation onboarding steps are complete
  const requiredSteps = await db
    .select({ id: partnerOnboardingSteps.id })
    .from(partnerOnboardingSteps)
    .where(
      and(
        eq(partnerOnboardingSteps.isActive, true),
        eq(partnerOnboardingSteps.gateType, "link_activation"),
      ),
    )

  if (requiredSteps.length > 0) {
    const completedRows = await db
      .select({ stepId: partnerOnboardingProgress.stepId })
      .from(partnerOnboardingProgress)
      .where(eq(partnerOnboardingProgress.partnerId, partnerId))
    const completedSet = new Set(completedRows.map((r) => r.stepId))
    const missing = requiredSteps.some((step) => !completedSet.has(step.id))
    if (missing) {
      return { eligible: false, reason: "partner_onboarding_incomplete", profile }
    }
  }

  return { eligible: true, profile }
}

export async function trackReferralVisit(params: {
  code: string
  landingPath?: string
  request: Request
}) {
  const normalizedCode = params.code.trim().toUpperCase()
  const db = getDrizzleDb()
  const settings = await getPartnerSystemSettings()

  const ipRaw =
    params.request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    params.request.headers.get("x-real-ip") ||
    "unknown"
  const uaRaw = params.request.headers.get("user-agent") || "unknown"
  const ipHash = hashTelemetryValue(ipRaw)
  const uaHash = hashTelemetryValue(uaRaw)
  const visitorFingerprintHash = hashTelemetryValue(`${ipRaw}|${uaRaw}`)
  const landingPath = params.landingPath?.slice(0, 120) || "/register"

  const [linkRow] = await db
    .select()
    .from(partnerReferralLinks)
    .where(eq(partnerReferralLinks.referralCode, normalizedCode))
    .limit(1)

  if (!linkRow || !linkRow.isActive) {
    await db.insert(partnerReferralClicks).values({
      referralCode: normalizedCode,
      visitorFingerprintHash,
      ipHash,
      userAgentHash: uaHash,
      landingPath,
      attributionEligible: false,
      ineligibleReason: "invalid_or_inactive_code",
    })
    return { valid: false as const, preserveExistingCookie: false }
  }

  const eligibility = await isPartnerEligibleForReferral(linkRow.partnerId)
  if (!eligibility.eligible || !eligibility.profile) {
    await db.insert(partnerReferralClicks).values({
      partnerId: linkRow.partnerId,
      referralLinkId: linkRow.id,
      referralCode: normalizedCode,
      visitorFingerprintHash,
      ipHash,
      userAgentHash: uaHash,
      landingPath,
      attributionEligible: false,
      ineligibleReason: eligibility.reason || "partner_not_active",
    })
    return { valid: false as const, preserveExistingCookie: false }
  }

  const partnerDisplayName =
    eligibility.profile.organisationName || `Partner ${eligibility.profile.partnerCode}`

  // Pre-registration First-Touch Lock (D7): do not overwrite valid existing cookie
  const existingCookie = readReferralCookieFromRequest(params.request)
  if (existingCookie && existingCookie.partnerId !== linkRow.partnerId) {
    await db.insert(partnerReferralClicks).values({
      partnerId: linkRow.partnerId,
      referralLinkId: linkRow.id,
      referralCode: normalizedCode,
      visitorFingerprintHash,
      ipHash,
      userAgentHash: uaHash,
      landingPath,
      attributionEligible: false,
      ineligibleReason: "existing_first_touch_cookie",
    })
    return {
      valid: true as const,
      preserveExistingCookie: true as const,
      partnerDisplayName,
    }
  }

  // Rapid click deduplication (10-minute window per fingerprint per link)
  const dedupCutoff = new Date(Date.now() - 10 * 60 * 1000)
  const [recentClick] = await db
    .select({ id: partnerReferralClicks.id })
    .from(partnerReferralClicks)
    .where(
      and(
        eq(partnerReferralClicks.referralLinkId, linkRow.id),
        eq(partnerReferralClicks.visitorFingerprintHash, visitorFingerprintHash),
        gte(partnerReferralClicks.createdAt, dedupCutoff),
      ),
    )
    .limit(1)

  const [click] = await db
    .insert(partnerReferralClicks)
    .values({
      partnerId: linkRow.partnerId,
      referralLinkId: linkRow.id,
      referralCode: normalizedCode,
      visitorFingerprintHash,
      ipHash,
      userAgentHash: uaHash,
      landingPath,
      attributionEligible: true,
      ineligibleReason: recentClick ? "dedup_repeat_visit" : null,
    })
    .returning()

  if (!recentClick) {
    await db
      .update(partnerReferralLinks)
      .set({
        clicksCount: sql`${partnerReferralLinks.clicksCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(partnerReferralLinks.id, linkRow.id))
  }

  const cookiePayload = createReferralCookiePayload({
    partnerId: linkRow.partnerId,
    referralLinkId: linkRow.id,
    referralCode: linkRow.referralCode,
    clickId: click.id,
    ttlDays: settings.attributionCookieTtlDays,
  })
  const cookieValue = signReferralCookieValue(cookiePayload)

  return {
    valid: true as const,
    preserveExistingCookie: false as const,
    cookieValue,
    ttlDays: settings.attributionCookieTtlDays,
    partnerDisplayName,
  }
}

export async function resolvePreRegistrationReferral(params: {
  request: Request
  fallbackRefCode?: string
}): Promise<PreRegistrationReferralMeta | null> {
  const cookiePayload = readReferralCookieFromRequest(params.request)
  if (cookiePayload) {
    const eligibility = await isPartnerEligibleForReferral(cookiePayload.partnerId)
    if (eligibility.eligible) {
      return {
        partnerId: cookiePayload.partnerId,
        referralLinkId: cookiePayload.referralLinkId,
        referralCode: cookiePayload.referralCode,
        clickId: cookiePayload.clickId,
        source: "referral_link",
        capturedAt: cookiePayload.capturedAt,
        expiresAt: cookiePayload.expiresAt,
      }
    }
  }

  const code = params.fallbackRefCode?.trim().toUpperCase()
  if (!code) return null

  const db = getDrizzleDb()
  const [linkRow] = await db
    .select()
    .from(partnerReferralLinks)
    .where(and(eq(partnerReferralLinks.referralCode, code), eq(partnerReferralLinks.isActive, true)))
    .limit(1)
  if (!linkRow) return null

  const eligibility = await isPartnerEligibleForReferral(linkRow.partnerId)
  if (!eligibility.eligible) return null

  const settings = await getPartnerSystemSettings()
  const nowMs = Date.now()
  return {
    partnerId: linkRow.partnerId,
    referralLinkId: linkRow.id,
    referralCode: linkRow.referralCode,
    clickId: null,
    source: linkRow.campaignId ? "assisted_invite_link" : "referral_link",
    capturedAt: nowMs,
    expiresAt: nowMs + settings.attributionCookieTtlDays * 24 * 60 * 60 * 1000,
  }
}

export async function bindStudentAttributionOnVerification(params: {
  studentUserId: string
  studentEmail: string
  studentPhone?: string | null
  referralMeta?: PreRegistrationReferralMeta | null
}) {
  if (!params.referralMeta) return null
  if (Date.now() > params.referralMeta.expiresAt) return null

  const db = getDrizzleDb()

  // First-touch lifetime lock: never overwrite existing attribution
  const [existing] = await db
    .select()
    .from(partnerAttributions)
    .where(eq(partnerAttributions.studentUserId, params.studentUserId))
    .limit(1)
  if (existing) {
    return existing
  }

  const eligibility = await isPartnerEligibleForReferral(params.referralMeta.partnerId)
  if (!eligibility.eligible || !eligibility.profile) {
    return null
  }

  const [partnerUser] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.id, eligibility.profile.userId))
    .limit(1)

  const selfCheck = evaluateSelfReferral({
    partnerUserId: eligibility.profile.userId,
    partnerEmail: partnerUser?.email,
    partnerPhone: eligibility.profile.phone,
    studentUserId: params.studentUserId,
    studentEmail: params.studentEmail,
    studentPhone: params.studentPhone,
  })

  const [created] = await db
    .insert(partnerAttributions)
    .values({
      studentUserId: params.studentUserId,
      partnerId: params.referralMeta.partnerId,
      referralLinkId: params.referralMeta.referralLinkId,
      clickId: params.referralMeta.clickId,
      attributionSource: params.referralMeta.source,
      status: selfCheck.isSelfReferral ? "ineligible" : "active",
      ineligibleReason: selfCheck.reason,
      attributedAt: new Date(),
    })
    .onConflictDoNothing({ target: partnerAttributions.studentUserId })
    .returning()

  if (created) {
    await db.insert(partnerAttributionHistory).values({
      attributionId: created.id,
      studentUserId: params.studentUserId,
      previousPartnerId: null,
      newPartnerId: created.partnerId,
      changedBy: params.studentUserId,
      reason: selfCheck.isSelfReferral
        ? "Initial attribution flagged ineligible (self_referral)."
        : `First-touch attribution via ${params.referralMeta.referralCode}.`,
    })
  }

  return created ?? null
}

export async function overrideStudentAttribution(params: {
  attributionId: string
  newPartnerId: string | null
  reason: string
  actor: { id: string; role: string }
}) {
  if (params.actor.role !== "admin") {
    throw new PartnerWorkflowError("Forbidden: Admin privileges required", 403)
  }
  if (!params.reason || params.reason.trim().length < 10) {
    throw new PartnerWorkflowError("Override reason must be at least 10 characters.", 400)
  }

  const db = getDrizzleDb()
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(partnerAttributions)
      .where(eq(partnerAttributions.id, params.attributionId))
      .limit(1)

    if (!existing) {
      throw new PartnerWorkflowError("Attribution record not found", 404)
    }

    if (params.newPartnerId) {
      const [targetPartner] = await tx
        .select()
        .from(partnerProfiles)
        .where(eq(partnerProfiles.id, params.newPartnerId))
        .limit(1)
      if (!targetPartner) {
        throw new PartnerWorkflowError("Target partner profile not found", 404)
      }
    }

    const now = new Date()
    const [updated] = await tx
      .update(partnerAttributions)
      .set({
        partnerId: params.newPartnerId ?? existing.partnerId,
        status: params.newPartnerId ? "active" : "voided",
        ineligibleReason: params.newPartnerId ? null : "admin_voided",
        attributionSource: "admin_override",
        updatedAt: now,
      })
      .where(eq(partnerAttributions.id, params.attributionId))
      .returning()

    await tx.insert(partnerAttributionHistory).values({
      attributionId: existing.id,
      studentUserId: existing.studentUserId,
      previousPartnerId: existing.partnerId,
      newPartnerId: params.newPartnerId,
      changedBy: params.actor.id,
      reason: params.reason.trim(),
    })

    await recordPartnerAuditLog(
      {
        actorId: params.actor.id,
        actorRole: params.actor.role,
        partnerId: params.newPartnerId ?? existing.partnerId,
        action: "partner_attribution_overridden",
        entityType: "partner_attribution",
        entityId: existing.id,
        beforeState: { partnerId: existing.partnerId, status: existing.status },
        afterState: { partnerId: updated.partnerId, status: updated.status },
        metadata: { reason: params.reason.trim() },
      },
      tx,
    )

    return updated
  })
}

export async function getPartnerProfileByUserId(userId: string) {
  const db = getDrizzleDb()
  const [profile] = await db
    .select()
    .from(partnerProfiles)
    .where(eq(partnerProfiles.userId, userId))
    .limit(1)
  return profile ?? null
}

export async function listPartnerLinksForUser(userId: string) {
  const profile = await getPartnerProfileByUserId(userId)
  if (!profile) {
    throw new PartnerWorkflowError("Partner profile not found", 404)
  }

  const db = getDrizzleDb()
  const [links, campaigns, attributions] = await Promise.all([
    db
      .select()
      .from(partnerReferralLinks)
      .where(eq(partnerReferralLinks.partnerId, profile.id))
      .orderBy(desc(partnerReferralLinks.isDefault), desc(partnerReferralLinks.createdAt)),
    db
      .select()
      .from(partnerCampaigns)
      .where(eq(partnerCampaigns.partnerId, profile.id))
      .orderBy(desc(partnerCampaigns.createdAt)),
    db
      .select({
        referralLinkId: partnerAttributions.referralLinkId,
        status: partnerAttributions.status,
      })
      .from(partnerAttributions)
      .where(eq(partnerAttributions.partnerId, profile.id)),
  ])

  const campaignMap = new Map(campaigns.map((c) => [c.id, c]))
  const regCounts = new Map<string, number>()
  for (const attr of attributions) {
    if (attr.referralLinkId && attr.status === "active") {
      regCounts.set(attr.referralLinkId, (regCounts.get(attr.referralLinkId) || 0) + 1)
    }
  }

  return {
    profile,
    links: links.map((link) => ({
      ...link,
      campaign: link.campaignId ? campaignMap.get(link.campaignId) ?? null : null,
      registrationsCount: regCounts.get(link.id) || 0,
    })),
  }
}

export async function createPartnerCampaignLink(params: {
  userId: string
  name: string
  utmCampaign: string
  targetProgrammeId?: string | null
  targetCourseId?: string | null
}) {
  const profile = await getPartnerProfileByUserId(params.userId)
  if (!profile) {
    throw new PartnerWorkflowError("Partner profile not found", 404)
  }
  if (profile.status === "suspended" || profile.status === "terminated") {
    throw new PartnerWorkflowError("Suspended or terminated partners cannot create campaign links.", 403)
  }

  const db = getDrizzleDb()

  if (params.targetProgrammeId) {
    const [prog] = await db
      .select({ id: academicProgrammes.id })
      .from(academicProgrammes)
      .where(eq(academicProgrammes.id, params.targetProgrammeId))
      .limit(1)
    if (!prog) throw new PartnerWorkflowError("Target academic programme not found", 404)
  }
  if (params.targetCourseId) {
    const [course] = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.id, params.targetCourseId))
      .limit(1)
    if (!course) throw new PartnerWorkflowError("Target course not found", 404)
  }

  const cleanSlug = params.utmCampaign
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 14)
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase()
  const referralCode = `${profile.partnerCode}-${cleanSlug || "CMP"}-${suffix}`

  return db.transaction(async (tx) => {
    const [campaign] = await tx
      .insert(partnerCampaigns)
      .values({
        partnerId: profile.id,
        name: params.name.trim(),
        utmCampaign: params.utmCampaign.trim().toLowerCase(),
        targetProgrammeId: params.targetProgrammeId ?? null,
        targetCourseId: params.targetCourseId ?? null,
        isActive: true,
      })
      .returning()

    const queryParams: Record<string, string> = {
      utm_campaign: campaign.utmCampaign,
    }

    const [link] = await tx
      .insert(partnerReferralLinks)
      .values({
        partnerId: profile.id,
        campaignId: campaign.id,
        referralCode,
        targetPath: "/register",
        queryParams,
        isDefault: false,
        isActive: true,
      })
      .returning()

    return { campaign, link }
  })
}

export async function togglePartnerLinkStatus(params: {
  userId: string
  linkId: string
  isActive: boolean
}) {
  const profile = await getPartnerProfileByUserId(params.userId)
  if (!profile) {
    throw new PartnerWorkflowError("Partner profile not found", 404)
  }

  const db = getDrizzleDb()
  const [link] = await db
    .select()
    .from(partnerReferralLinks)
    .where(and(eq(partnerReferralLinks.id, params.linkId), eq(partnerReferralLinks.partnerId, profile.id)))
    .limit(1)

  if (!link) {
    throw new PartnerWorkflowError("Referral link not found", 404)
  }
  if (link.isDefault && !params.isActive) {
    throw new PartnerWorkflowError("Default partner referral link cannot be deactivated.", 400)
  }

  const [updated] = await db
    .update(partnerReferralLinks)
    .set({ isActive: params.isActive, updatedAt: new Date() })
    .where(and(eq(partnerReferralLinks.id, params.linkId), eq(partnerReferralLinks.partnerId, profile.id)))
    .returning()

  return updated
}
