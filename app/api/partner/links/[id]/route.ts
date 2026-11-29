import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { togglePartnerLinkStatus } from "@/lib/partner/attribution"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const toggleLinkSchema = z.object({
  isActive: z.boolean(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUserFromRequest(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    try {
      requireRole(user, "partner")
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()
    const validated = toggleLinkSchema.parse(body)

    const updated = await togglePartnerLinkStatus({
      userId: user.id,
      linkId: id,
      isActive: validated.isActive,
    })

    return NextResponse.json({ success: true, link: updated })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid link update payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Toggle partner link error:", error)
    return NextResponse.json({ error: "Failed to update referral link" }, { status: 500 })
  }
}
