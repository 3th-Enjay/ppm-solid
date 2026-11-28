# SKILLUP DIGITECH ACADEMY — BRAND ASSET INVENTORY

**Date:** November 2026  
**Repository Inventory Path:** `docs/business-development/BRAND_ASSET_INVENTORY.md`  
**Local Pictures Destination:** `C:\Users\USER\Pictures\SkillUp-Digitech-Brand-Identity\`

---

## 1. Summary & Scope Rules

All assets listed below were audited from the SkillUp Digitech Academy LMS repository (`public/brand/`, `public/images/`, and `docs/design/`).

- **Original source files were never modified, renamed, or moved** in the repository.
- **Legacy PromptCare / caregiver assets** in `public/` (including `public/icon.png`, `public/apple-icon.png`, `public/promptcare-*`, `public/ceo-promptcare.jpeg`, `public/dr-amara-okoye-director.jpeg`, and `public/placeholder-*`) were **strictly excluded**.
- **Duplicate icon copies:** `app/icon.svg` and `public/tech-academy-icon.svg` have identical SHA-256 checksums (`4351445C0A7CAB586B96BD9F5F971784F8BC3199BB175385BEEC9B5B658CDE90`) to `public/brand/skillup-favicon.svg`, so only the canonical `public/brand/skillup-favicon.svg` was copied to avoid redundant duplicates.
- **Format conversions & compiled references:** Where official SVGs were rendered into high-resolution transparent PNGs for Microsoft Word / Office / social workflows, the original SVGs are preserved alongside them and every conversion is explicitly labelled below.

---

## 2. Complete Asset Inventory

### 01-Primary-Logo/
| Asset Name | Original Source Path | Destination Path (`...\SkillUp-Digitech-Brand-Identity\...`) | Format | Asset Category | Official vs. Proposed Status | Licensing / Usage Notes |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| Primary Horizontal Logo (Light Surface) | `public/brand/skillup-logo-horizontal-light.svg` | `01-Primary-Logo\skillup-primary-logo-horizontal-light.svg` | SVG | Primary Logo | **Existing Official Asset** | Official SkillUp Rebrand V2 wordmark for white/light backgrounds; maintain 25% mark-width clearspace. |
| Primary Horizontal Logo (Light, PNG Export) | Derived from `public/brand/skillup-logo-horizontal-light.svg` | `01-Primary-Logo\skillup-primary-logo-horizontal-light.png` | PNG | Primary Logo (Converted) | **Format Conversion of Official Asset** | 1120×256px lossless transparent PNG rendered from official SVG for Word/Office/print compatibility. |

### 02-Alternative-Logos/
| Asset Name | Original Source Path | Destination Path (`...\SkillUp-Digitech-Brand-Identity\...`) | Format | Asset Category | Official vs. Proposed Status | Licensing / Usage Notes |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| Horizontal Logo (Dark Surface) | `public/brand/skillup-logo-horizontal-dark.svg` | `02-Alternative-Logos\skillup-logo-horizontal-dark.svg` | SVG | Alternative Logo | **Existing Official Asset** | Use on Russian Violet (`#231651`) or Deep Night Plum (`#150C33`) covers, dark headers, and footers. |
| Horizontal Logo (Dark, PNG Export) | Derived from `public/brand/skillup-logo-horizontal-dark.svg` | `02-Alternative-Logos\skillup-logo-horizontal-dark.png` | PNG | Alternative Logo (Converted) | **Format Conversion of Official Asset** | 1120×256px transparent PNG rendered from official dark SVG. |
| Stacked Logo Lockup | `public/brand/skillup-logo-stacked.svg` | `02-Alternative-Logos\skillup-logo-stacked.svg` | SVG | Alternative Logo | **Existing Official Asset** | Vertical lockup for auth cards, certificates, and centred document title blocks. |
| Stacked Logo Lockup (PNG Export) | Derived from `public/brand/skillup-logo-stacked.svg` | `02-Alternative-Logos\skillup-logo-stacked.png` | PNG | Alternative Logo (Converted) | **Format Conversion of Official Asset** | 800×528px transparent PNG rendered from official stacked SVG. |

