/**
 * Server-Signed HttpOnly Referral Attribution Cookie (skillup_ref)
 * Enforces 60-day click-to-signup TTL and HMAC-SHA256 integrity (D7).
 */

import crypto from "node:crypto"
import { getJwtSecret } from "@/lib/session-token"
import { PARTNER_COMMERCIAL_CONSTANTS } from "./constants"

export interface ReferralCookiePayload {
  partnerId: string
  referralLinkId: string
  referralCode: string
  clickId: string | null
  capturedAt: number
  expiresAt: number
}

function getSigningSecret(): string {
  return process.env.REFERRAL_COOKIE_SECRET?.trim() || getJwtSecret()
}

function signData(encodedPayload: string): string {
  return crypto.createHmac("sha256", getSigningSecret()).update(encodedPayload).digest("base64url")
}

export function createReferralCookiePayload(params: {
  partnerId: string
  referralLinkId: string
  referralCode: string
  clickId?: string | null
  ttlDays?: number
  nowMs?: number
}): ReferralCookiePayload {
  const nowMs = params.nowMs ?? Date.now()
  const ttlDays = params.ttlDays ?? PARTNER_COMMERCIAL_CONSTANTS.ATTRIBUTION_COOKIE_TTL_DAYS
  return {
    partnerId: params.partnerId,
    referralLinkId: params.referralLinkId,
    referralCode: params.referralCode,
    clickId: params.clickId ?? null,
    capturedAt: nowMs,
    expiresAt: nowMs + ttlDays * 24 * 60 * 60 * 1000,
  }
}

export function signReferralCookieValue(payload: ReferralCookiePayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
  const signature = signData(encoded)
  return `${encoded}.${signature}`
}

export function verifyReferralCookieValue(
  rawCookie: string | null | undefined,
  nowMs: number = Date.now(),
): ReferralCookiePayload | null {
  if (!rawCookie || typeof rawCookie !== "string") return null

  const parts = rawCookie.trim().split(".")
  if (parts.length !== 2) return null
  const [encoded, providedSig] = parts
  if (!encoded || !providedSig) return null

  const expectedSig = signData(encoded)
  const providedBuf = Buffer.from(providedSig, "utf8")
  const expectedBuf = Buffer.from(expectedSig, "utf8")
  if (providedBuf.length !== expectedBuf.length) return null
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<ReferralCookiePayload>
    if (
      typeof parsed.partnerId !== "string" ||
      !parsed.partnerId ||
      typeof parsed.referralLinkId !== "string" ||
      !parsed.referralLinkId ||
      typeof parsed.referralCode !== "string" ||
      !parsed.referralCode ||
      typeof parsed.capturedAt !== "number" ||
      typeof parsed.expiresAt !== "number"
    ) {
      return null
    }
    if (parsed.expiresAt <= nowMs) {
      return null
    }
    return {
      partnerId: parsed.partnerId,
      referralLinkId: parsed.referralLinkId,
      referralCode: parsed.referralCode,
      clickId: typeof parsed.clickId === "string" ? parsed.clickId : null,
      capturedAt: parsed.capturedAt,
      expiresAt: parsed.expiresAt,
    }
  } catch {
    return null
  }
}

export function extractCookieValue(cookieHeader: string | null, cookieName: string): string | null {
  if (!cookieHeader) return null
  const parts = cookieHeader.split(";")
  for (const part of parts) {
    const idx = part.indexOf("=")
    if (idx <= 0) continue
    const key = part.slice(0, idx).trim()
    if (key === cookieName) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim())
      } catch {
        return part.slice(idx + 1).trim()
      }
    }
  }
  return null
}

export function readReferralCookieFromRequest(
  request: Request,
  nowMs: number = Date.now(),
): ReferralCookiePayload | null {
  const cookieHeader = request.headers.get("cookie")
  const raw = extractCookieValue(cookieHeader, PARTNER_COMMERCIAL_CONSTANTS.ATTRIBUTION_COOKIE_NAME)
  return verifyReferralCookieValue(raw, nowMs)
}

export function buildReferralCookieAttributes(ttlDays: number = PARTNER_COMMERCIAL_CONSTANTS.ATTRIBUTION_COOKIE_TTL_DAYS) {
  return {
    name: PARTNER_COMMERCIAL_CONSTANTS.ATTRIBUTION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ttlDays * 24 * 60 * 60,
  }
}
