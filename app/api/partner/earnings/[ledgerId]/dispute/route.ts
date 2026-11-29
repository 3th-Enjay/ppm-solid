import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { submitPartnerLedgerDispute } from "@/lib/partner/dashboard"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const disputeSchema = z.object({
  disputeNote: z.string().trim().min(10, "Please describe the discrepancy (at least 10 characters)").max(1000),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ ledgerId: string }> },
) {
  try {
    const user = await getCurrentUserFromRequest(request)
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    try {
      requireRole(user, "partner")
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { ledgerId } = await params
    const body = await request.json()
    const validated = disputeSchema.parse(body)

    const updated = await submitPartnerLedgerDispute({
      userId: user.id,
      ledgerId,
      disputeNote: validated.disputeNote,
    })

    return NextResponse.json({ success: true, entry: updated })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid dispute payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner ledger dispute error:", error)
    return NextResponse.json({ error: "Failed to submit commission dispute" }, { status: 500 })
  }
}
