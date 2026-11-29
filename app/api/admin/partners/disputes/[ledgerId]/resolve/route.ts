import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import { assertPartnerAdminMutationAccess, resolvePartnerLedgerDispute } from "@/lib/partner/admin"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const resolveDisputeSchema = z.object({
  resolutionNote: z.string().trim().min(5, "Resolution note must be at least 5 characters").max(1000),
  adjustmentAmountNgn: z.number().finite().optional(),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ ledgerId: string }> },
) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)

    const { ledgerId } = await params
    const body = await request.json()
    const parsed = resolveDisputeSchema.parse(body)

    const result = await resolvePartnerLedgerDispute({
      ledgerId,
      resolutionNote: parsed.resolutionNote,
      adjustmentAmountNgn: parsed.adjustmentAmountNgn,
      actorId: user!.id,
    })

    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid resolution payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Resolve ledger dispute error:", error)
    return NextResponse.json({ error: "Failed to resolve commission dispute" }, { status: 500 })
  }
}
