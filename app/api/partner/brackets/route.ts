import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { getPartnerBracketReportingData } from "@/lib/partner/brackets"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    try {
      requireRole(user, "partner")
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const report = await getPartnerBracketReportingData(user.id)
    return NextResponse.json({ success: true, ...report })
  } catch (error) {
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner bracket reporting error:", error)
    return NextResponse.json({ error: "Failed to load monthly bracket report" }, { status: 500 })
  }
}
