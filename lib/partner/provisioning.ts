/**
 * Partner Application Submission & Transactional Provisioning Service
 */

import crypto from "node:crypto"
import bcrypt from "bcryptjs"
import { desc, eq, inArray } from "drizzle-orm"
import { getDrizzleDb } from "@/db/client"
import {
  partnerApplications,
  partnerOnboardingSteps,
  partnerProfiles,
  partnerReferralLinks,
  users,
} from "@/db/schema"
import { resolveAppUrl } from "@/lib/email"
import { recordPartnerAuditLog } from "./audit"
import { DEFAULT_PARTNER_ONBOARDING_STEPS } from "./constants"
import type { PartnerApplicationInput, PartnerApplicationReviewInput } from "./validation"

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

export class PartnerWorkflowError extends Error {
  statusCode: number
  constructor(message: string, statusCode = 400) {
    super(message)
    this.name = "PartnerWorkflowError"
    this.statusCode = statusCode
  }
}

export function generateCandidatePartnerCode(): string {
  let suffix = ""
  for (let i = 0; i < 6; i++) {
    suffix += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)]
  }
  return `SKP-${suffix}`
}

async function allocateUniquePartnerCode(tx: Parameters<Parameters<ReturnType<typeof getDrizzleDb>["transaction"]>[0]>[0]): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = generateCandidatePartnerCode()
    const [existingProfile] = await tx
      .select({ id: partnerProfiles.id })
      .from(partnerProfiles)
      .where(eq(partnerProfiles.partnerCode, candidate))
      .limit(1)
    if (existingProfile) continue

    const [existingLink] = await tx
      .select({ id: partnerReferralLinks.id })
      .from(partnerReferralLinks)
      .where(eq(partnerReferralLinks.referralCode, candidate))
      .limit(1)
    if (!existingLink) return candidate
  }
  throw new PartnerWorkflowError("Unable to allocate a unique partner referral code. Please retry.", 500)
}

export async function submitPartnerApplication(
  input: PartnerApplicationInput,
  applicantUserId?: string | null,
) {
  const db = getDrizzleDb()
  const normalizedEmail = input.email.trim().toLowerCase()

  const existingApps = await db
    .select()
    .from(partnerApplications)
    .where(eq(partnerApplications.email, normalizedEmail))
    .orderBy(desc(partnerApplications.createdAt))
    .limit(5)

  const openApplication = existingApps.find((app) =>
    ["submitted", "under_review", "additional_info_required", "approved"].includes(app.status),
  )

  if (openApplication) {
    throw new PartnerWorkflowError(
      openApplication.status === "approved"
        ? "An approved partner account already exists for this email address."
        : `A partner application for this email is already ${openApplication.status.replace(/_/g, " ")}.`,
      409,
    )
  }

  const [created] = await db
    .insert(partnerApplications)
    .values({
      applicantUserId: applicantUserId ?? null,
      applicantName: input.applicantName,
      email: normalizedEmail,
      phone: input.phone,
      entityType: input.entityType,
      organisationName: input.organisationName || null,
      partnerCategory: input.partnerCategory,
      requestedModels: input.requestedModels,
      city: input.city,
      state: input.state,
      audienceDescription: input.audienceDescription,
      marketingChannels: input.marketingChannels,
      reason: input.reason,
      experience: input.experience || null,
      venueDetails: input.venueDetails ?? null,
      termsAccepted: true,
      termsVersion: "v1.0",
      termsAcceptedAt: new Date(),
      status: "submitted",
    })
    .returning()

  await recordPartnerAuditLog({
    actorId: applicantUserId ?? null,
    actorRole: "applicant",
    action: "partner_application_submitted",
    entityType: "partner_application",
    entityId: created.id,
    afterState: {
      status: created.status,
      entityType: created.entityType,
      partnerCategory: created.partnerCategory,
      requestedModels: created.requestedModels,
    },
  })

  return created
}

