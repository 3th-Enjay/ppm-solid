import { sql } from "drizzle-orm"
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core"
import { courses, payments, users } from "./core"
import { academicProgrammes, programmeEnrolments, programmePathways } from "./academy-v2"

// ---------------------------------------------------------------------------
// 1. Partner Applications, Profiles, KYC & Onboarding
// ---------------------------------------------------------------------------

export const partnerApplications = pgTable(
  "partner_applications",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    applicantUserId: text("applicant_user_id").references(() => users.id),
    applicantName: text("applicant_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    entityType: text("entity_type").notNull().default("individual"), // 'individual' | 'organisation'
    organisationName: text("organisation_name"),
    partnerCategory: text("partner_category").notNull(),
    requestedModels: jsonb("requested_models").$type<string[]>().notNull().default(["referral"]),
    city: text("city").notNull(),
    state: text("state").notNull(),
    audienceDescription: text("audience_description").notNull(),
    marketingChannels: jsonb("marketing_channels").$type<string[]>().notNull().default([]),
    reason: text("reason").notNull(),
    experience: text("experience"),
    venueDetails: jsonb("venue_details").$type<Record<string, unknown> | null>(),
    termsAccepted: boolean("terms_accepted").notNull().default(false),
    termsVersion: text("terms_version").notNull().default("v1.0"),
    termsAcceptedAt: timestamp("terms_accepted_at"),
    status: text("status").notNull().default("submitted"), // draft | submitted | under_review | additional_info_required | approved | rejected | suspended
    internalNotes: text("internal_notes"),
    applicantFeedbackRequest: text("applicant_feedback_request"),
    rejectionReason: text("rejection_reason"),
    reviewedBy: text("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    statusCreatedIdx: index("idx_partner_apps_status").on(table.status, table.createdAt),
    emailIdx: index("idx_partner_apps_email").on(table.email),
  }),
)

export const partnerProfiles = pgTable(
  "partner_profiles",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => users.id),
    applicationId: text("application_id").references(() => partnerApplications.id),
    partnerCode: text("partner_code").notNull().unique(),
    entityType: text("entity_type").notNull().default("individual"), // 'individual' | 'organisation'
    organisationName: text("organisation_name"),
    approvedModels: jsonb("approved_models").$type<string[]>().notNull().default(["referral"]),
    partnerCategory: text("partner_category").notNull(),
    phone: text("phone").notNull(),
    city: text("city").notNull(),
    state: text("state").notNull(),
    status: text("status").notNull().default("onboarding"), // onboarding | active | suspended | terminated
    kycStatus: text("kyc_status").notNull().default("not_submitted"), // not_submitted | pending_review | verified | rejected
    onboardingCompletedAt: timestamp("onboarding_completed_at"),
    agreementAcceptedAt: timestamp("agreement_accepted_at"),
    agreementExpiresAt: timestamp("agreement_expires_at"),
    suspensionReason: text("suspension_reason"),
    internalNotes: text("internal_notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    userUniqueIdx: uniqueIndex("uniq_partner_profiles_user").on(table.userId),
    codeUniqueIdx: uniqueIndex("uniq_partner_profiles_code").on(table.partnerCode),
    statusIdx: index("idx_partner_profiles_status").on(table.status),
  }),
)

export const partnerKycSubmissions = pgTable(
  "partner_kyc_submissions",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partnerProfiles.id),
    documentType: text("document_type").notNull(),
    documentNumberMasked: text("document_number_masked"),
    documentStorageUrl: text("document_storage_url").notNull(),
    legalOrOrgName: text("legal_or_org_name").notNull(),
    status: text("status").notNull().default("pending"), // pending | verified | rejected
    reviewNote: text("review_note"),
    reviewedBy: text("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    partnerStatusIdx: index("idx_partner_kyc_partner_status").on(table.partnerId, table.status),
  }),
)

export const partnerOnboardingSteps = pgTable(
  "partner_onboarding_steps",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    stepKey: text("step_key").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    displayOrder: integer("display_order").notNull().default(1),
    gateType: text("gate_type").notNull().default("link_activation"), // link_activation | payout_eligibility | optional
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    stepKeyIdx: uniqueIndex("uniq_partner_onboarding_step_key").on(table.stepKey),
  }),
)

export const partnerOnboardingProgress = pgTable(
  "partner_onboarding_progress",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partnerProfiles.id),
    stepId: text("step_id")
      .notNull()
      .references(() => partnerOnboardingSteps.id),
    completedAt: timestamp("completed_at").notNull().defaultNow(),
  },
  (table) => ({
    partnerStepUnique: uniqueIndex("uniq_partner_onboarding_progress").on(table.partnerId, table.stepId),
  }),
)

