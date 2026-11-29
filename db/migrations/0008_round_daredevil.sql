ALTER TYPE "public"."user_role" ADD VALUE IF NOT EXISTS 'partner';--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_applications" (
	"id" text PRIMARY KEY NOT NULL,
	"applicant_user_id" text,
	"applicant_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"entity_type" text DEFAULT 'individual' NOT NULL,
	"organisation_name" text,
	"partner_category" text NOT NULL,
	"requested_models" jsonb DEFAULT '["referral"]'::jsonb NOT NULL,
	"city" text NOT NULL,
	"state" text NOT NULL,
	"audience_description" text NOT NULL,
	"marketing_channels" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reason" text NOT NULL,
	"experience" text,
	"venue_details" jsonb,
	"terms_accepted" boolean DEFAULT false NOT NULL,
	"terms_version" text DEFAULT 'v1.0' NOT NULL,
	"terms_accepted_at" timestamp,
	"status" text DEFAULT 'submitted' NOT NULL,
	"internal_notes" text,
	"applicant_feedback_request" text,
	"rejection_reason" text,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_attribution_history" (
	"id" text PRIMARY KEY NOT NULL,
	"attribution_id" text NOT NULL,
	"student_user_id" text NOT NULL,
	"previous_partner_id" text,
	"new_partner_id" text,
	"changed_by" text NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_attributions" (
	"id" text PRIMARY KEY NOT NULL,
	"student_user_id" text NOT NULL,
	"partner_id" text NOT NULL,
	"referral_link_id" text,
	"click_id" text,
	"attribution_source" text DEFAULT 'referral_link' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"ineligible_reason" text,
	"attributed_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "partner_attributions_student_user_id_unique" UNIQUE("student_user_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_id" text,
	"actor_role" text NOT NULL,
	"partner_id" text,
	"action" text NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_campaigns" (
	"id" text PRIMARY KEY NOT NULL,
	"partner_id" text NOT NULL,
	"name" text NOT NULL,
	"utm_campaign" text NOT NULL,
	"target_programme_id" text,
	"target_course_id" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_commission_ledger" (
	"id" text PRIMARY KEY NOT NULL,
	"partner_id" text NOT NULL,
	"student_user_id" text NOT NULL,
	"programme_enrolment_id" text,
	"payment_id" text NOT NULL,
	"payment_reference" text NOT NULL,
	"course_id" text,
	"group_quote_id" text,
	"rule_id" text,
	"rule_version" integer DEFAULT 1 NOT NULL,
	"entry_category" text NOT NULL,
	"entry_type" text NOT NULL,
	"parent_ledger_id" text,
	"adjustment_event_id" text,
	"calculation_month" text NOT NULL,
	"bracket_position" integer,
	"counts_toward_monthly_volume" boolean DEFAULT false NOT NULL,
	"original_tuition_amount" numeric(14, 2) NOT NULL,
	"approved_discount_amount" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"eligible_payment_amount" numeric(14, 2) NOT NULL,
	"commission_rate_pct" numeric(5, 2) NOT NULL,
	"commission_amount" numeric(14, 2) NOT NULL,
	"currency" text DEFAULT 'NGN' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"payout_request_id" text,
	"dispute_status" text DEFAULT 'none' NOT NULL,
	"dispute_note" text,
	"eligible_at" timestamp,
	"calculated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_commission_rules" (
	"id" text PRIMARY KEY NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"name" text NOT NULL,
	"rule_category" text NOT NULL,
	"priority" integer DEFAULT 100 NOT NULL,
	"min_monthly_qualifying_students" integer,
	"max_monthly_qualifying_students" integer,
	"rate_pct" numeric(5, 2) NOT NULL,
	"calculation_basis" text DEFAULT 'gross_cleared_tuition' NOT NULL,
	"programme_id" text,
	"course_id" text,
	"partner_id" text,
	"effective_from" timestamp DEFAULT now() NOT NULL,
	"effective_to" timestamp,
	"is_active" boolean DEFAULT true NOT NULL,
	"approved_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_group_quotes" (
	"id" text PRIMARY KEY NOT NULL,
	"partner_id" text,
	"organisation_name" text NOT NULL,
	"programme_id" text NOT NULL,
	"pathway_id" text,
	"course_id" text,
	"seat_count" integer NOT NULL,
	"original_unit_price" numeric(14, 2) NOT NULL,
	"discount_amount_per_seat" numeric(14, 2) NOT NULL,
	"final_unit_price" numeric(14, 2) NOT NULL,
	"valid_from" timestamp NOT NULL,
	"valid_until" timestamp NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"approved_by" text,
	"approved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_kyc_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"partner_id" text NOT NULL,
	"document_type" text NOT NULL,
	"document_number_masked" text,
	"document_storage_url" text NOT NULL,
	"legal_or_org_name" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"review_note" text,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_marketing_resources" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"category" text NOT NULL,
	"file_url" text,
	"copy_text" text,
	"target_programme_code" text,
	"target_course_slug" text,
	"is_published" boolean DEFAULT false NOT NULL,
	"uploaded_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_onboarding_progress" (
	"id" text PRIMARY KEY NOT NULL,
	"partner_id" text NOT NULL,
	"step_id" text NOT NULL,
	"completed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_onboarding_steps" (
	"id" text PRIMARY KEY NOT NULL,
	"step_key" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"display_order" integer DEFAULT 1 NOT NULL,
	"gate_type" text DEFAULT 'link_activation' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "partner_onboarding_steps_step_key_unique" UNIQUE("step_key")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_payout_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"partner_id" text NOT NULL,
	"bank_name" text NOT NULL,
	"bank_code" text NOT NULL,
	"account_name" text NOT NULL,
	"account_number_encrypted" text NOT NULL,
	"account_number_last4" text NOT NULL,
	"is_primary" boolean DEFAULT true NOT NULL,
	"verification_status" text DEFAULT 'pending' NOT NULL,
	"verified_by" text,
	"verified_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_payout_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"partner_id" text NOT NULL,
	"payout_account_id" text NOT NULL,
	"batch_id" text,
	"requested_amount" numeric(14, 2) NOT NULL,
	"fee_deducted" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"tax_withheld" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"net_payable_amount" numeric(14, 2) NOT NULL,
	"currency" text DEFAULT 'NGN' NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"partner_note" text,
	"admin_note" text,
	"rejection_reason" text,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"requested_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_payout_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"payout_request_id" text NOT NULL,
	"partner_id" text NOT NULL,
	"settled_amount" numeric(14, 2) NOT NULL,
	"currency" text DEFAULT 'NGN' NOT NULL,
	"settlement_channel" text DEFAULT 'bank_transfer' NOT NULL,
	"settlement_reference" text NOT NULL,
	"recorded_by" text NOT NULL,
	"settled_at" timestamp DEFAULT now() NOT NULL,
	"failure_reason" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "partner_payout_transactions_payout_request_id_unique" UNIQUE("payout_request_id"),
	CONSTRAINT "partner_payout_transactions_settlement_reference_unique" UNIQUE("settlement_reference")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"application_id" text,
	"partner_code" text NOT NULL,
	"entity_type" text DEFAULT 'individual' NOT NULL,
	"organisation_name" text,
	"approved_models" jsonb DEFAULT '["referral"]'::jsonb NOT NULL,
	"partner_category" text NOT NULL,
	"phone" text NOT NULL,
	"city" text NOT NULL,
	"state" text NOT NULL,
	"status" text DEFAULT 'onboarding' NOT NULL,
	"kyc_status" text DEFAULT 'not_submitted' NOT NULL,
	"onboarding_completed_at" timestamp,
	"agreement_accepted_at" timestamp,
	"agreement_expires_at" timestamp,
	"suspension_reason" text,
	"internal_notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "partner_profiles_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "partner_profiles_partner_code_unique" UNIQUE("partner_code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_referral_clicks" (
	"id" text PRIMARY KEY NOT NULL,
	"partner_id" text,
	"referral_link_id" text,
	"referral_code" text NOT NULL,
	"visitor_fingerprint_hash" text,
	"ip_hash" text,
	"user_agent_hash" text,
	"landing_path" text DEFAULT '/register' NOT NULL,
	"attribution_eligible" boolean DEFAULT true NOT NULL,
	"ineligible_reason" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "partner_referral_links" (
	"id" text PRIMARY KEY NOT NULL,
	"partner_id" text NOT NULL,
	"campaign_id" text,
	"referral_code" text NOT NULL,
	"target_path" text DEFAULT '/register' NOT NULL,
	"query_params" jsonb DEFAULT '{}'::jsonb,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"clicks_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "partner_referral_links_referral_code_unique" UNIQUE("referral_code")
);
--> statement-breakpoint
ALTER TABLE "campuses" ADD COLUMN IF NOT EXISTS "venue_partner_id" text;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_applications" ADD CONSTRAINT "partner_applications_applicant_user_id_users_id_fk" FOREIGN KEY ("applicant_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_applications" ADD CONSTRAINT "partner_applications_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_attribution_history" ADD CONSTRAINT "partner_attribution_history_attribution_id_partner_attributions_id_fk" FOREIGN KEY ("attribution_id") REFERENCES "public"."partner_attributions"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_attribution_history" ADD CONSTRAINT "partner_attribution_history_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_attribution_history" ADD CONSTRAINT "partner_attribution_history_previous_partner_id_partner_profiles_id_fk" FOREIGN KEY ("previous_partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_attribution_history" ADD CONSTRAINT "partner_attribution_history_new_partner_id_partner_profiles_id_fk" FOREIGN KEY ("new_partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_attribution_history" ADD CONSTRAINT "partner_attribution_history_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_attributions" ADD CONSTRAINT "partner_attributions_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_attributions" ADD CONSTRAINT "partner_attributions_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_attributions" ADD CONSTRAINT "partner_attributions_referral_link_id_partner_referral_links_id_fk" FOREIGN KEY ("referral_link_id") REFERENCES "public"."partner_referral_links"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_attributions" ADD CONSTRAINT "partner_attributions_click_id_partner_referral_clicks_id_fk" FOREIGN KEY ("click_id") REFERENCES "public"."partner_referral_clicks"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_audit_logs" ADD CONSTRAINT "partner_audit_logs_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_audit_logs" ADD CONSTRAINT "partner_audit_logs_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_campaigns" ADD CONSTRAINT "partner_campaigns_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_campaigns" ADD CONSTRAINT "partner_campaigns_target_programme_id_academic_programmes_id_fk" FOREIGN KEY ("target_programme_id") REFERENCES "public"."academic_programmes"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_campaigns" ADD CONSTRAINT "partner_campaigns_target_course_id_courses_id_fk" FOREIGN KEY ("target_course_id") REFERENCES "public"."courses"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_ledger" ADD CONSTRAINT "partner_commission_ledger_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_ledger" ADD CONSTRAINT "partner_commission_ledger_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_ledger" ADD CONSTRAINT "partner_commission_ledger_programme_enrolment_id_programme_enrolments_id_fk" FOREIGN KEY ("programme_enrolment_id") REFERENCES "public"."programme_enrolments"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_ledger" ADD CONSTRAINT "partner_commission_ledger_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_ledger" ADD CONSTRAINT "partner_commission_ledger_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_ledger" ADD CONSTRAINT "partner_commission_ledger_group_quote_id_partner_group_quotes_id_fk" FOREIGN KEY ("group_quote_id") REFERENCES "public"."partner_group_quotes"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_ledger" ADD CONSTRAINT "partner_commission_ledger_rule_id_partner_commission_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."partner_commission_rules"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_rules" ADD CONSTRAINT "partner_commission_rules_programme_id_academic_programmes_id_fk" FOREIGN KEY ("programme_id") REFERENCES "public"."academic_programmes"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_rules" ADD CONSTRAINT "partner_commission_rules_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_rules" ADD CONSTRAINT "partner_commission_rules_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_commission_rules" ADD CONSTRAINT "partner_commission_rules_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_group_quotes" ADD CONSTRAINT "partner_group_quotes_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_group_quotes" ADD CONSTRAINT "partner_group_quotes_programme_id_academic_programmes_id_fk" FOREIGN KEY ("programme_id") REFERENCES "public"."academic_programmes"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_group_quotes" ADD CONSTRAINT "partner_group_quotes_pathway_id_programme_pathways_id_fk" FOREIGN KEY ("pathway_id") REFERENCES "public"."programme_pathways"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_group_quotes" ADD CONSTRAINT "partner_group_quotes_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_group_quotes" ADD CONSTRAINT "partner_group_quotes_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_kyc_submissions" ADD CONSTRAINT "partner_kyc_submissions_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_kyc_submissions" ADD CONSTRAINT "partner_kyc_submissions_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_marketing_resources" ADD CONSTRAINT "partner_marketing_resources_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_onboarding_progress" ADD CONSTRAINT "partner_onboarding_progress_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_onboarding_progress" ADD CONSTRAINT "partner_onboarding_progress_step_id_partner_onboarding_steps_id_fk" FOREIGN KEY ("step_id") REFERENCES "public"."partner_onboarding_steps"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_payout_accounts" ADD CONSTRAINT "partner_payout_accounts_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_payout_accounts" ADD CONSTRAINT "partner_payout_accounts_verified_by_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_payout_requests" ADD CONSTRAINT "partner_payout_requests_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_payout_requests" ADD CONSTRAINT "partner_payout_requests_payout_account_id_partner_payout_accounts_id_fk" FOREIGN KEY ("payout_account_id") REFERENCES "public"."partner_payout_accounts"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_payout_requests" ADD CONSTRAINT "partner_payout_requests_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_payout_transactions" ADD CONSTRAINT "partner_payout_transactions_payout_request_id_partner_payout_requests_id_fk" FOREIGN KEY ("payout_request_id") REFERENCES "public"."partner_payout_requests"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_payout_transactions" ADD CONSTRAINT "partner_payout_transactions_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_payout_transactions" ADD CONSTRAINT "partner_payout_transactions_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_profiles" ADD CONSTRAINT "partner_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_profiles" ADD CONSTRAINT "partner_profiles_application_id_partner_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."partner_applications"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_referral_clicks" ADD CONSTRAINT "partner_referral_clicks_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_referral_clicks" ADD CONSTRAINT "partner_referral_clicks_referral_link_id_partner_referral_links_id_fk" FOREIGN KEY ("referral_link_id") REFERENCES "public"."partner_referral_links"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_referral_links" ADD CONSTRAINT "partner_referral_links_partner_id_partner_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "partner_referral_links" ADD CONSTRAINT "partner_referral_links_campaign_id_partner_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."partner_campaigns"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_apps_status" ON "partner_applications" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_apps_email" ON "partner_applications" USING btree ("email");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_attr_history_attr" ON "partner_attribution_history" USING btree ("attribution_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_partner_attr_student" ON "partner_attributions" USING btree ("student_user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_attr_partner" ON "partner_attributions" USING btree ("partner_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_audit_partner" ON "partner_audit_logs" USING btree ("partner_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_audit_entity" ON "partner_audit_logs" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_campaigns_partner" ON "partner_campaigns" USING btree ("partner_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_commission_ledger_payment_event" ON "partner_commission_ledger" USING btree ("payment_id","partner_id","entry_category","entry_type") WHERE "partner_commission_ledger"."entry_category" <> 'manual_adjustment';--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_commission_ledger_adjustment_event" ON "partner_commission_ledger" USING btree ("adjustment_event_id") WHERE "partner_commission_ledger"."adjustment_event_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_commission_ledger_partner_status" ON "partner_commission_ledger" USING btree ("partner_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_commission_ledger_partner_month" ON "partner_commission_ledger" USING btree ("partner_id","calculation_month");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_commission_ledger_student" ON "partner_commission_ledger" USING btree ("student_user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_commission_rules_active" ON "partner_commission_rules" USING btree ("is_active","rule_category","priority");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_group_quotes_partner" ON "partner_group_quotes" USING btree ("partner_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_kyc_partner_status" ON "partner_kyc_submissions" USING btree ("partner_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_marketing_resources_published" ON "partner_marketing_resources" USING btree ("is_published","category");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_partner_onboarding_progress" ON "partner_onboarding_progress" USING btree ("partner_id","step_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_partner_onboarding_step_key" ON "partner_onboarding_steps" USING btree ("step_key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_payout_accounts_partner" ON "partner_payout_accounts" USING btree ("partner_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_payout_requests_partner_status" ON "partner_payout_requests" USING btree ("partner_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_payout_requests_status" ON "partner_payout_requests" USING btree ("status","requested_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_payout_tx_request" ON "partner_payout_transactions" USING btree ("payout_request_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_payout_tx_reference" ON "partner_payout_transactions" USING btree ("settlement_reference");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_partner_profiles_user" ON "partner_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_partner_profiles_code" ON "partner_profiles" USING btree ("partner_code");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_profiles_status" ON "partner_profiles" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_ref_clicks_link_date" ON "partner_referral_clicks" USING btree ("referral_link_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_ref_clicks_partner_date" ON "partner_referral_clicks" USING btree ("partner_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uniq_partner_referral_code" ON "partner_referral_links" USING btree ("referral_code");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_partner_referral_links_partner" ON "partner_referral_links" USING btree ("partner_id");
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "campuses" ADD CONSTRAINT "campuses_venue_partner_id_partner_profiles_id_fk" FOREIGN KEY ("venue_partner_id") REFERENCES "public"."partner_profiles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_campuses_venue_partner" ON "campuses" USING btree ("venue_partner_id");
