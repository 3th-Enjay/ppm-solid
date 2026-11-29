/**
 * SkillUp Digitech Academy — Controlled Pre-Launch Test-Account Cleanup (D7)
 *
 * Strictly dry-run by default and NEVER executed automatically during startup or migrations.
 * Follows docs/partnership/PARTNER_BUSINESS_RULES.md §5:
 * 1. Dry-run reports candidate `student` accounts matching verified test patterns and zero live Paystack settlements.
 * 2. Destructive execution requires `--execute --confirm-cleanup=YES --backup-snapshot-confirmed=YES`.
 * 3. Non-student roles (`admin`, `finance`, `instructor`, `partner`) are never deleted.
 */

import { closePool, getPool } from "../db/client"
import { ensureEnvironmentLoaded } from "./seed-technology-catalog"

export interface CleanupCliOptions {
  execute: boolean
  confirmCleanup: boolean
  backupSnapshotConfirmed: boolean
  allowlistEmails: string[]
}

const TEST_EMAIL_PATTERNS = [
  /@example\.(com|org|net)$/i,
  /@test\.skillup/i,
  /@skillup\.test$/i,
  /^test[._+-]/i,
  /\+test/i,
  /^e2e[._+-]/i,
  /^qa-test/i,
]

export function parseCleanupCliArgs(argv: string[]): CleanupCliOptions {
  const execute = argv.includes("--execute")
  const confirmCleanup = argv.includes("--confirm-cleanup=YES")
  const backupSnapshotConfirmed = argv.includes("--backup-snapshot-confirmed=YES")
  const allowlistEmails = argv
    .filter((a) => a.startsWith("--allowlist-email="))
    .map((a) => a.slice("--allowlist-email=".length).trim().toLowerCase())
    .filter(Boolean)

  return {
    execute,
    confirmCleanup,
    backupSnapshotConfirmed,
    allowlistEmails,
  }
}

export function isCandidateTestStudent(params: {
  role: string
  email: string
  hasLiveNonTestPaystackPayment: boolean
  allowlistEmails?: string[]
}): boolean {
  if (params.role !== "student") return false
  const normalized = params.email.trim().toLowerCase()
  if (!normalized) return false

  const allowlisted = (params.allowlistEmails ?? []).includes(normalized)
  if (params.hasLiveNonTestPaystackPayment && !allowlisted) {
    return false
  }

  return allowlisted || TEST_EMAIL_PATTERNS.some((pattern) => pattern.test(normalized))
}

async function run() {
  ensureEnvironmentLoaded()
  const opts = parseCleanupCliArgs(process.argv.slice(2))

  if (opts.execute && (!opts.confirmCleanup || !opts.backupSnapshotConfirmed)) {
    console.error(
      "Refusing --execute without --confirm-cleanup=YES and --backup-snapshot-confirmed=YES (Neon branch snapshot required per D7).",
    )
    process.exit(1)
  }

  const pool = getPool()
  try {
    const usersRes = await pool.query<{ id: string; email: string; name: string; role: string; created_at: Date }>(
      `SELECT id, email, name, role, created_at FROM users WHERE role = 'student' ORDER BY created_at ASC`,
    )

    const paymentsRes = await pool.query<{
      user_id: string
      status: string
      reference: string | null
    }>(`SELECT user_id, status, reference FROM payments`)

    const livePaymentUsers = new Set<string>()
    for (const p of paymentsRes.rows) {
      const isCleared = p.status === "completed" || p.status === "success"
      const ref = (p.reference || "").toUpperCase()
      const isTestRef = ref.startsWith("TEST-") || ref.startsWith("E2E-") || ref.startsWith("MANUAL-TEST-")
      if (isCleared && !isTestRef) {
        livePaymentUsers.add(p.user_id)
      }
    }

    const candidates = usersRes.rows.filter((u) =>
      isCandidateTestStudent({
        role: u.role,
        email: u.email,
        hasLiveNonTestPaystackPayment: livePaymentUsers.has(u.id),
        allowlistEmails: opts.allowlistEmails,
      }),
    )

    const candidateIds = candidates.map((c) => c.id)
    let counts = {
      students: candidates.length,
      programmeEnrolments: 0,
      enrollments: 0,
      payments: 0,
      attributions: 0,
      ledgerEntries: 0,
    }

    if (candidateIds.length > 0) {
      const [pe, en, pay, attr, led] = await Promise.all([
        pool.query(`SELECT COUNT(*)::int AS cnt FROM programme_enrolments WHERE student_id = ANY($1::text[])`, [candidateIds]),
        pool.query(`SELECT COUNT(*)::int AS cnt FROM enrollments WHERE user_id = ANY($1::text[])`, [candidateIds]),
        pool.query(`SELECT COUNT(*)::int AS cnt FROM payments WHERE user_id = ANY($1::text[])`, [candidateIds]),
        pool.query(`SELECT COUNT(*)::int AS cnt FROM partner_attributions WHERE student_user_id = ANY($1::text[])`, [candidateIds]),
        pool.query(`SELECT COUNT(*)::int AS cnt FROM partner_commission_ledger WHERE student_user_id = ANY($1::text[])`, [candidateIds]),
      ])
      counts = {
        students: candidates.length,
        programmeEnrolments: pe.rows[0]?.cnt ?? 0,
        enrollments: en.rows[0]?.cnt ?? 0,
        payments: pay.rows[0]?.cnt ?? 0,
        attributions: attr.rows[0]?.cnt ?? 0,
        ledgerEntries: led.rows[0]?.cnt ?? 0,
      }
    }

    console.log(
      JSON.stringify(
        {
          mode: opts.execute ? "EXECUTE" : "DRY_RUN",
          totalStudentRowsInspected: usersRes.rows.length,
          protectedStudentsWithLiveSettlements: livePaymentUsers.size,
          candidateSummary: counts,
          candidateEmails: candidates.map((c) => c.email),
        },
        null,
        2,
      ),
    )

    if (!opts.execute) {
      console.log("Dry-run complete. Zero database records modified.")
      return
    }

    if (candidateIds.length === 0) {
      console.log("No confirmed test student candidates found. Nothing to delete.")
      return
    }

    const client = await pool.connect()
    try {
      await client.query("BEGIN")
      await client.query(`DELETE FROM partner_commission_ledger WHERE student_user_id = ANY($1::text[])`, [candidateIds])
      await client.query(`DELETE FROM partner_attribution_history WHERE student_user_id = ANY($1::text[])`, [candidateIds])
      await client.query(`DELETE FROM partner_attributions WHERE student_user_id = ANY($1::text[])`, [candidateIds])
      await client.query(`DELETE FROM payments WHERE user_id = ANY($1::text[])`, [candidateIds])
      await client.query(`DELETE FROM programme_enrolments WHERE student_id = ANY($1::text[])`, [candidateIds])
      await client.query(`DELETE FROM enrollments WHERE user_id = ANY($1::text[])`, [candidateIds])
      await client.query(`DELETE FROM users WHERE id = ANY($1::text[]) AND role = 'student'`, [candidateIds])
      await client.query("COMMIT")
      console.log(`Cleanup committed: removed ${candidateIds.length} confirmed test student account(s).`)
    } catch (err) {
      await client.query("ROLLBACK")
      throw err
    } finally {
      client.release()
    }
  } finally {
    await closePool()
  }
}

const isDirectEntry =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/cleanup-test-students.ts")

if (isDirectEntry) {
  run().catch((err) => {
    console.error("Test-account cleanup error:", err)
    process.exit(1)
  })
}
