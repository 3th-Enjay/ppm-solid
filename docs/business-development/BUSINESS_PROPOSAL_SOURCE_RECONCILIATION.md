# SKILLUP DIGITECH ACADEMY — SOURCE RECONCILIATION & INTERNAL COMPARISON REPORT

**Document Purpose:** Internal audit trail comparing the original source proposals against the newly authored, rebranded Business Proposal and Partnership Proposal, plus cross-verification against the live SkillUp LMS repository.

**Date:** November 2026  
**Prepared For:** Gideon Okeke (CEO of PMM) & Nelson Nwatu (Co-founder, SkillUp Digitech Academy)

---

## 1. Source Documents Located and Reviewed

Both original Word source files were located directly in the repository root and inspected completely (body paragraphs, headings, tables, headers, footers, and document metadata):

1. **Original Business Proposal:** `Skillup_Business_Proposal.docx` (10 sections + Acceptance signature table, header `"Skillup Digitech | Penthauze Media & Marketing"`, dated November 2026).
2. **Original Partnership Proposal:** `Skillup_Partnership_Proposal.docx` (11 sections + Partnership Agreement and Signatures table, header `"Skillup Digitech | Penthauze Media & Marketing"`, dated November 2026).

---

## 2. Summary of Business Logic Preserved Without Silent Alteration

All documented commercial, operational, academic, and legal terms from the two original proposals were preserved intact:

| Domain | Preserved Source Facts & Figures |
| :--- | :--- |
| **Corporate Relationship** | SkillUp Digitech Academy sits within / serves as the training arm of **Penthauze Media & Marketing (PMM)**, a digital marketing agency delivering consulting, education, and implementation. |
| **Target Audiences** | School leavers, students, working professionals, adults, entrepreneurs/business owners, creators, schools, churches, communities, NGOs, HR teams, and employers. |
| **8 Core Programmes** | (1) AI Basics 101, (2) Social Media Management, (3) Full Stack Development (with AI), (4) AI Automation, (5) Digital Marketing, (6) LinkedIn Optimisation, (7) YouTube Automation, (8) Canva Basics & Digital Literacy. |
| **Training Format** | **12 weeks** per programme; **8 sessions/month**, **~3 hours** each; **Weekends (Saturday & Sunday)**; **Hybrid** (physical training days + live online + recorded revision materials); **max 50 learners/cohort**. |
| **Assessment & Credentials** | Weekly practical projects + final capstone project; public portfolio publishing on LinkedIn and YouTube; **Certificate of Proficiency** and **Certificate of Completion** issued solely by SkillUp. |
| **Admission Prerequisites** | Every learner must have: (1) YouTube account, (2) LinkedIn account, and (3) their own laptop (each learner uses only their own laptop). |
| **Pricing & Payment Terms** | **₦50,000** standard fee per learner per programme; full payment or **two instalments** agreed before cohort start; Paystack / Flutterwave or official bank transfer; partners never collect cash; bundles/group discounts available for **20+ learners**. |
| **Partnership Models** | **Referral Partner**, **Venue Partner**, and **Institutional Partner** (combinable). |
| **Commission & Facility Share** | Tiered monthly referral commission: **1–10 learners = 10% (₦5,000)**, **11–30 = 12.5% (₦6,250)**, **31+ = 15% (₦7,500)**; worked example of 25 learners = **₦143,750**. Venue partners receive **10% facility share** on venue-trained learners in addition to referral commission. |
| **Payout & Governance Rules** | Cleared payments only; first-touch dashboard/link/code attribution; monthly payout by the **10th of the following month**; **14-day** statement dispute window; no unauthorised discounts; **1-year renewable term**; **30 days' written termination notice**; IP retained by SkillUp/PMM; non-exclusive unless addendum signed. |

---

## 3. Structural, Communication & Brand Improvements Applied

1. **Distinct Audience Positioning (Fixing Original Overlap):**
   - *Issue in source:* `Skillup_Business_Proposal.docx` was written almost entirely as a cohort-hosting partner pitch (`"Prepared for: [Partner / Organisation name]"`, `"We invite you to host or promote a Skillup Digitech cohort"`), duplicating much of `Skillup_Partnership_Proposal.docx`.
   - *Improvement:* Refocused `SKILLUP_DIGITECH_BUSINESS_PROPOSAL.md` as an institutional, investor-ready, B2B/B2C Business Proposal covering value proposition across all six stakeholder groups, unit economics, acquisition strategy, competitive positioning, and risk controls—while preserving all original commercial terms and cohort-hosting terms.