// ---------------------------------------------------------------------------
// 2. Referral Campaigns, Links, Clicks & First-Touch Lifetime Attribution
// ---------------------------------------------------------------------------

export const partnerCampaigns = pgTable(
  "partner_campaigns",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partnerProfiles.id),
    name: text("name").notNull(),
    utmCampaign: text("utm_campaign").notNull(),
    targetProgrammeId: text("target_programme_id").references(() => academicProgrammes.id),
    targetCourseId: text("target_course_id").references(() => courses.id),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    partnerIdx: index("idx_partner_campaigns_partner").on(table.partnerId),
  }),
)

export const partnerReferralLinks = pgTable(
  "partner_referral_links",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partnerProfiles.id),
    campaignId: text("campaign_id").references(() => partnerCampaigns.id),
    referralCode: text("referral_code").notNull().unique(),
    targetPath: text("target_path").notNull().default("/register"),
    queryParams: jsonb("query_params").$type<Record<string, string>>().default({}),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    clicksCount: integer("clicks_count").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    codeUniqueIdx: uniqueIndex("uniq_partner_referral_code").on(table.referralCode),
    partnerIdx: index("idx_partner_referral_links_partner").on(table.partnerId),
  }),
)

export const partnerReferralClicks = pgTable(
  "partner_referral_clicks",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    partnerId: text("partner_id").references(() => partnerProfiles.id),
    referralLinkId: text("referral_link_id").references(() => partnerReferralLinks.id),
    referralCode: text("referral_code").notNull(),
    visitorFingerprintHash: text("visitor_fingerprint_hash"),
    ipHash: text("ip_hash"),
    userAgentHash: text("user_agent_hash"),
    landingPath: text("landing_path").notNull().default("/register"),
    attributionEligible: boolean("attribution_eligible").notNull().default(true),
    ineligibleReason: text("ineligible_reason"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    linkDateIdx: index("idx_ref_clicks_link_date").on(table.referralLinkId, table.createdAt),
    partnerDateIdx: index("idx_ref_clicks_partner_date").on(table.partnerId, table.createdAt),
  }),
)

export const partnerAttributions = pgTable(
  "partner_attributions",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    studentUserId: text("student_user_id")
      .notNull()
      .unique()
      .references(() => users.id),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partnerProfiles.id),
    referralLinkId: text("referral_link_id").references(() => partnerReferralLinks.id),
    clickId: text("click_id").references(() => partnerReferralClicks.id),
    attributionSource: text("attribution_source").notNull().default("referral_link"), // referral_link | assisted_invite_link | admin_override
    status: text("status").notNull().default("active"), // active | ineligible | voided
    ineligibleReason: text("ineligible_reason"),
    attributedAt: timestamp("attributed_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    studentUniqueIdx: uniqueIndex("uniq_partner_attr_student").on(table.studentUserId),
    partnerIdx: index("idx_partner_attr_partner").on(table.partnerId, table.status),
  }),
)

export const partnerAttributionHistory = pgTable(
  "partner_attribution_history",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    attributionId: text("attribution_id")
      .notNull()
      .references(() => partnerAttributions.id),
    studentUserId: text("student_user_id")
      .notNull()
      .references(() => users.id),
    previousPartnerId: text("previous_partner_id").references(() => partnerProfiles.id),
    newPartnerId: text("new_partner_id").references(() => partnerProfiles.id),
    changedBy: text("changed_by")
      .notNull()
      .references(() => users.id),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    attrIdx: index("idx_partner_attr_history_attr").on(table.attributionId),
  }),
)

// ---------------------------------------------------------------------------
// 3. Group Quotes, Commission Rules & Immutable Financial Ledger
// ---------------------------------------------------------------------------

export const partnerGroupQuotes = pgTable(
  "partner_group_quotes",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    partnerId: text("partner_id").references(() => partnerProfiles.id),
    organisationName: text("organisation_name").notNull(),
    programmeId: text("programme_id")
      .notNull()
      .references(() => academicProgrammes.id),
    pathwayId: text("pathway_id").references(() => programmePathways.id),
    courseId: text("course_id").references(() => courses.id),
    seatCount: integer("seat_count").notNull(),
    originalUnitPrice: numeric("original_unit_price", { precision: 14, scale: 2 }).notNull(),
    discountAmountPerSeat: numeric("discount_amount_per_seat", { precision: 14, scale: 2 }).notNull(),
    finalUnitPrice: numeric("final_unit_price", { precision: 14, scale: 2 }).notNull(),
    validFrom: timestamp("valid_from").notNull(),
    validUntil: timestamp("valid_until").notNull(),
    status: text("status").notNull().default("pending"), // pending | approved | expired | revoked
    approvedBy: text("approved_by").references(() => users.id),
    approvedAt: timestamp("approved_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    partnerStatusIdx: index("idx_partner_group_quotes_partner").on(table.partnerId, table.status),
  }),
)

