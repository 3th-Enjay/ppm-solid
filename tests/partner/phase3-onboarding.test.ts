import test from "node:test"
import assert from "node:assert/strict"

import {
  partnerApplicationReviewSchema,
  partnerApplicationSchema,
} from "@/lib/partner/validation"
import {
  generateCandidatePartnerCode,
  PartnerWorkflowError,
  reviewPartnerApplication,
} from "@/lib/partner/provisioning"
import {
  renderAdminPartnerApplicationAlertEmail,
  renderPartnerApplicationApprovedEmail,
  renderPartnerApplicationReceivedEmail,
  renderPartnerApplicationStatusEmail,
} from "@/lib/email/templates/partner"

test("Phase 3 Validation: accepts valid individual and venue/organisation applications", () => {
  const individual = partnerApplicationSchema.parse({
    applicantName: "Adaeze Nwosu",
    email: "Adaeze.Partner@Example.COM",
    phone: "08012345678",
    entityType: "individual",
    partnerCategory: "influencer_creator",
    requestedModels: ["referral"],
    city: "Enugu",
    state: "Enugu State",
    audienceDescription: "Tech undergraduates and graduates across South-East Nigeria.",
    marketingChannels: ["LinkedIn Network", "WhatsApp Communities & Status"],
    reason: "Help students access practical software and AI skills.",
    termsAccepted: true,
  })
  assert.equal(individual.email, "adaeze.partner@example.com")

  const venueOrg = partnerApplicationSchema.parse({
    applicantName: "Obinna Eze",
    email: "hub@example.com",
    phone: "08098765432",
    entityType: "organisation",
    organisationName: "Enugu Tech Commons",
    partnerCategory: "venue_community_hub",
    requestedModels: ["referral", "venue"],
    city: "Enugu",
    state: "Enugu State",
    audienceDescription: "Co-working members and weekend learners.",
    marketingChannels: ["Physical Events & Seminars"],
    reason: "Host weekend Career Readiness cohorts.",
    venueDetails: {
      venueAddress: "25 Independence Layout, Enugu",
      seatingCapacity: 35,
      hasPowerBackup: true,
      hasReliableInternet: true,
    },
    termsAccepted: true,
  })
  assert.equal(venueOrg.organisationName, "Enugu Tech Commons")
})

test("Phase 3 Validation: rejects missing organisationName, missing venueAddress, or unaccepted terms", () => {
  assert.throws(() =>
    partnerApplicationSchema.parse({
      applicantName: "Test Org",
      email: "org@example.com",
      phone: "08012345678",
      entityType: "organisation",
      partnerCategory: "school",
      requestedModels: ["institutional"],
      city: "Enugu",
      state: "Enugu",
      audienceDescription: "Secondary school students in Enugu.",
      marketingChannels: ["School / Campus Outreach"],
      reason: "Provide weekend AI training.",
      termsAccepted: true,
    }),
  )

  assert.throws(() =>
    partnerApplicationSchema.parse({
      applicantName: "Test Venue",
      email: "venue@example.com",
      phone: "08012345678",
      entityType: "individual",
      partnerCategory: "venue_community_hub",
      requestedModels: ["venue"],
      city: "Enugu",
      state: "Enugu",
      audienceDescription: "Local learners needing physical space.",
      marketingChannels: ["Physical Events & Seminars"],
      reason: "Provide hall.",
      termsAccepted: true,
    }),
  )

  assert.throws(() =>
    partnerApplicationSchema.parse({
      applicantName: "Test User",
      email: "user@example.com",
      phone: "08012345678",
      entityType: "individual",
      partnerCategory: "individual",
      requestedModels: ["referral"],
      city: "Enugu",
      state: "Enugu",
      audienceDescription: "Tech learners in Enugu.",
      marketingChannels: ["WhatsApp"],
      reason: "Earn referral commissions.",
      termsAccepted: false,
    }),
  )
})

test("Phase 3 Review Validation: enforces feedbackRequest and rejectionReason conditionally", () => {
  assert.throws(() => partnerApplicationReviewSchema.parse({ action: "request_info" }))
  assert.throws(() => partnerApplicationReviewSchema.parse({ action: "reject" }))
  assert.throws(() => partnerApplicationReviewSchema.parse({ action: "suspend" }))

  assert.doesNotThrow(() =>
    partnerApplicationReviewSchema.parse({
      action: "request_info",
      feedbackRequest: "Please clarify your venue seating capacity.",
    }),
  )
  assert.doesNotThrow(() =>
    partnerApplicationReviewSchema.parse({
      action: "approve",
      internalNotes: "Verified partner contact.",
    }),
  )
})

test("Phase 3 Partner Code: generates unambiguous SKP-XXXXXX code format", () => {
  for (let i = 0; i < 20; i++) {
    const code = generateCandidatePartnerCode()
    assert.match(code, /^SKP-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/)
  }
})

test("Phase 3 Brevo Templates: escapes HTML and renders approval/status/alert emails", () => {
  const received = renderPartnerApplicationReceivedEmail({
    applicantName: "<script>alert(1)</script>Ada",
    entityType: "individual",
    partnerCategory: "individual",
    requestedModels: ["referral"],
  })
  assert.equal(received.html.includes("<script>"), false)
  assert.match(received.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;Ada/)

  const approved = renderPartnerApplicationApprovedEmail({
    applicantName: "Ada Partner",
    partnerCode: "SKP-AB23CD",
    referralLink: "https://skillup-digitech.com.ng/register?ref=SKP-AB23CD",
    setupPasswordUrl: "https://skillup-digitech.com.ng/reset-password?token=abc123&email=ada%40example.com",
  })
  assert.match(approved.subject, /SKP-AB23CD/)
  assert.match(approved.html, /SKP-AB23CD/)
  assert.match(approved.html, /reset-password\?token=abc123/)

  const statusEmail = renderPartnerApplicationStatusEmail({
    applicantName: "Ada Partner",
    status: "additional_info_required",
    message: "Please confirm your power backup capacity.",
  })
  assert.match(statusEmail.subject, /Additional Information Required/)
  assert.match(statusEmail.html, /power backup capacity/)

  const alertEmail = renderAdminPartnerApplicationAlertEmail({
    applicationId: "app-1",
    applicantName: "Ada Partner",
    applicantEmail: "ada@example.com",
    entityType: "individual",
    partnerCategory: "individual",
    requestedModels: ["referral"],
    city: "Enugu",
    state: "Enugu State",
  })
  assert.match(alertEmail.html, /\/admin\/partners\/applications/)
})

test("Phase 3 RBAC: non-admin actor is rejected from reviewing partner applications", async () => {
  for (const role of ["partner", "finance", "student", "instructor"] as const) {
    await assert.rejects(
      () =>
        reviewPartnerApplication({
          applicationId: "app-nonexistent",
          input: { action: "approve" },
          actor: { id: "user-1", role },
        }),
      (err: unknown) => err instanceof PartnerWorkflowError && err.statusCode === 403,
    )
  }
})