2. **Official Identity & Leadership Integration:**
   - Replaced bracketed `[phone]` and `[email]` placeholders in both originals with `08159108862` and `support@skillup-digitech.com.ng`, plus `https://skillup-digitech.com.ng` and exact organisation name **SkillUp Digitech Academy**.
   - Added dedicated Leadership sections featuring **Gideon Okeke — CEO of PMM** and **Nelson Nwatu — Co-founder, SkillUp Digitech Academy** without inventing unsupported biographies or ownership shares.
3. **Official Rebrand V2 Visual Identity:**
   - Applied the canonical SkillUp Rebrand V2 palette (**Russian Violet `#231651`**, **Deep Night Plum `#150C33`**, **Electric Violet `#613399`**, **Mint `#D6FFF6`**, **Emerald `#0A5C4A`**, **Soft Ice Lavender `#E8E3F5`**, **Light Canvas `#F8FAFB`**), official Growth Mark / horizontal logos, brand motifs, structured tables, and crisp visual diagrams across `.docx` and `.pdf` outputs.
4. **Clear Separation of Fact vs. Proposal/Recommendation:**
   - Added explicit sections in the Partnership Proposal separating **proposed partnership models** from **optional future expansion avenues** (scholarship cohorts, employer talent pipelines, co-branded vendor workshops), and avoided fabricating active partner names or employment guarantees.

---

## 4. Inconsistencies, Gaps & Discrepancies Flagged for Leadership Review

The following discrepancies were discovered when comparing the original proposals against one another and against the live LMS codebase (`scripts/seed-technology-catalog.ts`, `docs/design/SKILLUP_V2_BRAND_GUIDELINES.md`, `app/(public)/contact/page.tsx`):

