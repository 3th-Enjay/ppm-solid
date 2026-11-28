import { NextResponse } from "next/server"
import { z } from "zod"
import { authService, generateGuardianConsentToken } from "@/lib/auth"
import { getDB } from "@/lib/db"
import { sendGuardianConsentEmail } from "@/lib/email"
import { getTokenFromRequest } from "@/lib/jwt"
import { getTrainingLocationStartDate, ONLINE_TRAINING } from "@/lib/student-registration"
import { syncStudentMilestones } from "@/lib/student-milestones"
import type { StudentRegistrationProfile } from "@/lib/types"

const onboardingProfileSetupSchema = z
  .object({
    // Contact & Profile (flexible for both 3-step Onboarding V2 & direct updates)
    phoneNumber: z.string().min(7, "Please enter a valid phone or WhatsApp number").optional().or(z.literal("")),
    whatsappNumber: z.string().optional().or(z.literal("")),
    gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).optional().default("prefer_not_to_say"),
    dateOfBirth: z.string().optional().default(""),
    currentAddress: z.string().optional().default(""),
    currentRoleOrField: z.string().optional().default(""),
    preferredLocation: z.enum(["enugu", "abuja"]).optional().default("enugu"),
    trainingInterest: z.string().optional().default(""),
    bio: z.string().optional(),

    // Rebrand V2 Progressive Onboarding fields
    programmeCode: z.enum(["CAREER_READINESS", "SKILL_ACQUISITION"]).optional(),
    pathwayCode: z.string().optional(),
    courseSlug: z.string().optional(),
    cohortId: z.string().optional(),
    deliveryArrangement: z.enum(["online", "hybrid"]).optional().default("online"),
    byolAcknowledged: z.boolean().optional().default(false),
    studentCategory: z.enum(["adult", "minor"]).optional().default("adult"),
    schoolName: z.string().optional(),
    gradeLevel: z.string().optional(),
    guardianName: z.string().optional(),
    guardianEmail: z.string().email("Please enter a valid parent/guardian email").optional().or(z.literal("")),
    guardianPhone: z.string().optional().or(z.literal("")),
    isHealthcareProfessional: z.enum(["yes", "no"]).optional().default("no"),
  })
  .refine(
    (data) => {
      if (data.deliveryArrangement === "hybrid" && !data.byolAcknowledged) {
        return false
      }
      return true
    },
    {
      message: "You must acknowledge the Bring Your Own Laptop (BYOL) requirement for hybrid learning.",
      path: ["byolAcknowledged"],
    },
  )
  .refine(
    (data) => {
      if (data.studentCategory === "minor") {
        return Boolean(data.guardianName?.trim() && data.guardianEmail?.trim())
      }
      return true
    },
    {
      message: "Parent or guardian name and email are required for students aged 13–18.",
      path: ["guardianName"],
    },
  )

export async function PATCH(request: Request) {
  try {
    const token = getTokenFromRequest(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const user = await authService.getCurrentUser(token)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (user.role !== "student") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const validated = onboardingProfileSetupSchema.parse(body)

    const existingStudentProfile = user.studentProfile as StudentRegistrationProfile | undefined
    const resolvedPhone = validated.phoneNumber?.trim() || existingStudentProfile?.phoneNumber || ""
    const resolvedWhatsapp = validated.whatsappNumber?.trim() || resolvedPhone
    const isHybrid = validated.deliveryArrangement === "hybrid"

    const updatedProfile: StudentRegistrationProfile = {
      trainingMode: isHybrid ? "onsite" : "online",
      formTitle:
        validated.programmeCode === "CAREER_READINESS"
          ? "Career Readiness Programme"
          : ONLINE_TRAINING.formTitle,
      phoneNumber: resolvedPhone,
      whatsappNumber: resolvedWhatsapp,
      gender: validated.gender || existingStudentProfile?.gender || "prefer_not_to_say",
      dateOfBirth: validated.dateOfBirth || existingStudentProfile?.dateOfBirth || "",
      currentAddress: validated.currentAddress || existingStudentProfile?.currentAddress || "Enugu, Nigeria",
      isHealthcareProfessional: false,
      currentRoleOrField:
        validated.currentRoleOrField ||
        (validated.studentCategory === "minor" ? "Secondary School Student" : existingStudentProfile?.currentRoleOrField || "Technology Learner"),
      preferredLocation: "enugu",
      preferredLocationStartDate: getTrainingLocationStartDate("enugu"),
      trainingInterest:
        validated.trainingInterest ||
        validated.pathwayCode ||
        validated.courseSlug ||
        existingStudentProfile?.trainingInterest ||
        "Digital Technology Skills",
      registrationFeeNgn: existingStudentProfile?.registrationFeeNgn ?? 0,
      paymentStatus: existingStudentProfile?.paymentStatus ?? "no",
      paymentLink: existingStudentProfile?.paymentLink ?? "",
      agreedSlotSecured: existingStudentProfile?.agreedSlotSecured ?? false,
      agreedDetailsCorrect: true,
      submittedAt: existingStudentProfile?.submittedAt || new Date(),
    }

    const now = new Date()
    const db = getDB()
    const updatedUser = await db.updateUser(user.id, {
      bio: validated.bio?.trim() || user.bio,
      studentCategory: validated.studentCategory,
      schoolName: validated.schoolName?.trim() || (user as { schoolName?: string }).schoolName,
      guardianName: validated.guardianName?.trim() || (user as { guardianName?: string }).guardianName,
      guardianEmail: validated.guardianEmail?.trim() || (user as { guardianEmail?: string }).guardianEmail,
      guardianPhone: validated.guardianPhone?.trim() || (user as { guardianPhone?: string }).guardianPhone,
      byolAcknowledged: validated.byolAcknowledged,
      studentProfile: updatedProfile,
      onboardingState: {
        ...(user.onboardingState || {}),
        welcomeSeenAt: user.onboardingState?.welcomeSeenAt || now,
        profileSetupStartedAt: user.onboardingState?.profileSetupStartedAt || now,
        updatedAt: now,
      },
    } as Record<string, unknown>)

    if (!updatedUser) {
      return NextResponse.json({ error: "Unable to save onboarding details" }, { status: 500 })
    }

    // Dispatch Brevo Parent/Guardian Safeguarding Consent Email when teen submits guardian details
    let guardianConsentDispatched = false
    if (validated.studentCategory === "minor" && validated.guardianEmail) {
      const consentToken = generateGuardianConsentToken(user.email, validated.guardianEmail)
      sendGuardianConsentEmail({
        guardianEmail: validated.guardianEmail,
        guardianName: validated.guardianName || "Parent / Guardian",
        studentName: user.name,
        schoolName: validated.schoolName,
        programmeName:
          validated.programmeCode === "CAREER_READINESS"
            ? "Career Readiness Programme"
            : "Skill Acquisition Programme",
        pathwayOrCourseName: validated.pathwayCode || validated.courseSlug || "Digital Technology Track",
        deliveryArrangement: validated.deliveryArrangement,
        byolAcknowledged: validated.byolAcknowledged,
        consentToken,
      }).catch((err) => {
        console.error("Non-blocking guardian consent email dispatch failure:", err)
      })
      guardianConsentDispatched = true
    }

    const syncedUser = await syncStudentMilestones(db, updatedUser)
    const { password: _, ...safeUser } = syncedUser
    return NextResponse.json({
      success: true,
      user: safeUser,
      guardianConsentDispatched,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstMsg = error.issues[0]?.message || error.message
      return NextResponse.json({ error: firstMsg }, { status: 400 })
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json({ error: "Unable to save onboarding details" }, { status: 500 })
  }
}
