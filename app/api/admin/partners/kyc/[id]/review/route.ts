import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import { assertPartnerAdminMutationAccess, reviewPartnerKycSubmission } from "@/lib/partner/admin"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const kycReviewSchema = z.object({
  decision: z.enum(["verified", "rejected"]),
  reviewNote: z.string().trim().max(1000).optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)

    const { id } = await params
    const body = await request.json()
    const parsed = kycReviewSchema.parse(body)
    if (parsed.decision === "rejected" && (!parsed.reviewNote || parsed.reviewNote.length < 5)) {
      return NextResponse.json({ error: "Rejection note (min 5 chars) is required" }, { status: 400 })
    }

    const updated = await reviewPartnerKycSubmission({
      kycId: id,
      decision: parsed.decision,
      reviewNote: parsed.reviewNote,
      actorId: user!.id,
    })
    return NextResponse.json({ success: true, submission: updated })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid KYC review payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("KYC review error:", error)
    return NextResponse.json({ error: "Failed to review KYC submission" }, { status: 500 })
  }
}
