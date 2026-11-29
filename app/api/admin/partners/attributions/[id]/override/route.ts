import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { overrideStudentAttribution } from "@/lib/partner/attribution"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const overrideSchema = z.object({
  newPartnerId: z.string().trim().min(1).nullable(),
  reason: z.string().trim().min(10, "Override reason must be at least 10 characters").max(1000),
})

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
    const validated = overrideSchema.parse(body)

    const updated = await overrideStudentAttribution({
      attributionId: id,
      newPartnerId: validated.newPartnerId,
      reason: validated.reason,
      actor: { id: user.id, role: user.role },
    })

    return NextResponse.json({ success: true, attribution: updated })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid override payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Attribution override error:", error)
    return NextResponse.json({ error: "Failed to override student attribution" }, { status: 500 })
  }
}
