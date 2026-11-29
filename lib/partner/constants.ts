/**
 * SkillUp Digitech Academy — Partner System Constants & Domain Enums
 * Aligned with PARTNERSHIP.md (D1–D12).
 */

export const PARTNER_ENTITY_TYPES = ["individual", "organisation"] as const
export type PartnerEntityType = (typeof PARTNER_ENTITY_TYPES)[number]

export const PARTNERSHIP_MODELS = ["referral", "venue", "institutional"] as const
export type PartnershipModel = (typeof PARTNERSHIP_MODELS)[number]

export const PARTNER_CATEGORIES = [
  "individual",
  "influencer_creator",
  "school",
  "church_religious",
  "ngo",
  "corporate_hr",
  "venue_community_hub",
  "education_consultant",
  "other_organisation",
] as const
export type PartnerCategory = (typeof PARTNER_CATEGORIES)[number]

export const PARTNER_APPLICATION_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "additional_info_required",
  "approved",
  "rejected",
  "suspended",
] as const
export type PartnerApplicationStatus = (typeof PARTNER_APPLICATION_STATUSES)[number]

export const PARTNER_PROFILE_STATUSES = [
  "onboarding",
  "active",
  "suspended",
  "terminated",
] as const
export type PartnerProfileStatus = (typeof PARTNER_PROFILE_STATUSES)[number]

export const PARTNER_KYC_STATUSES = [
  "not_submitted",
  "pending_review",
  "verified",
  "rejected",
] as const
export type PartnerKycStatus = (typeof PARTNER_KYC_STATUSES)[number]

export const COMMISSION_LEDGER_CATEGORIES = [
  "referral_commission",
  "venue_share",
  "manual_adjustment",
] as const
export type CommissionLedgerCategory = (typeof COMMISSION_LEDGER_CATEGORIES)[number]

export const COMMISSION_LEDGER_ENTRY_TYPES = ["earn", "reversal"] as const
export type CommissionLedgerEntryType = (typeof COMMISSION_LEDGER_ENTRY_TYPES)[number]

export const COMMISSION_LEDGER_STATUSES = [
  "pending",
  "approved",
  "available",
  "withdrawal_requested",
  "processing",
  "paid",
  "reversed",
  "rejected",
] as const
export type CommissionLedgerStatus = (typeof COMMISSION_LEDGER_STATUSES)[number]

export const PAYOUT_REQUEST_STATUSES = [
  "requested",
  "under_review",
  "approved",
  "processing",
  "paid",
  "rejected",
  "failed",
] as const
export type PayoutRequestStatus = (typeof PAYOUT_REQUEST_STATUSES)[number]

/** Approved commercial parameters (D2–D8, D11) */
export const PARTNER_COMMERCIAL_CONSTANTS = {
  ATTRIBUTION_COOKIE_NAME: "skillup_ref",
  ATTRIBUTION_COOKIE_TTL_DAYS: 60, // D7
  ATTRIBUTION_COOKIE_TTL_SECONDS: 60 * 24 * 60 * 60,
  MIN_PAYOUT_NGN: 10000, // D8
  VENUE_SHARE_RATE_PCT: 10, // D6: 10% on Career Readiness physical/hybrid learners
  STATEMENT_DISPUTE_WINDOW_DAYS: 14, // Source Proposal & D8
  SUB_AFFILIATE_ENABLED: false, // D11: explicitly disabled
  MONTHLY_MARGINAL_BRACKETS: [
    { minStudents: 1, maxStudents: 10, ratePct: 10, label: "Bracket 1 (1–10 students)" },
    { minStudents: 11, maxStudents: 30, ratePct: 12.5, label: "Bracket 2 (11–30 students)" },
    { minStudents: 31, maxStudents: null, ratePct: 15, label: "Bracket 3 (31+ students)" },
  ] as const,
} as const

export const DEFAULT_PARTNER_ONBOARDING_STEPS = [
  {
    stepKey: "welcome_intro",
    title: "Welcome to SkillUp Digitech Partnerships",
    description: "Review how SkillUp Digitech Academy & Penthauze Media & Marketing (PMM) deliver practitioner-led training.",
    displayOrder: 1,
    gateType: "link_activation",
  },
  {
    stepKey: "programmes_overview",
    title: "Skill Acquisition vs. Career Readiness Programmes",
    description: "Understand the ₦50,000 Skill Acquisition individual courses, ₦150,000 Career Readiness pathways, and BYOL/YouTube/LinkedIn student requirements.",
    displayOrder: 2,
    gateType: "link_activation",
  },
  {
    stepKey: "terms_acceptance",
    title: "Confirm Partnership Governance & Conduct Rules",
    description: "Reconfirm zero cash collection, zero unauthorised discounting, and SkillUp IP & brand guidelines.",
    displayOrder: 3,
    gateType: "link_activation",
  },
  {
    stepKey: "attribution_rules",
    title: "60-Day First-Touch Attribution & Referral Links",
    description: "Learn how your referral and campaign links track prospective students for 60 days pre-signup and bind permanently upon registration.",
    displayOrder: 4,
    gateType: "link_activation",
  },
  {
    stepKey: "commission_and_instalments",
    title: "Proportional Instalments & Monthly Marginal Brackets",
    description: "Understand how 50% deposits earn proportional commission while 100% cleared tuition advances your monthly 10% / 12.5% / 15% bracket.",
    displayOrder: 5,
    gateType: "link_activation",
  },
  {
    stepKey: "kyc_verification",
    title: "Submit Partner KYC Information",
    description: "Provide required individual or organisational KYC verification details for compliance approval.",
    displayOrder: 6,
    gateType: "payout_eligibility",
  },
  {
    stepKey: "payout_bank_setup",
    title: "Set Up Nominated Bank Payout Account",
    description: "Add your settlement bank account details for withdrawals (minimum ₦10,000) and monthly batches.",
    displayOrder: 7,
    gateType: "payout_eligibility",
  },
  {
    stepKey: "marketing_kit_review",
    title: "Explore Approved Marketing Kit",
    description: "Access ready-to-share flyers, WhatsApp scripts, and course descriptions.",
    displayOrder: 8,
    gateType: "optional",
  },
] as const
