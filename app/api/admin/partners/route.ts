import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import {
  assertPartnerAdminMutationAccess,
  getAdminPartnersWorkspaceData,
  updatePartnerStatusAndModels,
} from "@/lib/partner/admin"
import { PARTNER_PROFILE_STATUSES, PARTNERSHIP_MODELS } from "@/lib/partner/constants"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const updatePartnerSchema = z.object({
  partnerId: z.string().min(1),
  status: z.enum(PARTNER_PROFILE_STATUSES).optional(),
  approvedModels: z.array(z.enum(PARTNERSHIP_MODELS)).min(1).optional(),
  suspensionReason: z.string().max(500).nullable().optional(),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)
    const data = await getAdminPartnersWorkspaceData()
    return NextResponse.json({ success: true, ...data })
  } catch (error) {
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Admin partners workspace error:", error)
    return NextResponse.json({ error: "Failed to load partner management workspace" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)
    const body = await request.json()
    const parsed = updatePartnerSchema.parse(body)

    const updated = await updatePartnerStatusAndModels({
      ...parsed,
      actorId: user!.id,
    })
    return NextResponse.json({ success: true, partner: updated })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Update partner status error:", error)
    return NextResponse.json({ error: "Failed to update partner" }, { status: 500 })
  }
}
