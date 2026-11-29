/**
 * Configurable Partner System Settings
 * Persisted in app_settings ('partner_system_settings') with safe defaults.
 * Unresolved leadership policy knobs remain explicitly configurable and flagged.
 */

import { z } from "zod"
import { isPostgresBackend } from "@/lib/db"
import { getPostgresDatabase } from "@/lib/postgres-db"
import { PARTNER_COMMERCIAL_CONSTANTS } from "./constants"

const SETTINGS_DOC_ID = "partner_system_settings"

export const partnerSystemSettingsSchema = z.object({
  // Approved fixed defaults (D7, D8, D11)
  attributionCookieTtlDays: z.number().int().min(1).max(365).default(PARTNER_COMMERCIAL_CONSTANTS.ATTRIBUTION_COOKIE_TTL_DAYS),
  minPayoutNgn: z.number().min(0).default(PARTNER_COMMERCIAL_CONSTANTS.MIN_PAYOUT_NGN),
  disputeWindowDays: z.number().int().min(1).max(90).default(PARTNER_COMMERCIAL_CONSTANTS.STATEMENT_DISPUTE_WINDOW_DAYS),
  subAffiliateEnabled: z.literal(false).default(false),

  // PENDING_ADMIN_APPROVAL configurable operational knobs (D7a, D8a-d, D10a, R1)
  categorySwitchingPolicy: z
    .enum(["pending_admin_approval", "eligible_on_upgrade", "first_category_only"])
    .default("pending_admin_approval"),
  scheduledMonthlyBatchDay: z.enum(["28th", "last_day_of_month"]).nullable().default(null),
  commissionHoldDays: z.number().int().min(0).max(90).nullable().default(null),
  transferFeeNgn: z.number().min(0).default(0),
  withholdingTaxPct: z.number().min(0).max(30).default(0),
  kycRequiredForActivation: z.boolean().default(false),
  kycRequiredForPayout: z.boolean().default(true),
  bankNameMatchRequired: z.boolean().default(true),
  allowFinancePayoutApproval: z.boolean().default(false), // R1: strictly false unless leadership approves RBAC change
})

export type PartnerSystemSettings = z.infer<typeof partnerSystemSettingsSchema>

export const DEFAULT_PARTNER_SYSTEM_SETTINGS: PartnerSystemSettings = partnerSystemSettingsSchema.parse({})

type GlobalPartnerSettings = typeof globalThis & {
  _partnerSystemSettingsCache?: PartnerSystemSettings
}

const globalWithSettings = globalThis as GlobalPartnerSettings

export async function getPartnerSystemSettings(): Promise<PartnerSystemSettings> {
  try {
    if (isPostgresBackend()) {
      const pg = getPostgresDatabase()
      const data = await pg.getAppSettings<PartnerSystemSettings>(SETTINGS_DOC_ID)
      if (data) {
        const parsed = partnerSystemSettingsSchema.safeParse(data)
        if (parsed.success) return parsed.data
      }
    }
  } catch {
    // Fall through to in-memory/default cache.
  }

  if (!globalWithSettings._partnerSystemSettingsCache) {
    globalWithSettings._partnerSystemSettingsCache = { ...DEFAULT_PARTNER_SYSTEM_SETTINGS }
  }
  return globalWithSettings._partnerSystemSettingsCache
}

export async function updatePartnerSystemSettings(
  nextSettings: Partial<PartnerSystemSettings>,
): Promise<PartnerSystemSettings> {
  const current = await getPartnerSystemSettings()
  const parsed = partnerSystemSettingsSchema.parse({
    ...current,
    ...nextSettings,
    subAffiliateEnabled: false, // D11 invariant
  })

  globalWithSettings._partnerSystemSettingsCache = parsed

  try {
    if (isPostgresBackend()) {
      const pg = getPostgresDatabase()
      await pg.setAppSettings(SETTINGS_DOC_ID, parsed)
    }
  } catch {
    // Keep cache consistent if persistence fails outside DB runtime.
  }

  return parsed
}