### 03-Brand-Icons/
| Asset Name | Original Source Path | Destination Path (`...\SkillUp-Digitech-Brand-Identity\...`) | Format | Asset Category | Official vs. Proposed Status | Licensing / Usage Notes |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| SkillUp Growth Mark | `public/brand/skillup-mark.svg` | `03-Brand-Icons\skillup-growth-mark.svg` | SVG | Brand Icon / Symbol | **Existing Official Asset** | Standalone 64×64 symbol; minimum UI size 24px. |
| SkillUp Growth Mark (PNG Export) | Derived from `public/brand/skillup-mark.svg` | `03-Brand-Icons\skillup-growth-mark-512.png` | PNG | Brand Icon (Converted) | **Format Conversion of Official Asset** | 512×512px transparent PNG rendered from official mark SVG. |
| SkillUp Growth Mark (Monochrome) | `public/brand/skillup-mark-mono.svg` | `03-Brand-Icons\skillup-growth-mark-monochrome.svg` | SVG | Brand Icon / Stamp | **Existing Official Asset** | Uses `currentColor` for single-ink print stamps and watermarks. |
| Social Avatar (512px) | `public/brand/skillup-social-avatar.svg` | `03-Brand-Icons\skillup-social-avatar-512.svg` | SVG | Brand Icon / Avatar | **Existing Official Asset** | Square social profile & Apple touch icon mark. |
| Social Avatar (PNG Export) | Derived from `public/brand/skillup-social-avatar.svg` | `03-Brand-Icons\skillup-social-avatar-512.png` | PNG | Brand Icon (Converted) | **Format Conversion of Official Asset** | 512×512px PNG rendered from official social avatar SVG for LinkedIn/Instagram/X/WhatsApp profiles. |

### 04-Favicons/
| Asset Name | Original Source Path | Destination Path (`...\SkillUp-Digitech-Brand-Identity\...`) | Format | Asset Category | Official vs. Proposed Status | Licensing / Usage Notes |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| SkillUp Optical Favicon | `public/brand/skillup-favicon.svg` | `04-Favicons\skillup-favicon.svg` | SVG | Favicon | **Existing Official Asset** | Optically simplified 32×32 mark (`app/icon.svg` and `public/tech-academy-icon.svg` are identical SHA-256 copies). |
| SkillUp Favicon (64px PNG) | Derived from `public/brand/skillup-favicon.svg` | `04-Favicons\skillup-favicon-64.png` | PNG | Favicon (Converted) | **Format Conversion of Official Asset** | 64×64px transparent PNG rendered from official favicon SVG. |

