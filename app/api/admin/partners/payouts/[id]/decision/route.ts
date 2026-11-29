import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import { assertPartnerAdminMutationAccess } from "@/lib/partner/admin"
import { processAdminPayoutDecision } from "@/lib/partner/payouts"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const decisionSchema = z.object({
  action: z.enum(["approve", "processing", "reject", "fail", "settle"]),
  settlementReference: z.string().trim().max(120).optional(),
  settlementChannel: z.enum(["bank_transfer", "manual_eft"]).optional(),
  rejectionReason: z.string().trim().max(500).optional(),
  adminNote: z.string().trim().max(500).optional(),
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
    const parsed = decisionSchema.parse(body)

    const result = await processAdminPayoutDecision({
      requestId: id,
      ...parsed,
      actorId: user!.id,
    })

    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid payout decision payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Admin payout decision error:", error)
    return NextResponse.json({ error: "Failed to process payout decision" }, { status: 500 })
  }
}
