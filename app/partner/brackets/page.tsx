"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, Building2, CalendarDays, CheckCircle2, Clock, Coins, Layers, TrendingUp } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { MotifLoadingState } from "@/components/brand/motifs"
import { MetricCard } from "@/components/skillup/metric-card"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "@/lib/store"
import type { MonthlyBracketReport } from "@/lib/partner/brackets"

function formatNgn(amount: number) {
  return `₦${Number(amount || 0).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatMonthLabel(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number)
  if (!y || !m) return monthKey
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-NG", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
}

export default function PartnerBracketsPage() {
  const { token } = useAuthStore()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [report, setReport] = useState<(MonthlyBracketReport & { success?: boolean }) | null>(null)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/partner/brackets", {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || "Failed to load monthly bracket report")
        setReport(json)
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" })
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [token, toast])

  if (loading && !report) {
    return <MotifLoadingState label="Loading monthly bracket performance..." />
  }

  if (!report) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">
          Unable to load monthly bracket breakdown right now.
        </CardContent>
      </Card>
    )
  }

  const currentMonthRow =
    report.monthlyHistory.find((m) => m.month === report.currentMonth) ?? report.monthlyHistory[0]
  const progress = report.progressToNextBracket

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-background to-accent/10">
        <CardContent className="flex flex-col gap-4 p-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default" className="text-xs">
                {formatMonthLabel(report.currentMonth)}
              </Badge>
              <Badge variant="outline" className="text-xs">
                Active Marginal Rate: {report.activeBracket.ratePct}%
              </Badge>
            </div>
            <h2 className="text-xl font-bold tracking-tight">
              Three Monthly Marginal Commission Brackets
            </h2>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Brackets reset on the 1st of each calendar month (Africa/Lagos). Upgrading to 12.5% or 15% applies
              marginally to qualifying 100%-paid students in that bracket — prior learners remain locked at their earned rate.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="self-start md:self-center">
            <Link href="/partner/students">
              Inspect Instalment Balances
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      {/* Primary KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Active Marginal Rate"
          value={`${report.activeBracket.ratePct}%`}
          icon={Layers}
          helperText={`Applies to qualifying student #${report.activeBracket.ordinalSlot} this month`}
        />
        <MetricCard
          title="Qualifying Fully-Paid"
          value={report.qualifyingStudentsThisMonth}
          icon={CheckCircle2}
          toneClass="text-emerald-600"
          helperText="100% cleared learners advancing this month's count"
        />
        <MetricCard
          title="Partially Paid (Pending 100%)"
          value={report.partiallyPaidAwaitingCompletionCount}
          icon={Clock}
          toneClass="text-amber-600"
          helperText="Proportional commission earned; count increments on final balance"
        />
        <MetricCard
          title="Month Net Commission"
          value={formatNgn(currentMonthRow?.totalNetCommissionNgn ?? 0)}
          icon={Coins}
          helperText="Referral + venue share after any reversals"
        />
      </div>

      {/* Progress Toward Next Marginal Bracket */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4 text-primary" />
                Progress Toward Next Marginal Bracket
              </CardTitle>
              <CardDescription>
                {progress.nextBracketRatePct !== null
                  ? `${progress.remainingToUnlock} more fully-paid student${progress.remainingToUnlock === 1 ? "" : "s"} needed to unlock ${progress.nextBracketRatePct}% starting at student #${progress.nextUnlockAtStudent}.`
                  : "Maximum 15% marginal bracket unlocked for all additional fully-paid learners this month."}
              </CardDescription>
            </div>
            <Badge variant="secondary">
              {progress.stageCapacity !== null
                ? `${progress.currentInStage} / ${progress.stageCapacity} slots in current stage`
                : `${report.qualifyingStudentsThisMonth} qualifying students (31+)`}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          <Progress value={progress.progressPct} className="h-2.5" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Bracket 1: 1–10 (10%)</span>
            <span>Bracket 2: 11–30 (12.5%)</span>
            <span>Bracket 3: 31+ (15%)</span>
          </div>
        </CardContent>
      </Card>

      {/* Current Month Per-Bracket Breakdown */}
      <div className="grid gap-4 md:grid-cols-3">
        {report.currentMonthBrackets.map((tier) => {
          const isCurrentActive = Math.abs(report.activeBracket.ratePct - tier.ratePct) < 0.01
          return (
            <Card
              key={tier.bracketNumber}
              className={isCurrentActive ? "border-primary/50 ring-1 ring-primary/20" : undefined}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <Badge variant={isCurrentActive ? "default" : "outline"}>
                    Bracket {tier.bracketNumber} · {tier.rangeLabel}
                  </Badge>
                  <span className="text-lg font-bold text-primary">{tier.ratePct}%</span>
                </div>
                <CardTitle className="pt-1 text-base">{tier.label}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-muted-foreground">Qualifying students</span>
                  <span className="font-semibold">{tier.qualifyingStudentsCount}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-muted-foreground">Proportional deposit entries</span>
                  <span className="font-medium">{tier.depositOnlyEntriesCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Referral commission earned</span>
                  <span className="font-bold">{formatNgn(tier.commissionEarnedNgn)}</span>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Venue Partner Share Breakdown (D6) */}
      {report.venueShare.isVenuePartner ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-primary" />
              Venue Partner Share ({report.venueShare.venueShareRatePct}% Career Readiness Hybrid/Physical)
            </CardTitle>
            <CardDescription>
              Tracked separately under `venue_share` inside the same wallet, covering physical/hybrid Career Readiness learners assigned to your approved SkillUp campus hubs.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div className="rounded-lg border p-4">
              <p className="text-xs text-muted-foreground">Learners This Month</p>
              <p className="mt-1 text-2xl font-bold">{report.venueShare.currentMonthVenueLearnersCount}</p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-xs text-muted-foreground">Current Month Venue Share</p>
              <p className="mt-1 text-2xl font-bold">{formatNgn(report.venueShare.currentMonthVenueCommissionNgn)}</p>
            </div>
            <div className="rounded-lg border p-4">
              <p className="text-xs text-muted-foreground">All-Time Venue Share</p>
              <p className="mt-1 text-2xl font-bold">{formatNgn(report.venueShare.allTimeVenueCommissionNgn)}</p>
            </div>

            {report.venueShare.linkedCampuses.length > 0 ? (
              <div className="md:col-span-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Linked Approved Campuses
                </p>
                <div className="flex flex-wrap gap-2">
                  {report.venueShare.linkedCampuses.map((c) => (
                    <Badge key={c.id} variant={c.isActive ? "secondary" : "outline"}>
                      {c.name} ({c.city})
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* Historical Monthly Summary Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays className="h-4 w-4 text-primary" />
            Historical Calendar-Month Bracket Summary
          </CardTitle>
          <CardDescription>
            Final 50% balance payments count toward the calendar month in which the final balance clears; prior monthly ledger rows remain immutable.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                  <th className="py-2.5 pr-4">Month</th>
                  <th className="py-2.5 pr-4">Qualifying Students</th>
                  <th className="py-2.5 pr-4">B1 / B2 / B3</th>
                  <th className="py-2.5 pr-4">Peak Rate</th>
                  <th className="py-2.5 pr-4">Referral Net</th>
                  <th className="py-2.5 pr-4">Venue Share</th>
                  <th className="py-2.5 pr-4">Reversed</th>
                  <th className="py-2.5 text-right">Total Net</th>
                </tr>
              </thead>
              <tbody>
                {report.monthlyHistory.map((row) => (
                  <tr key={row.month} className="border-b last:border-0">
                    <td className="py-3 pr-4 font-medium">
                      {formatMonthLabel(row.month)}
                      {row.month === report.currentMonth ? (
                        <Badge variant="outline" className="ml-2 text-[10px]">
                          Current
                        </Badge>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4">{row.qualifyingStudentsCount}</td>
                    <td className="py-3 pr-4 text-muted-foreground">
                      {row.bracket1Students} / {row.bracket2Students} / {row.bracket3Students}
                    </td>
                    <td className="py-3 pr-4">{row.peakRatePct}%</td>
                    <td className="py-3 pr-4">{formatNgn(row.referralCommissionNgn)}</td>
                    <td className="py-3 pr-4">{formatNgn(row.venueShareCommissionNgn)}</td>
                    <td className="py-3 pr-4 text-destructive">
                      {row.reversedCommissionNgn > 0 ? `-${formatNgn(row.reversedCommissionNgn)}` : "₦0.00"}
                    </td>
                    <td className="py-3 text-right font-semibold">{formatNgn(row.totalNetCommissionNgn)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