### 05-Brand-Graphics/
| Asset Name | Original Source Path | Destination Path (`...\SkillUp-Digitech-Brand-Identity\...`) | Format | Asset Category | Official vs. Proposed Status | Licensing / Usage Notes |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| Academy Signature Graphic | `public/brand/motifs/academy-signature.svg` | `05-Brand-Graphics\skillup-academy-signature-graphic.svg` | SVG | Brand Graphic | **Existing Official Asset** | 640×820 architectural hero background graphic. |
| Course Cover — Basic AI 101 | `public/images/courses/ai-101.png` | `05-Brand-Graphics\course-cover-basic-ai-101.png` | PNG | Course Graphic | **Existing Official Asset (Illustrative)** | Local repository asset (`SKILLUP_V2_VISUAL_ASSET_LIBRARY.md`). |
| Course Cover — AI Automation | `public/images/courses/ai-automation.png` | `05-Brand-Graphics\course-cover-ai-automation.png` | PNG | Course Graphic | **Existing Official Asset (Unsplash)** | Unsplash License — NESA by Makers (`photo-1531482615713-2afd69097998`). |
| Course Cover — AI Engineering | `public/images/courses/ai-engineering.png` | `05-Brand-Graphics\course-cover-ai-engineering.png` | PNG | Course Graphic | **Existing Official Asset (Unsplash)** | Unsplash License — Christina @ wocintechchat.com (`photo-1573496773905-f5b17e717f05`). |
| Course Cover — Backend Dev | `public/images/courses/backend-dev.png` | `05-Brand-Graphics\course-cover-backend-development.png` | PNG | Course Graphic | **Existing Official Asset (Unsplash)** | Unsplash License — NESA by Makers (`photo-1528901166007-3784c7dd3653`). |
| Course Cover — Basic Digital Literacy | `public/images/courses/digital-literacy.png` | `05-Brand-Graphics\course-cover-basic-digital-literacy.png` | PNG | Course Graphic | **Existing Official Asset (Illustrative)** | Bespoke AI editorial course cover. |
| Course Cover — Digital Marketing | `public/images/courses/digital-marketing.png` | `05-Brand-Graphics\course-cover-digital-marketing.png` | PNG | Course Graphic | **Existing Official Asset (Unsplash)** | Unsplash License — Christina @ wocintechchat.com (`photo-1573495612890-430e48b164df`). |
| Course Cover — Frontend Dev | `public/images/courses/frontend-dev.png` | `05-Brand-Graphics\course-cover-frontend-development.png` | PNG | Course Graphic | **Existing Official Asset (Illustrative)** | Bespoke AI editorial course cover. |
| Course Cover — Graphic Design | `public/images/courses/graphic-design.png` | `05-Brand-Graphics\course-cover-graphic-design.png` | PNG | Course Graphic | **Existing Official Asset (Illustrative)** | Bespoke AI editorial course cover. |
| Course Cover — Social Media Mgmt | `public/images/courses/social-media.png` | `05-Brand-Graphics\course-cover-social-media-management.png` | PNG | Course Graphic | **Existing Official Asset (Unsplash)** | Unsplash License — Benjamin Dada (`photo-1532653495815-10005f43eee9`). |
| Course Cover — Video Editing | `public/images/courses/video-editing.png` | `05-Brand-Graphics\course-cover-video-editing.png` | PNG | Course Graphic | **Existing Official Asset (Unsplash)** | Unsplash License — Desola Lanre-Ologun (`photo-1529539795054-3c162aab037a`). |

### 06-Marketing-Images/
> *Important Note:* None of the images below are photographs of SkillUp's actual students, instructors, or physical campus rooms. Per `SKILLUP_V2_VISUAL_ASSET_LIBRARY.md`, they are curated editorial placeholders (Bespoke AI Editorial or Unsplash License) approved for marketing/UI use until real Enugu cohort photography is captured.

