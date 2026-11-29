import test from "node:test"
import assert from "node:assert/strict"

import { hasPermission, requireRole } from "@/lib/authorization"
import { hasRequiredPermission } from "@/lib/auth/permissions"
import { getRoleHomePath, getSafeRedirectForRole } from "@/lib/role-routing"
import { authService } from "@/lib/auth"
import { renderWelcomeEmail } from "@/lib/email/templates/welcome"
import {
  calculateCommissionKobo,
  koboToNgnNumber,
  koboToNgnString,
  ngnToKobo,
} from "@/lib/partner/money"
import {
  DEFAULT_PARTNER_SYSTEM_SETTINGS,
  partnerSystemSettingsSchema,
} from "@/lib/partner/settings"
import { PARTNER_COMMERCIAL_CONSTANTS } from "@/lib/partner/constants"

test("Phase 2 RBAC: partner role has scoped permissions and finance permissions remain unchanged", () => {
  assert.equal(hasPermission({ role: "partner" }, "partner:read"), true)
  assert.equal(hasPermission({ role: "partner" }, "partner:update"), true)
  assert.equal(hasPermission({ role: "partner" }, "partner:manage"), false)
  assert.equal(hasPermission({ role: "partner" }, "admin:manage"), false)
  assert.equal(hasPermission({ role: "partner" }, "payment:verify"), false)
  assert.equal(hasPermission({ role: "partner" }, "student:read"), false)

  // R1: Finance must not gain unapproved partner/payout permissions
  assert.equal(hasRequiredPermission("finance", "payment:read"), true)
  assert.equal(hasRequiredPermission("finance", "payment:verify"), true)
  assert.equal(hasRequiredPermission("finance", "admin:read"), true)
  assert.equal(hasRequiredPermission("finance", "partner:manage"), false)
  assert.equal(hasRequiredPermission("finance", "admin:manage"), false)

  // Admin has partner:manage
  assert.equal(hasPermission({ role: "admin" }, "partner:manage"), true)
  assert.throws(() => requireRole({ id: "p-1", role: "partner" }, "admin"), /Forbidden/)
})

test("Phase 2 Routing: partner routes safely to /partner and cannot cross into /admin", () => {
  assert.equal(getRoleHomePath("partner"), "/partner")
  assert.equal(getSafeRedirectForRole("partner", "/partner/earnings"), "/partner/earnings")
  assert.equal(getSafeRedirectForRole("partner", "/admin/partners"), "/partner")
  assert.equal(getSafeRedirectForRole("partner", "https://evil.example"), "/partner")
})

test("Phase 2 Auth Guard: partner, admin, and finance cannot self-register via registerWithOtp", async () => {
  for (const restrictedRole of ["partner", "admin", "finance"] as const) {
    await assert.rejects(
      () => authService.registerWithOtp("blocked@example.com", "secret123", "Blocked User", restrictedRole),
      /cannot be registered via self-service signup/,
    )
  }
})

test("Phase 2 Money Precision: kobo fixed-point arithmetic avoids float drift and matches proposal/D1 math", () => {
  assert.equal(ngnToKobo(50000), 5000000)
  assert.equal(ngnToKobo("150000.00"), 15000000)

  // Skill Acquisition (₦50,000) across 10%, 12.5%, 15%
  assert.equal(koboToNgnString(calculateCommissionKobo(ngnToKobo(50000), 10)), "5000.00")
  assert.equal(koboToNgnString(calculateCommissionKobo(ngnToKobo(50000), 12.5)), "6250.00")
  assert.equal(koboToNgnString(calculateCommissionKobo(ngnToKobo(50000), 15)), "7500.00")

  // Career Readiness (₦150,000) & 50% deposit (₦75,000)
  assert.equal(koboToNgnNumber(calculateCommissionKobo(ngnToKobo(150000), 12.5)), 18750)
  assert.equal(koboToNgnString(calculateCommissionKobo(ngnToKobo(75000), 10)), "7500.00")

  // Half-up rounding check on ₦101.00 * 12.5% = ₦12.625 -> ₦12.63
  assert.equal(koboToNgnString(calculateCommissionKobo(ngnToKobo(101), 12.5)), "12.63")
})

test("Phase 2 Settings & Constants: D7/D8/D11 defaults and PENDING_ADMIN_APPROVAL nulls", () => {
  assert.equal(PARTNER_COMMERCIAL_CONSTANTS.ATTRIBUTION_COOKIE_TTL_DAYS, 60)
  assert.equal(PARTNER_COMMERCIAL_CONSTANTS.MIN_PAYOUT_NGN, 10000)
  assert.equal(PARTNER_COMMERCIAL_CONSTANTS.VENUE_SHARE_RATE_PCT, 10)
  assert.equal(PARTNER_COMMERCIAL_CONSTANTS.SUB_AFFILIATE_ENABLED, false)

  assert.equal(DEFAULT_PARTNER_SYSTEM_SETTINGS.attributionCookieTtlDays, 60)
  assert.equal(DEFAULT_PARTNER_SYSTEM_SETTINGS.minPayoutNgn, 10000)
  assert.equal(DEFAULT_PARTNER_SYSTEM_SETTINGS.subAffiliateEnabled, false)
  assert.equal(DEFAULT_PARTNER_SYSTEM_SETTINGS.allowFinancePayoutApproval, false)
  assert.equal(DEFAULT_PARTNER_SYSTEM_SETTINGS.scheduledMonthlyBatchDay, null)
  assert.equal(DEFAULT_PARTNER_SYSTEM_SETTINGS.commissionHoldDays, null)
  assert.equal(DEFAULT_PARTNER_SYSTEM_SETTINGS.categorySwitchingPolicy, "pending_admin_approval")

  // Sub-affiliate cannot be turned on even via parse attempt
  assert.throws(() => partnerSystemSettingsSchema.parse({ subAffiliateEnabled: true }))
})

test("Phase 2 Email Template: welcome email renders safely for partner role", () => {
  const email = renderWelcomeEmail({ name: "Ada Partner", role: "partner" })
  assert.match(email.subject, /Partner Portal/i)
  assert.match(email.html, /\/partner/)
})
