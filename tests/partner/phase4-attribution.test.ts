import test from "node:test"
import assert from "node:assert/strict"

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-partner-jwt-secret-key-2026"

import {
  buildReferralCookieAttributes,
  createReferralCookiePayload,
  readReferralCookieFromRequest,
  signReferralCookieValue,
  verifyReferralCookieValue,
} from "@/lib/partner/attribution-cookie"
import {
  evaluateSelfReferral,
  hashTelemetryValue,
  overrideStudentAttribution,
} from "@/lib/partner/attribution"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"
import { studentRegisterSchema } from "@/lib/validation"

test("Phase 4 Cookie: creates 60-day signed skillup_ref cookie and rejects tampering or expiry", () => {
  const now = 1_795_000_000_000
  const payload = createReferralCookiePayload({
    partnerId: "partner-123",
    referralLinkId: "link-456",
    referralCode: "SKP-AB23CD",
    clickId: "click-789",
    nowMs: now,
  })

  assert.equal(payload.expiresAt - payload.capturedAt, 60 * 24 * 60 * 60 * 1000)

  const signed = signReferralCookieValue(payload)
  const verified = verifyReferralCookieValue(signed, now + 1000)
  assert.deepEqual(verified, payload)

  // Tampered payload rejected
  const [encoded, sig] = signed.split(".")
  const tamperedPayload = Buffer.from(
    JSON.stringify({ ...payload, partnerId: "partner-evil" }),
    "utf8",
  ).toString("base64url")
  assert.equal(verifyReferralCookieValue(`${tamperedPayload}.${sig}`, now + 1000), null)
  assert.equal(verifyReferralCookieValue(`${encoded}.invalid-sig`, now + 1000), null)

  // Expired after 60 days rejected
  assert.equal(verifyReferralCookieValue(signed, payload.expiresAt + 1), null)

  const attrs = buildReferralCookieAttributes(60)
  assert.equal(attrs.name, "skillup_ref")
  assert.equal(attrs.httpOnly, true)
  assert.equal(attrs.sameSite, "lax")
  assert.equal(attrs.maxAge, 60 * 24 * 60 * 60)
})

test("Phase 4 Cookie Request Extraction: reads valid skillup_ref cookie from Request", () => {
  const now = Date.now()
  const payload = createReferralCookiePayload({
    partnerId: "partner-1",
    referralLinkId: "link-1",
    referralCode: "SKP-XYZ987",
    nowMs: now,
  })
  const signed = signReferralCookieValue(payload)

  const req = new Request("https://skillup-digitech.com.ng/api/auth/register", {
    headers: {
      cookie: `theme=light; skillup_ref=${encodeURIComponent(signed)}; token=abc`,
    },
  })

  const parsed = readReferralCookieFromRequest(req, now + 100)
  assert.equal(parsed?.partnerId, "partner-1")
  assert.equal(parsed?.referralCode, "SKP-XYZ987")
})

test("Phase 4 Self-Referral Guard: blocks matching userId, email, or phone suffix", () => {
  assert.equal(
    evaluateSelfReferral({
      partnerUserId: "u-1",
      studentUserId: "u-1",
    }).isSelfReferral,
    true,
  )

  assert.equal(
    evaluateSelfReferral({
      partnerUserId: "u-1",
      partnerEmail: "Partner@SkillUp.ng",
      studentUserId: "u-2",
      studentEmail: "partner@skillup.ng",
    }).isSelfReferral,
    true,
  )

  assert.equal(
    evaluateSelfReferral({
      partnerUserId: "u-1",
      partnerPhone: "+234 801 234 5678",
      studentUserId: "u-2",
      studentPhone: "08012345678",
    }).isSelfReferral,
    true,
  )

  assert.equal(
    evaluateSelfReferral({
      partnerUserId: "u-1",
      partnerEmail: "partner@skillup.ng",
      partnerPhone: "08012345678",
      studentUserId: "u-2",
      studentEmail: "learner@example.com",
      studentPhone: "08099998888",
    }).isSelfReferral,
    false,
  )
})

test("Phase 4 Telemetry Hash: hashes IP/UA deterministically without storing plaintext", () => {
  const h1 = hashTelemetryValue("197.210.55.12")
  const h2 = hashTelemetryValue("197.210.55.12")
  assert.equal(h1, h2)
  assert.equal(h1.includes("197.210"), false)
  assert.equal(h1.length, 32)
})

test("Phase 4 Admin Override RBAC: rejects non-admin and short reason", async () => {
  for (const role of ["partner", "finance", "student"] as const) {
    await assert.rejects(
      () =>
        overrideStudentAttribution({
          attributionId: "attr-1",
          newPartnerId: "partner-2",
          reason: "Valid long reason for override",
          actor: { id: "u-1", role },
        }),
      (err: unknown) => err instanceof PartnerWorkflowError && err.statusCode === 403,
    )
  }

  await assert.rejects(
    () =>
      overrideStudentAttribution({
        attributionId: "attr-1",
        newPartnerId: "partner-2",
        reason: "short",
        actor: { id: "admin-1", role: "admin" },
      }),
    (err: unknown) => err instanceof PartnerWorkflowError && err.statusCode === 400,
  )
})

test("Phase 4 Validation: studentRegisterSchema accepts optional refCode cleanly", () => {
  const parsed = studentRegisterSchema.parse({
    name: "Ngozi Learner",
    email: "ngozi@example.com",
    password: "password123",
    confirmPassword: "password123",
    refCode: "SKP-AB23CD",
    acceptTerms: true,
  })
  assert.equal(parsed.refCode, "SKP-AB23CD")
})