| Asset Name | Original Source Path | Destination Path (`...\SkillUp-Digitech-Brand-Identity\...`) | Format | Asset Category | Official vs. Proposed Status | Licensing / Usage Notes |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| Hero African Tech Learners | `public/images/hero/hero-african-tech-learners.jpg` | `06-Marketing-Images\hero-african-tech-learners.jpg` | JPG | Marketing Image | **Existing Official Asset (Illustrative)** | Bespoke AI editorial hero; replaceable with real cohort photography. |
| Enugu Coding Lab (Illustrative) | `public/images/campus/enugu-coding-lab.jpg` | `06-Marketing-Images\campus-enugu-coding-lab-illustrative.jpg` | JPG | Marketing Image | **Existing Official Asset (Illustrative)** | Illustrative concept image; do not caption as an actual photo of 14 Garden Ave. |
| Virtual / Hybrid Learning | `public/images/campus/virtual-hybrid-learning.jpg` | `06-Marketing-Images\campus-virtual-hybrid-learning-illustrative.jpg` | JPG | Marketing Image | **Existing Official Asset (Illustrative)** | Bespoke AI editorial image. |
| Coding Lab Laptop Workstation | `public/images/campus/yaba-coding-lab-laptop.jpg` | `06-Marketing-Images\campus-coding-lab-laptop-unsplash.jpg` | JPG | Marketing Image | **Existing Official Asset (Unsplash)** | Verified Unsplash photography — NESA by Makers (`photo-1547860664-b8537ca5f833`). |
| Female Instructor Mentoring | `public/images/instructors/female-instructor-mentoring.jpg` | `06-Marketing-Images\instructor-female-mentoring-illustrative.jpg` | JPG | Marketing Image | **Existing Official Asset (Illustrative)** | Bespoke AI editorial image; not an actual SkillUp instructor. |
| Male Instructor Classroom | `public/images/instructors/male-instructor-classroom.jpg` | `06-Marketing-Images\instructor-male-classroom-illustrative.jpg` | JPG | Marketing Image | **Existing Official Asset (Illustrative)** | Bespoke AI editorial image; not an actual SkillUp instructor. |
| Student Capstone Demo | `public/images/projects/student-capstone-demo.jpg` | `06-Marketing-Images\project-capstone-demo-illustrative.jpg` | JPG | Marketing Image | **Existing Official Asset (Illustrative)** | Bespoke AI editorial image. |
| Coding Session (Lagos) | `public/images/projects/nesa-coding-session-lagos.jpg` | `06-Marketing-Images\project-coding-session-unsplash.jpg` | JPG | Marketing Image | **Existing Official Asset (Unsplash)** | Verified Unsplash photography — NESA by Makers (`photo-1529429612779-c8e40ef2f36d`). |
| Creative Production Workstation | `public/images/projects/yaba-tech-workstation.jpg` | `06-Marketing-Images\project-creative-workstation-unsplash.jpg` | JPG | Marketing Image | **Existing Official Asset (Unsplash)** | Verified Unsplash photography — Desola Lanre-Ologun (`photo-1529539795054-3c162aab037a`). |
| Adult Learners Software Collab | `public/images/students/adults-software-collab.jpg` | `06-Marketing-Images\students-adults-software-collab-illustrative.jpg` | JPG | Marketing Image | **Existing Official Asset (Illustrative)** | Bespoke AI editorial image. |
| Code Review Session (Lagos) | `public/images/students/nesa-code-review-lagos.jpg` | `06-Marketing-Images\students-code-review-unsplash.jpg` | JPG | Marketing Image | **Existing Official Asset (Unsplash)** | Verified Unsplash photography — NESA by Makers (`photo-1531482615713-2afd69097998`). |
| Product Design Workshop | `public/images/students/product-design-workshop.jpg` | `06-Marketing-Images\students-product-design-workshop-illustrative.jpg` | JPG | Marketing Image | **Existing Official Asset (Illustrative)** | Bespoke AI editorial image. |
| Teens Coding Lab | `public/images/students/teens-coding-lab.jpg` | `06-Marketing-Images\students-teens-coding-lab-illustrative.jpg` | JPG | Marketing Image | **Existing Official Asset (Illustrative)** | Bespoke AI editorial image. |
| Teens Robotics STEM | `public/images/students/teens-robotics-stem.jpg` | `06-Marketing-Images\students-teens-robotics-stem-illustrative.jpg` | JPG | Marketing Image | **Existing Official Asset (Illustrative)** | Bespoke AI editorial image. |

### 07-Illustrations/
| Asset Name | Original Source Path | Destination Path (`...\SkillUp-Digitech-Brand-Identity\...`) | Format | Asset Category | Official vs. Proposed Status | Licensing / Usage Notes |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| Empty Certificates Illustration | `public/images/illustrations/empty-certificates.svg` | `07-Illustrations\illustration-empty-certificates.svg` | SVG | Illustration | **Existing Official Asset** | Brand-matched SVG empty/pending state graphic. |
| Empty Courses Illustration | `public/images/illustrations/empty-courses.svg` | `07-Illustrations\illustration-empty-courses.svg` | SVG | Illustration | **Existing Official Asset** | Brand-matched SVG empty state graphic. |
| Empty Schedule Illustration | `public/images/illustrations/empty-schedule.svg` | `07-Illustrations\illustration-empty-schedule.svg` | SVG | Illustration | **Existing Official Asset** | Brand-matched SVG empty state graphic. |
| Empty Submissions Illustration | `public/images/illustrations/empty-submissions.svg` | `07-Illustrations\illustration-empty-submissions.svg` | SVG | Illustration | **Existing Official Asset** | Brand-matched SVG empty state graphic. |

