import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import {
  assertPartnerFinanceReadAccess,
  getFinancePartnerLiabilityData,
} from "@/lib/partner/admin"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerFinanceReadAccess(user)

    const data = await getFinancePartnerLiabilityData()
    return NextResponse.json({ success: true, ...data })
  } catch (error) {
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Finance partner liability error:", error)
    return NextResponse.json({ error: "Failed to load partner liability summary" }, { status: 500 })
  }
}
