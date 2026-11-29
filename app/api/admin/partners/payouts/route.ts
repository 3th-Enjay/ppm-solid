import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import { assertPartnerAdminMutationAccess } from "@/lib/partner/admin"
import {
  getAdminPayoutsWorkspaceData,
  prepareMonthlyPayoutBatch,
  verifyPartnerPayoutAccount,
} from "@/lib/partner/payouts"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const adminPayoutActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("prepare_batch"),
    batchLabel: z.string().trim().max(80).optional(),
  }),
  z.object({
    action: z.literal("verify_account"),
    accountId: z.string().min(1),
    decision: z.enum(["verified", "rejected"]),
  }),
])

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)
    const data = await getAdminPayoutsWorkspaceData()
    return NextResponse.json({ success: true, ...data })
  } catch (error) {
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Admin payouts GET error:", error)
    return NextResponse.json({ error: "Failed to load admin payouts workspace" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)

    const body = await request.json()
    const parsed = adminPayoutActionSchema.parse(body)

    if (parsed.action === "prepare_batch") {
      const result = await prepareMonthlyPayoutBatch({
        batchLabel: parsed.batchLabel,
        actorId: user!.id,
      })
      return NextResponse.json({ success: true, ...result })
    }

    const account = await verifyPartnerPayoutAccount({
      accountId: parsed.accountId,
      decision: parsed.decision,
      actorId: user!.id,
    })
    return NextResponse.json({ success: true, account })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid payout admin action" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Admin payouts POST error:", error)
    return NextResponse.json({ error: "Failed to execute payout admin action" }, { status: 500 })
  }
}