export const partnerCommissionRules = pgTable(
  "partner_commission_rules",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    version: integer("version").notNull().default(1),
    name: text("name").notNull(),
    ruleCategory: text("rule_category").notNull(), // referral_bracket | venue_share | course_override | programme_override | partner_override | group_quote_override
    priority: integer("priority").notNull().default(100),
    minMonthlyQualifyingStudents: integer("min_monthly_qualifying_students"),
    maxMonthlyQualifyingStudents: integer("max_monthly_qualifying_students"),
    ratePct: numeric("rate_pct", { precision: 5, scale: 2 }).notNull(),
    calculationBasis: text("calculation_basis").notNull().default("gross_cleared_tuition"),
    programmeId: text("programme_id").references(() => academicProgrammes.id),
    courseId: text("course_id").references(() => courses.id),
    partnerId: text("partner_id").references(() => partnerProfiles.id),
    effectiveFrom: timestamp("effective_from").notNull().defaultNow(),
    effectiveTo: timestamp("effective_to"),
    isActive: boolean("is_active").notNull().default(true),
    approvedBy: text("approved_by").references(() => users.id),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    activeCategoryIdx: index("idx_commission_rules_active").on(table.isActive, table.ruleCategory, table.priority),
  }),
)

export const partnerCommissionLedger = pgTable(
  "partner_commission_ledger",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partnerProfiles.id),
    studentUserId: text("student_user_id")
      .notNull()
      .references(() => users.id),
    programmeEnrolmentId: text("programme_enrolment_id").references(() => programmeEnrolments.id),
    paymentId: text("payment_id")
      .notNull()
      .references(() => payments.id),
    paymentReference: text("payment_reference").notNull(),
    courseId: text("course_id").references(() => courses.id),
    groupQuoteId: text("group_quote_id").references(() => partnerGroupQuotes.id),
    ruleId: text("rule_id").references(() => partnerCommissionRules.id),
    ruleVersion: integer("rule_version").notNull().default(1),
    entryCategory: text("entry_category").notNull(), // referral_commission | venue_share | manual_adjustment
    entryType: text("entry_type").notNull(), // earn | reversal
    parentLedgerId: text("parent_ledger_id"),
    adjustmentEventId: text("adjustment_event_id"),
    calculationMonth: text("calculation_month").notNull(), // YYYY-MM
    bracketPosition: integer("bracket_position"),
    countsTowardMonthlyVolume: boolean("counts_toward_monthly_volume").notNull().default(false),
    originalTuitionAmount: numeric("original_tuition_amount", { precision: 14, scale: 2 }).notNull(),
    approvedDiscountAmount: numeric("approved_discount_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
    eligiblePaymentAmount: numeric("eligible_payment_amount", { precision: 14, scale: 2 }).notNull(),
    commissionRatePct: numeric("commission_rate_pct", { precision: 5, scale: 2 }).notNull(),
    commissionAmount: numeric("commission_amount", { precision: 14, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("NGN"),
    status: text("status").notNull().default("pending"), // pending | approved | available | withdrawal_requested | processing | paid | reversed | rejected
    payoutRequestId: text("payout_request_id"),
    disputeStatus: text("dispute_status").notNull().default("none"), // none | disputed | resolved
    disputeNote: text("dispute_note"),
    eligibleAt: timestamp("eligible_at"),
    calculatedAt: timestamp("calculated_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    paymentPartnerCategoryUnique: uniqueIndex("uniq_commission_ledger_payment_event")
      .on(table.paymentId, table.partnerId, table.entryCategory, table.entryType)
      .where(sql`${table.entryCategory} <> 'manual_adjustment'`),
    adjustmentEventUnique: uniqueIndex("uniq_commission_ledger_adjustment_event")
      .on(table.adjustmentEventId)
      .where(sql`${table.adjustmentEventId} IS NOT NULL`),
    partnerStatusIdx: index("idx_commission_ledger_partner_status").on(table.partnerId, table.status),
    partnerMonthIdx: index("idx_commission_ledger_partner_month").on(table.partnerId, table.calculationMonth),
    studentIdx: index("idx_commission_ledger_student").on(table.studentUserId),
  }),
)

// ---------------------------------------------------------------------------
// 4. Payout Accounts, Withdrawal Requests & Settlements
// ---------------------------------------------------------------------------

export const partnerPayoutAccounts = pgTable(
  "partner_payout_accounts",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partnerProfiles.id),
    bankName: text("bank_name").notNull(),
    bankCode: text("bank_code").notNull(),
    accountName: text("account_name").notNull(),
    accountNumberEncrypted: text("account_number_encrypted").notNull(),
    accountNumberLast4: text("account_number_last4").notNull(),
    isPrimary: boolean("is_primary").notNull().default(true),
    verificationStatus: text("verification_status").notNull().default("pending"), // pending | verified | rejected
    verifiedBy: text("verified_by").references(() => users.id),
    verifiedAt: timestamp("verified_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    partnerIdx: index("idx_payout_accounts_partner").on(table.partnerId),
  }),
)

