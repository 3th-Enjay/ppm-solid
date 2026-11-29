import { type NextRequest, NextResponse } from "next/server"
import { isPostgresBackend } from "@/lib/db"
import { buildReferralCookieAttributes } from "@/lib/partner/attribution-cookie"
import { trackReferralVisit } from "@/lib/partner/attribution"

export async function GET(request: NextRequest) {
  try {
    const code = request.nextUrl.searchParams.get("code")?.trim()
    const path = request.nextUrl.searchParams.get("path")?.trim() || "/register"

    if (!code) {
      return NextResponse.json({ valid: false }, { status: 200 })
    }

    if (!isPostgresBackend()) {
      return NextResponse.json({ valid: false }, { status: 200 })
    }

    const result = await trackReferralVisit({
      code,
      landingPath: path,
      request,
    })

    if (!result.valid) {
      return NextResponse.json({ valid: false }, { status: 200 })
    }

    const response = NextResponse.json({
      valid: true,
      partnerDisplayName: result.partnerDisplayName,
      lockedByExistingAttribution: result.preserveExistingCookie,
    })

    if (!result.preserveExistingCookie && result.cookieValue) {
      const attrs = buildReferralCookieAttributes(result.ttlDays)
      response.cookies.set(attrs.name, result.cookieValue, {
        httpOnly: attrs.httpOnly,
        sameSite: attrs.sameSite,
        secure: attrs.secure,
        path: attrs.path,
        maxAge: attrs.maxAge,
      })
    }

    return response
  } catch (error) {
    console.error("Referral resolve error:", error)
    return NextResponse.json({ valid: false }, { status: 200 })
  }
}
