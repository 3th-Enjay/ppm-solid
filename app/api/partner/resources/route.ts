import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { listPublishedMarketingResources } from "@/lib/partner/dashboard"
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

    const data = await listPublishedMarketingResources(user.id)
    return NextResponse.json({ success: true, ...data })
  } catch (error) {
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner resources fetch error:", error)
    return NextResponse.json({ error: "Failed to load marketing resources" }, { status: 500 })
  }
}