export const partnerPayoutRequests = pgTable(
  "partner_payout_requests",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partnerProfiles.id),
    payoutAccountId: text("payout_account_id")
      .notNull()
      .references(() => partnerPayoutAccounts.id),
    batchId: text("batch_id"),
    requestedAmount: numeric("requested_amount", { precision: 14, scale: 2 }).notNull(),
    feeDeducted: numeric("fee_deducted", { precision: 14, scale: 2 }).notNull().default("0.00"),
    taxWithheld: numeric("tax_withheld", { precision: 14, scale: 2 }).notNull().default("0.00"),
    netPayableAmount: numeric("net_payable_amount", { precision: 14, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("NGN"),
    status: text("status").notNull().default("requested"), // requested | under_review | approved | processing | paid | rejected | failed
    partnerNote: text("partner_note"),
    adminNote: text("admin_note"),
    rejectionReason: text("rejection_reason"),
    reviewedBy: text("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at"),
    requestedAt: timestamp("requested_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    partnerStatusIdx: index("idx_payout_requests_partner_status").on(table.partnerId, table.status),
    statusIdx: index("idx_payout_requests_status").on(table.status, table.requestedAt),
  }),
)

export const partnerPayoutTransactions = pgTable(
  "partner_payout_transactions",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    payoutRequestId: text("payout_request_id")
      .notNull()
      .unique()
      .references(() => partnerPayoutRequests.id),
    partnerId: text("partner_id")
      .notNull()
      .references(() => partnerProfiles.id),
    settledAmount: numeric("settled_amount", { precision: 14, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("NGN"),
    settlementChannel: text("settlement_channel").notNull().default("bank_transfer"),
    settlementReference: text("settlement_reference").notNull().unique(),
    recordedBy: text("recorded_by")
      .notNull()
      .references(() => users.id),
    settledAt: timestamp("settled_at").notNull().defaultNow(),
    failureReason: text("failure_reason"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    requestUniqueIdx: uniqueIndex("uniq_payout_tx_request").on(table.payoutRequestId),
    refUniqueIdx: uniqueIndex("uniq_payout_tx_reference").on(table.settlementReference),
  }),
)

// ---------------------------------------------------------------------------
// 5. Marketing Resources & Immutable Security / Compliance Audit Log
// ---------------------------------------------------------------------------

export const partnerMarketingResources = pgTable(
  "partner_marketing_resources",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category").notNull(), // flyer | brochure | social_graphic | whatsapp_banner | copy_script | faq | guidelines
    fileUrl: text("file_url"),
    copyText: text("copy_text"),
    targetProgrammeCode: text("target_programme_code"),
    targetCourseSlug: text("target_course_slug"),
    isPublished: boolean("is_published").notNull().default(false),
    uploadedBy: text("uploaded_by").references(() => users.id),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    publishedIdx: index("idx_marketing_resources_published").on(table.isPublished, table.category),
  }),
)

export const partnerAuditLogs = pgTable(
  "partner_audit_logs",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    actorId: text("actor_id").references(() => users.id),
    actorRole: text("actor_role").notNull(),
    partnerId: text("partner_id").references(() => partnerProfiles.id),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    beforeState: jsonb("before_state").$type<Record<string, unknown> | null>(),
    afterState: jsonb("after_state").$type<Record<string, unknown> | null>(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    partnerIdx: index("idx_partner_audit_partner").on(table.partnerId, table.createdAt),
    entityIdx: index("idx_partner_audit_entity").on(table.entityType, table.entityId),
  }),
)
