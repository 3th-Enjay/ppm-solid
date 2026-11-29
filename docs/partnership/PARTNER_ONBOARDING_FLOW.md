# SkillUp Partner Management System — Onboarding, KYC & Orientation Flow

**Parent Specification:** [`../../PARTNERSHIP.md`](../../PARTNERSHIP.md)

---

## 1. End-to-End 6-Stage Partner Lifecycle (`D10`)

```
[Stage 1: Discovery (/partners)]
        │
        ▼
[Stage 2: Application (/partners/apply)] ──(save draft)──► [draft]
        │ (submit)
        ▼
[Stage 3: Admin Review (/admin/partners/applications)]
   ├──► [submitted] ──► [under_review]
   ├──► [additional_info_required] ──(applicant updates)──► [under_review]
   ├──► [rejected] (Brevo rejection email + reason)
   └──► [approved]
        │
        ▼
[Stage 4: Account & Link Provisioning (Transactional)]
   • Create/assign user with role = 'partner'
   • Create partner_profiles (partner_code, status = 'onboarding')
   • Create default referral link (/register?ref=PARTNER_CODE)
   • Initialize KYC, orientation & bank setup gates
   • Dispatch Brevo approval + secure password-setup link
        │
        ▼
[Stage 5: KYC, Orientation & Payout Bank Setup (/partner/onboarding)]
   • Terms acceptance + KYC submission + orientation checklist + bank details
   • Mandatory admin KYC/bank verification (as configured)
        │ (mandatory activation gates satisfied)
        ▼
[Stage 6: Active Partner (/partner)]
   • Referral links active for attribution & commission accrual
   • (Admin may suspend [suspended] for policy/conduct breach)
```

---

## 2. Supported Partner Categories & Intake Fields (`D10`)

### Supported Categories
- `individual` (Individuals)
- `influencer_creator` (Influencers and creators)
- `school` (Schools)
- `church_religious` (Churches and religious communities)
- `ngo` (NGOs)
- `corporate_hr` (Corporate HR teams)
- `venue_community_hub` (Venues and community hubs)
- `education_consultant` (Education consultants)
- `other_organisation` (Other approved organisations)

### Application Fields (`/partners/apply`)
- Full name, email address, phone number, city & state.
- Entity type (`individual` | `organisation`) and organisation/business name (required if `organisation`).
- Requested model(s): `referral`, `venue`, `institutional` (combinable).
- Audience/community description, primary marketing channels, reason for partnering, relevant experience.
- Venue details (if `venue` selected): physical address, seating capacity, power backup & internet availability.
- Explicit acceptance of SkillUp Partner Terms (`terms_accepted`, `terms_version`, timestamp).

---

## 3. Unified Authentication & Assisted Registration Guardrail

- **Single Auth System:** Partners authenticate at `/login` via `users` + JWT + HttpOnly `token` cookie (`lib/auth.ts`, `lib/jwt.ts`) and route to `/partner` (`lib/role-routing.ts`, `proxy.ts`).
- **Password Provisioning:** New partner accounts receive a secure 1-hour `/reset-password` setup link via Brevo (never plaintext passwords in email). Existing `admin`, `finance`, or `instructor` emails cannot be silently overwritten into `partner`.
- **Partner-Assisted Student Registration (`D10`):** Partners may assist prospective learners by sharing secure referral/invitation links pointing directly to `/register?ref=<PARTNER_CODE>` (optionally pre-filling programme/course query parameters). There is **no** separate partner-owned student registration database or bypass around OTP verification, teen guardian consent, or BYOL acknowledgement.

---

## 4. Onboarding Gates: Referral Activation vs. Payout Eligibility

Referral-link activation and payout eligibility are independently gated by configurable `partner_onboarding_steps` and verification statuses:

1. **Terms Acceptance** (`terms_accepted = true`)
2. **KYC Submission & Verification** (`partner_kyc_submissions.status = 'verified'`)
3. **Orientation Checklist Completion** (programme rules, Skill Acquisition vs. Career Readiness distinction, 60-day first-touch attribution, proportional instalments & monthly brackets, refund reversals, cash prohibition, marketing kit)
4. **Payout Bank Account Setup & Verification** (`partner_payout_accounts`)

> **Unresolved Operational Rules (`PENDING_ADMIN_APPROVAL` — `D10a`):**
> - Exact KYC document requirements for **Individual** vs. **Organisational** partners (e.g., NIN / CAC / TIN / Utility Bill).
> - Which orientation steps are mandatory before **referral-link activation** vs. **payout eligibility**.
> - Whether bank account name must strictly match the verified partner's legal or registered organisation name.
