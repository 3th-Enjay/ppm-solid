/**
 * AES-256-GCM Encryption Helper for Partner Bank Account Numbers
 * Keeps raw Nigerian NUBAN/bank account numbers encrypted at rest in PostgreSQL.
 */

import crypto from "node:crypto"
import { getJwtSecret } from "@/lib/session-token"

const ENCRYPTION_VERSION = "v1"

function getEncryptionKey(): Buffer {
  const rawSecret = process.env.PARTNER_ENCRYPTION_KEY?.trim() || getJwtSecret()
  return crypto.createHash("sha256").update(rawSecret).digest()
}

export function encryptBankAccountNumber(plainAccountNumber: string): string {
  const cleaned = plainAccountNumber.replace(/\s+/g, "")
  if (!cleaned || cleaned.length < 6) {
    throw new Error("Bank account number must be at least 6 characters")
  }

  const key = getEncryptionKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
  const encrypted = Buffer.concat([cipher.update(cleaned, "utf8"), cipher.final()])
  const authTag = cipher.getAuthTag()

  return `${ENCRYPTION_VERSION}:${iv.toString("base64url")}:${authTag.toString("base64url")}:${encrypted.toString("base64url")}`
}

export function decryptBankAccountNumber(payload: string): string {
  const parts = (payload || "").split(":")
  if (parts.length !== 4 || parts[0] !== ENCRYPTION_VERSION) {
    throw new Error("Unsupported or malformed encrypted bank account format")
  }

  const [, ivB64, tagB64, cipherB64] = parts
  const key = getEncryptionKey()
  const iv = Buffer.from(ivB64, "base64url")
  const authTag = Buffer.from(tagB64, "base64url")
  const encrypted = Buffer.from(cipherB64, "base64url")

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv)
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return decrypted.toString("utf8")
}

export function maskBankAccountNumber(plainAccountNumber: string): {
  last4: string
  masked: string
} {
  const cleaned = plainAccountNumber.replace(/\s+/g, "")
  const last4 = cleaned.slice(-4)
  return {
    last4,
    masked: `${"*".repeat(Math.max(4, cleaned.length - 4))}${last4}`,
  }
}
