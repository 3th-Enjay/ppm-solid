/**
 * Fixed-Point Monetary Arithmetic Helpers (Kobo / Minor Units)
 * Eliminates IEEE-754 floating-point drift in commission, discount, and payout math.
 */

export function ngnToKobo(amountNgn: number | string): number {
  const numeric = typeof amountNgn === "string" ? Number(amountNgn.trim()) : amountNgn
  if (!Number.isFinite(numeric)) {
    throw new Error(`Invalid NGN monetary value: ${String(amountNgn)}`)
  }
  return Math.round(numeric * 100)
}

export function koboToNgnNumber(kobo: number): number {
  if (!Number.isSafeInteger(kobo)) {
    throw new Error(`Invalid integer kobo value: ${String(kobo)}`)
  }
  return kobo / 100
}

export function koboToNgnString(kobo: number): string {
  if (!Number.isSafeInteger(kobo)) {
    throw new Error(`Invalid integer kobo value: ${String(kobo)}`)
  }
  const negative = kobo < 0
  const abs = Math.abs(kobo)
  const naira = Math.floor(abs / 100)
  const remainder = String(abs % 100).padStart(2, "0")
  return `${negative ? "-" : ""}${naira}.${remainder}`
}

export function ratePctToBps(ratePct: number | string): number {
  const numeric = typeof ratePct === "string" ? Number(ratePct.trim()) : ratePct
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100) {
    throw new Error(`Invalid commission rate percentage: ${String(ratePct)}`)
  }
  return Math.round(numeric * 100)
}

/**
 * Computes half-up rounded commission in integer kobo:
 * commissionKobo = floor((amountKobo * rateBps + 5000) / 10000)
 */
export function calculateCommissionKobo(eligibleAmountKobo: number, ratePct: number | string): number {
  if (!Number.isSafeInteger(eligibleAmountKobo) || eligibleAmountKobo < 0) {
    throw new Error(`Invalid eligible amount in kobo: ${String(eligibleAmountKobo)}`)
  }
  const rateBps = ratePctToBps(ratePct)
  return Math.floor((eligibleAmountKobo * rateBps + 5000) / 10000)
}