export async function listPartnerApplications(params?: { status?: string; search?: string }) {
  const db = getDrizzleDb()
  const rows = await db
    .select()
    .from(partnerApplications)
    .orderBy(desc(partnerApplications.createdAt))

  const filtered = rows.filter((row) => {
    if (params?.status && params.status !== "all" && row.status !== params.status) {
      return false
    }
    if (params?.search?.trim()) {
      const q = params.search.trim().toLowerCase()
      const matches =
        row.applicantName.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        (row.organisationName || "").toLowerCase().includes(q) ||
        row.city.toLowerCase().includes(q) ||
        row.state.toLowerCase().includes(q)
      if (!matches) return false
    }
    return true
  })

  const summary = {
    total: rows.length,
    submitted: rows.filter((r) => r.status === "submitted").length,
    underReview: rows.filter((r) => r.status === "under_review").length,
    additionalInfoRequired: rows.filter((r) => r.status === "additional_info_required").length,
    approved: rows.filter((r) => r.status === "approved").length,
    rejected: rows.filter((r) => r.status === "rejected").length,
  }

  return { applications: filtered, summary }
}

export async function reviewPartnerApplication(params: {
  applicationId: string
  input: PartnerApplicationReviewInput
  actor: { id: string; role: string }
}) {
  if (params.actor.role !== "admin") {
    throw new PartnerWorkflowError("Forbidden: Admin privileges required", 403)
  }

  const db = getDrizzleDb()
  const { applicationId, input, actor } = params

  if (input.action !== "approve") {
    const [existing] = await db
      .select()
      .from(partnerApplications)
      .where(eq(partnerApplications.id, applicationId))
      .limit(1)

    if (!existing) {
      throw new PartnerWorkflowError("Partner application not found", 404)
    }

    if (existing.status === "approved" && input.action !== "suspend") {
      throw new PartnerWorkflowError("Approved applications cannot be reverted via review.", 409)
    }

    const nextStatusMap = {
      mark_under_review: "under_review",
      request_info: "additional_info_required",
      reject: "rejected",
      suspend: "suspended",
    } as const

    const nextStatus = nextStatusMap[input.action]
    const now = new Date()

    const [updated] = await db
      .update(partnerApplications)
      .set({
        status: nextStatus,
        internalNotes: input.internalNotes !== undefined ? input.internalNotes : existing.internalNotes,
        applicantFeedbackRequest:
          input.action === "request_info" ? input.feedbackRequest : existing.applicantFeedbackRequest,
        rejectionReason:
          input.action === "reject" || input.action === "suspend"
            ? input.rejectionReason
            : existing.rejectionReason,
        reviewedBy: actor.id,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(partnerApplications.id, applicationId))
      .returning()

    await recordPartnerAuditLog({
      actorId: actor.id,
      actorRole: actor.role,
      action: `partner_application_${input.action}`,
      entityType: "partner_application",
      entityId: applicationId,
      beforeState: { status: existing.status },
      afterState: { status: updated.status },
    })

    return {
      application: updated,
      profile: null,
      defaultLink: null,
      setupPasswordUrl: undefined,
      referralUrl: undefined,
    }
  }

  // Transactional approval + partner provisioning
  const result = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(partnerApplications)
      .where(eq(partnerApplications.id, applicationId))
      .limit(1)

    if (!existing) {
      throw new PartnerWorkflowError("Partner application not found", 404)
    }

    if (!["submitted", "under_review", "additional_info_required"].includes(existing.status)) {
      throw new PartnerWorkflowError(
        `Application in status '${existing.status}' cannot be approved.`,
        409,
      )
    }

    const normalizedEmail = existing.email.trim().toLowerCase()
    const [existingUser] = await tx
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1)

    if (existingUser && existingUser.role !== "partner") {
      throw new PartnerWorkflowError(
        `An account with email ${normalizedEmail} already exists with role '${existingUser.role}'. Ask the applicant to provide a dedicated partner email address.`,
        409,
      )
    }

    const now = new Date()
    let partnerUserId: string
    let setupResetToken: string | undefined

    if (!existingUser) {
      const randomSecret = crypto.randomBytes(32).toString("hex")
      const placeholderHash = await bcrypt.hash(randomSecret, 10)
      setupResetToken = crypto.randomBytes(24).toString("hex")
      const resetTokenHash = await bcrypt.hash(setupResetToken, 10)
      const resetExpiresAt = new Date(now.getTime() + 60 * 60 * 1000)

      const [createdUser] = await tx
        .insert(users)
        .values({
          id: crypto.randomUUID(),
          email: normalizedEmail,
          password: placeholderHash,
          name: existing.applicantName,
          role: "partner",
          status: "active",
          emailVerified: true,
          otpHash: resetTokenHash,
          otpExpiresAt: resetExpiresAt,
          enrolledCourses: [],
          createdAt: now,
          updatedAt: now,
        })
        .returning()
      partnerUserId = createdUser.id
    } else {
      partnerUserId = existingUser.id
    }

    const [existingProfile] = await tx
      .select()
      .from(partnerProfiles)
      .where(eq(partnerProfiles.userId, partnerUserId))
      .limit(1)

    if (existingProfile) {
      throw new PartnerWorkflowError("A partner profile already exists for this user account.", 409)
    }

    // Ensure onboarding steps exist
    for (const step of DEFAULT_PARTNER_ONBOARDING_STEPS) {
      await tx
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

    const partnerCode = await allocateUniquePartnerCode(tx)
    const agreementExpiresAt = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000)

    const [profile] = await tx
      .insert(partnerProfiles)
      .values({
        userId: partnerUserId,
        applicationId: existing.id,
        partnerCode,
        entityType: existing.entityType,
        organisationName: existing.organisationName,
        approvedModels: existing.requestedModels,
        partnerCategory: existing.partnerCategory,
        phone: existing.phone,
        city: existing.city,
        state: existing.state,
        status: "onboarding",
        kycStatus: "not_submitted",
        agreementAcceptedAt: existing.termsAcceptedAt || now,
        agreementExpiresAt,
        internalNotes: input.internalNotes ?? existing.internalNotes,
        createdAt: now,
        updatedAt: now,
      })
      .returning()

    const [defaultLink] = await tx
      .insert(partnerReferralLinks)
      .values({
        partnerId: profile.id,
        referralCode: partnerCode,
        targetPath: "/register",
        queryParams: {},
        isDefault: true,
        isActive: true,
        clicksCount: 0,
        createdAt: now,
        updatedAt: now,
      })
      .returning()

    const [updatedApp] = await tx
      .update(partnerApplications)
      .set({
        status: "approved",
        internalNotes: input.internalNotes !== undefined ? input.internalNotes : existing.internalNotes,
        reviewedBy: actor.id,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(partnerApplications.id, applicationId))
      .returning()

    await recordPartnerAuditLog(
      {
        actorId: actor.id,
        actorRole: actor.role,
        partnerId: profile.id,
        action: "partner_application_approved",
        entityType: "partner_application",
        entityId: applicationId,
        beforeState: { status: existing.status },
        afterState: { status: "approved", partnerId: profile.id, partnerCode },
      },
      tx,
    )

    return {
      application: updatedApp,
      profile,
      defaultLink,
      setupResetToken,
      normalizedEmail,
    }
  })

  const baseUrl = resolveAppUrl()
  const setupPasswordUrl = result.setupResetToken
    ? `${baseUrl}/reset-password?token=${result.setupResetToken}&email=${encodeURIComponent(result.normalizedEmail)}`
    : undefined
  const referralUrl = `${baseUrl}/register?ref=${encodeURIComponent(result.profile.partnerCode)}`

  return {
    application: result.application,
    profile: result.profile,
    defaultLink: result.defaultLink,
    setupPasswordUrl,
    referralUrl,
  }
}