### 08-Brand-Patterns/
| Asset Name | Original Source Path | Destination Path (`...\SkillUp-Digitech-Brand-Identity\...`) | Format | Asset Category | Official vs. Proposed Status | Licensing / Usage Notes |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| Motif 1 — Growth Path | `public/brand/motifs/growth-path.svg` | `08-Brand-Patterns\motif-growth-path.svg` | SVG | Brand Pattern | **Existing Official Asset** | Architectural progression rail & Mint apex node motif. |
| Motif 2 — Connected Thinking | `public/brand/motifs/connected-thinking.svg` | `08-Brand-Patterns\motif-connected-thinking.svg` | SVG | Brand Pattern | **Existing Official Asset** | Concentric orbital ellipses & constellation nodes motif. |
| Motif 3 — Digital Grid | `public/brand/motifs/digital-grid.svg` | `08-Brand-Patterns\motif-digital-grid.svg` | SVG | Brand Pattern | **Existing Official Asset** | Light-canvas blueprint grid with Violet & Mint cells. |
| Motif 4 — Maker Language | `public/brand/motifs/maker-language.svg` | `08-Brand-Patterns\motif-maker-language.svg` | SVG | Brand Pattern | **Existing Official Asset** | Studio framing brackets, code chevrons, and syntax pills. |

### 09-Colour-And-Typography/
| Asset Name | Original Source Path | Destination Path (`...\SkillUp-Digitech-Brand-Identity\...`) | Format | Asset Category | Official vs. Proposed Status | Licensing / Usage Notes |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| Design System Spec | `docs/design/SKILLUP_V2_DESIGN_SYSTEM.md` | `09-Colour-And-Typography\SKILLUP_V2_DESIGN_SYSTEM.md` | MD | Colour & Typography | **Existing Official Documentation** | Authoritative CSS tokens & font contracts. |
| Iconography Standard | `docs/design/SKILLUP_V2_ICONOGRAPHY.md` | `09-Colour-And-Typography\SKILLUP_V2_ICONOGRAPHY.md` | MD | Colour & Typography | **Existing Official Documentation** | Lucide icon stroke & colour pairing standard. |
| Colour & Typography Reference Card | Compiled from official design tokens | `09-Colour-And-Typography\skillup-colour-and-typography-reference.svg` & `.png` | SVG / PNG | Colour & Typography | **Newly Compiled Reference Asset** | Visual swatch sheet compiled directly from official hex codes and typography specifications. |

### 10-Brand-Guidelines/
| Asset Name | Original Source Path | Destination Path (`...\SkillUp-Digitech-Brand-Identity\...`) | Format | Asset Category | Official vs. Proposed Status | Licensing / Usage Notes |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| Brand Guidelines V2 | `docs/design/SKILLUP_V2_BRAND_GUIDELINES.md` | `10-Brand-Guidelines\SKILLUP_V2_BRAND_GUIDELINES.md` | MD | Brand Guidelines | **Existing Official Documentation** | Official SkillUp Rebrand V2 brand guide. |
| Visual Asset Library | `docs/design/SKILLUP_V2_VISUAL_ASSET_LIBRARY.md` | `10-Brand-Guidelines\SKILLUP_V2_VISUAL_ASSET_LIBRARY.md` | MD | Brand Guidelines | **Existing Official Documentation** | Official provenance log for all 21 photos + 4 illustrations. |

---

## 3. Missing Assets & Recommended Additions

The following items were **not** present in the repository and are recommended for future brand completion (none were fabricated):

1. **Verified Real Campus, Cohort & Leadership Photography:** Actual photographs of SkillUp's physical learning rooms, instructors, graduating cohorts, and leadership portraits (Gideon Okeke and Nelson Nwatu).
2. **Official Print / Vector Master Exports (`.eps`, `.pdf` logo pack, CMYK variants):** Currently all logos exist in web RGB `.svg` format; print-ready CMYK vector exports and pre-sized `.ico` favicon bundles are recommended for signage and merchandise.
3. **Penthauze Media & Marketing (PMM) Official Co-Brand Lockup:** No official PMM logo file exists in the repository; a co-branded footer/endorsement lockup (`SkillUp Digitech Academy | A PMM Initiative`) is recommended if PMM has an external logo file.
4. **Partner Marketing Kit Templates:** Ready-to-share flyers, social posters, and WhatsApp promotional banners referenced in the Partnership Proposal should be produced using the Rebrand V2 templates once pricing/catalogue reconciliation is finalised.