| # | Area | Original Proposal Value | Live LMS / Repo Value | Status & Explanation |
| :-: | :--- | :--- | :--- | :--- |
| **F1** | **Course Catalogue & Naming** | **8 programmes:** AI Basics 101, Social Media Management, Full Stack Development (with AI), AI Automation, Digital Marketing, LinkedIn Optimisation, YouTube Automation, Canva Basics & Digital Literacy. | **10 seeded courses** across 2 Academic Programmes (*Skill Acquisition* + *Career Readiness*): Basic Digital Literacy (`BDL-101`), Basic AI 101 (`AI-101`), AI Engineering (`AIE-201`), AI Automation (`AIA-201`), Frontend Dev (`FED-201`), Backend Dev (`BED-201`), Digital Marketing (`DM-201`), Graphic Design (`GD-201`), Video Editing (`VE-201`), Social Media Management (`SMM-201`). | **Flagged:** LinkedIn Optimisation & YouTube Automation appear in the Word proposals but not in the LMS seeder; conversely, Graphic Design, Video Editing, Frontend/Backend split, and AI Engineering appear in the LMS. Proposals retain the 8 documented courses; leadership should confirm whether to unify both lists. |
| **F2** | **Tuition Pricing** | Flat **₦50,000** per learner per programme. | LMS seeder lists `BDL-101` & `AI-101` at **₦0 (Free Foundation)** and specialist courses at **₦90,000 – ₦150,000** (`DM/GD/VE: ₦90k`, `SMM: ₦100k`, `AIA/FED/BED: ₦120k`, `AIE: ₦150k`). | **Flagged:** Proposals strictly preserve **₦50,000** as instructed. Leadership must decide which pricing tier is authoritative for external distribution and update either the proposals or LMS catalog accordingly. |
| **F3** | **Cohort Maximum Capacity** | **Maximum 50 learners** per cohort. | Enugu Main Learning Centre labs (`Lab 1 - Turing Room`, `Lab 2 - Lovelace Room`) are seeded at **30 safe seats** per physical lab (`100` for online cohorts). | **Flagged:** Physical Enugu cohorts cannot seat 50 learners in one 30-seat room without splitting sessions or using a larger partner venue. Proposals preserve "max 50" from source. |
| **F4** | **Delivery Schedule** | **8 sessions/month**, ~3 hrs each, **Weekends (Sat & Sun)**. | LMS cohorts show **weekday evening virtual** (Tue/Wed/Thu 17:00–19:00) + **Saturday physical lab** (10:00–14:00 or 14:30–18:30). | **Flagged:** Proposals retain Weekend (Sat & Sun) schedule from source docs; leadership should confirm whether hybrid cohorts run Sat+Sun or weekday-evening+Sat. |
| **F5** | **Payment Gateways** | **Paystack / Flutterwave** or bank transfer. | LMS implements **Paystack** (`lib/paystack.ts`) and bank transfer verification; **no Flutterwave integration** exists in the codebase. | **Flagged:** Mentioning Flutterwave in external proposals sets an expectation not currently supported by the LMS checkout. |
| **F6** | **Contact Details & Campus Address** | Original DOCX had `[phone]` / `[email]` placeholders and no street address. | Official brief supplies `08159108862` & `support@skillup-digitech.com.ng`. However, `app/(public)/contact/page.tsx` and `seed-technology-catalog.ts` display `09030910091`, `admissions@skillup-digitech.com.ng`, `enugu@skillup-digitech.com.ng`, and **14 Garden Avenue, GRA, Enugu**. | **Flagged:** Proposals use the official leadership-supplied `08159108862` and `support@skillup-digitech.com.ng`. Leadership should confirm whether `14 Garden Avenue, GRA, Enugu` should be added to future proposal editions and whether `/contact` in the LMS should be updated later. |
| **F7** | **Partner Dashboard Feature Parity** | Partnership Proposal describes a Partner Dashboard with referral code/link, commission wallet, marketing kit, and monthly statements. | Live LMS currently implements `student`, `instructor`, `admin`, and `finance` roles—no dedicated `partner` role or automated commission wallet exists in the codebase yet. | **Flagged:** Crucial operational finding—either partner registrations are managed manually/administratively at launch or a Partner Portal sprint is needed before promising automated self-serve commission wallets at scale. |
| **F8** | **Missing Financial Forecasts & Unspecified Commercial Parameters** | No P&L, cash flow, CapEx/OpEx budget, historical revenue, or learner volume targets; group discount % (20+ learners) and 2-instalment split % not specified. | `lib/onsite-checkout.ts` uses 50% minimum initial deposit in legacy checkout. | **Flagged:** No figures were fabricated. Unit economics in the Business Proposal are explicitly labelled as arithmetic illustrations of the ₦50,000 / 50-seat terms. |
| **F9** | **Target Audience Scope (Teens 13–18)** | Original Business Proposal mentions "school leavers, students, working professionals and adults" and "pass exams". | LMS Rebrand V2 explicitly highlights **Teenagers (13–18)** with guardian consent safeguarding alongside **Adults (18+)**. | **Flagged:** Also note `"pass exams"` in the original `Skillup_Business_Proposal.docx` Section 2 ("help school leavers, students, working professionals and adults pass exams and master in-demand digital skills")—this appears to be legacy phrasing if SkillUp is not an exam-prep centre. Retained in spirit without overstating exam prep, and flagged for cleanup. |

---

## 5. Recommendations for Leadership Approval

1. **Harmonise Catalogue & Pricing:** Decide whether external proposals should move to the LMS 10-course / `₦90,000–₦150,000` + free foundation (`BDL-101`, `AI-101`) structure, or keep the `₦50,000` flat cohort pricing for partner-hosted cohorts.
2. **Confirm Operational Readiness of Partner Dashboard & Flutterwave:** Prioritise either removing Flutterwave from external marketing copy or building the Partner Portal / Flutterwave checkout before onboarding high-volume referral partners.
3. **Supply Financial Projections Annex (for Investors/Sponsors):** Prepare a verified 12–24 month operating budget, CAC/instructor cost assumptions, and historical PMM/SkillUp traction metrics if presenting to equity investors or institutional grantmakers.
4. **Define Exact Group Discount & Instalment Terms:** Standardise the exact discount percentage for 20+ learner bundles and the exact instalment split (e.g., 50% deposit before start, 50% by Week 4) to avoid case-by-case ambiguity.
5. **Confirm Physical Campus Disclosure & Contact Consolidation:** Confirm adding `14 Garden Avenue, GRA, Enugu` to the proposals and aligning `08159108862` / `support@skillup-digitech.com.ng` across all website pages.
