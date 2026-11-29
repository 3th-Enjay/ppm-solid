import { type NextRequest, NextResponse } from "next/server"
import { ZodError } from "zod"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import { notifyPartnerApplicationSubmitted } from "@/lib/email/partner-notifications"
import { PartnerWorkflowError, submitPartnerApplication } from "@/lib/partner/provisioning"
import { partnerApplicationSchema } from "@/lib/partner/validation"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validated = partnerApplicationSchema.parse(body)
    const actingUser = await getCurrentUserFromRequest(request).catch(() => null)

    const application = await submitPartnerApplication(validated, actingUser?.id ?? null)

    notifyPartnerApplicationSubmitted({
      applicationId: application.id,
      applicantName: application.applicantName,
      applicantEmail: application.email,
      entityType: application.entityType,
      partnerCategory: application.partnerCategory,
      requestedModels: application.requestedModels,
      city: application.city,
      state: application.state,
    }).catch((err) => {
      console.error("Non-blocking partner application notification error:", err)
    })

    return NextResponse.json(
      {
        success: true,
        application: {
          id: application.id,
          status: application.status,
          email: application.email,
          requestedModels: application.requestedModels,
          createdAt: application.createdAt,
        },
        message:
          "Your partner application has been submitted for administrative review. We will contact you by email once reviewed.",
      },
      { status: 201 },
    )
  } catch (error) {
    if (error instanceof ZodError) {
      const firstIssue = error.issues[0]?.message || "Invalid partner application payload"
      return NextResponse.json({ error: firstIssue, issues: error.issues }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner apply error:", error)
    return NextResponse.json({ error: "Failed to submit partner application" }, { status: 500 })
  }
}
