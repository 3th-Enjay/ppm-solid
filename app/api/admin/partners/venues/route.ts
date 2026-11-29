import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import { assertPartnerAdminMutationAccess, assignVenuePartnerToCampus } from "@/lib/partner/admin"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const venueSchema = z.object({
  campusId: z.string().min(1),
  venuePartnerId: z.string().min(1).nullable(),
})

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)

    const body = await request.json()
    const parsed = venueSchema.parse(body)
    const campus = await assignVenuePartnerToCampus({
      campusId: parsed.campusId,
      venuePartnerId: parsed.venuePartnerId,
      actorId: user!.id,
    })
    return NextResponse.json({ success: true, campus })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid venue link payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Assign venue partner error:", error)
    return NextResponse.json({ error: "Failed to assign venue partner to campus" }, { status: 500 })
  }
}
