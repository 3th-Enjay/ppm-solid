import { type NextRequest, NextResponse } from "next/server"
import { ZodError } from "zod"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import {
  notifyPartnerApplicationApproved,
  notifyPartnerApplicationStatusChange,
} from "@/lib/email/partner-notifications"
import { PartnerWorkflowError, reviewPartnerApplication } from "@/lib/partner/provisioning"
import { partnerApplicationReviewSchema } from "@/lib/partner/validation"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUserFromRequest(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    try {
      requireRole(user, "admin")
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()
    const validated = partnerApplicationReviewSchema.parse(body)

    const result = await reviewPartnerApplication({
      applicationId: id,
      input: validated,
      actor: { id: user.id, role: user.role },
    })

    if (validated.action === "approve" && result.profile && result.referralUrl) {
      notifyPartnerApplicationApproved({
        applicationId: result.application.id,
        partnerId: result.profile.id,
        applicantName: result.application.applicantName,
        applicantEmail: result.application.email,
        partnerCode: result.profile.partnerCode,
        referralLink: result.referralUrl,
        setupPasswordUrl: result.setupPasswordUrl,
      }).catch((err) => {
        console.error("Non-blocking partner approval email error:", err)
      })
    } else if (
      validated.action === "request_info" ||
      validated.action === "reject" ||
      validated.action === "suspend"
    ) {
      const status =
        validated.action === "request_info"
          ? "additional_info_required"
          : validated.action === "reject"
            ? "rejected"
            : "suspended"
      const message =
        validated.action === "request_info"
          ? validated.feedbackRequest || "Additional information required."
          : validated.rejectionReason || "Application status updated."

      notifyPartnerApplicationStatusChange({
        applicationId: result.application.id,
        applicantName: result.application.applicantName,
        applicantEmail: result.application.email,
        status,
        message,
        revision: result.application.updatedAt.toISOString(),
      }).catch((err) => {
        console.error("Non-blocking partner status email error:", err)
      })
    }

    return NextResponse.json({
      success: true,
      application: result.application,
      profile: result.profile,
      defaultLink: result.defaultLink,
    })
  } catch (error) {
    if (error instanceof ZodError) {
      const firstIssue = error.issues[0]?.message || "Invalid review payload"
      return NextResponse.json({ error: firstIssue, issues: error.issues }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Review partner application error:", error)
    return NextResponse.json({ error: "Failed to review partner application" }, { status: 500 })
  }
}
