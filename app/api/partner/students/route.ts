import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { getPartnerStudentsData } from "@/lib/partner/dashboard"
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

    const sp = request.nextUrl.searchParams
    const data = await getPartnerStudentsData(user.id, {
      status: sp.get("status") || "all",
      search: sp.get("search") || "",
    })
    return NextResponse.json({ success: true, ...data })
  } catch (error) {
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner students fetch error:", error)
    return NextResponse.json({ error: "Failed to load referred students" }, { status: 500 })
  }
}
