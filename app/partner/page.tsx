"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Coins,
  Copy,
  GraduationCap,
  Layers,
  MousePointerClick,
  Share2,
  Users,
  Wallet,
} from "lucide-react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { MotifLoadingState } from "@/components/brand/motifs"
import { MetricCard } from "@/components/skillup/metric-card"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "@/lib/store"

function formatNgn(amount: number) {
  return `₦${Number(amount || 0).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export default function PartnerOverviewPage() {
  const { token } = useAuthStore()
  const { toast } = useToast()
  const [range, setRange] = useState("30d")
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/partner/overview?range=${encodeURIComponent(range)}`, {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || "Failed to load overview")
        setData(json)
      } catch (err: any) {
        toast({
          title: "Could not load partner overview",
          description: err.message,
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [range, token, toast])

  if (loading || !data) {
    return (
      <div className="p-6 md:p-8">
        <MotifLoadingState label="Loading partner metrics..." />
      </div>
    )
  }

  const { profile, defaultReferralUrl, onboardingSummary, kpis, currentMonthBracket, timeSeries } = data

  const copyReferralLink = async () => {
    try {
      await navigator.clipboard.writeText(defaultReferralUrl)
      toast({ title: "Referral link copied", description: defaultReferralUrl })
    } catch {
      toast({ title: "Copy failed", description: "Select and copy the link manually.", variant: "destructive" })
    }
  }

  const bracketProgressPct = currentMonthBracket.nextBracketAt
    ? Math.min(100, Math.round((currentMonthBracket.qualifyingStudents / currentMonthBracket.nextBracketAt) * 100))
    : 100

  return (
    <div className="space-y-6 p-4 md:p-8">
      {/* Onboarding / Status Banner */}
      {profile.status !== "active" ? (
        <Alert className="border-[#613399]/30 bg-[#F3EFFA]">
          <AlertTriangle className="h-4 w-4 text-[#613399]" />
          <AlertTitle className="font-display text-[#231651]">
            {profile.status === "onboarding"
              ? "Complete Onboarding to Activate Your Referral Links"
              : `Account Status: ${profile.status}`}
          </AlertTitle>
          <AlertDescription className="mt-1 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>
              {onboardingSummary.linkActivationGatesCompleted}/{onboardingSummary.linkActivationGatesTotal} mandatory
              activation steps completed. Referral links will begin tracking attributions once your account is active.
            </span>
            <Button size="sm" variant="cta" asChild>
              <Link href="/partner/onboarding">
                Finish Onboarding
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Top Referral Bar */}
      <Card className="overflow-hidden border-[#E8E3F5] bg-gradient-to-r from-[#231651] to-[#613399] text-white">
        <CardContent className="flex flex-col gap-4 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="mint" className="font-mono text-xs">
                {profile.partnerCode}
              </Badge>
              <Badge variant="outline" className="border-white/25 text-white capitalize">
                {profile.status}
              </Badge>
            </div>
            <h1 className="font-display text-xl font-bold sm:text-2xl">
              Your Official SkillUp Referral Link
            </h1>
            <p className="break-all font-mono text-xs text-[#D6FFF6] sm:text-sm">{defaultReferralUrl}</p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button variant="mint" size="sm" onClick={() => void copyReferralLink()}>
              <Copy className="h-4 w-4" />
              Copy Link
            </Button>
            <Button variant="outline-dark" size="sm" asChild>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Learn practical AI, software development, and digital skills with SkillUp Digitech Academy! Register here: ${defaultReferralUrl}`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Share2 className="h-4 w-4" />
                Share on WhatsApp
              </a>
            </Button>
            <Button variant="outline-dark" size="sm" asChild>
              <Link href="/partner/links">Manage Links</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Primary KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          title="Referral Clicks"
          value={kpis.totalClicks}
          icon={MousePointerClick}
          helperText={`${kpis.conversionRatePct}% click-to-signup`}
        />
        <MetricCard
          title="Referred Students"
          value={kpis.totalReferrals}
          icon={Users}
          helperText={`${kpis.enrolledStudents} enrolled`}
        />
        <MetricCard
          title="Payment Breakdown"
          value={`${kpis.fullyPaidStudents} Paid`}
          icon={GraduationCap}
          toneClass="text-[#0A5C4A]"
          helperText={`${kpis.partiallyPaidStudents} partial · ${kpis.unpaidStudents} unpaid`}
        />
        <MetricCard
          title="Cleared Revenue"
          value={formatNgn(kpis.totalRevenueGeneratedNgn)}
          icon={Coins}
          toneClass="text-[#613399]"
          helperText={`Accrued: ${formatNgn(kpis.accruedNgn)}`}
        />
        <MetricCard
          title="Available Balance"
          value={formatNgn(kpis.availableNgn)}
          icon={Wallet}
          toneClass="text-[#0A5C4A]"
          helperText={`Pending: ${formatNgn(kpis.pendingNgn)} · Paid: ${formatNgn(kpis.paidOutNgn)}`}
        />
      </div>

      {/* Charts + Monthly Bracket */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="border-[#E8E3F5] lg:col-span-8">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-lg text-[#150C33]">Referral Performance Over Time</CardTitle>
              <CardDescription>Clicks and attributed registrations across the selected period.</CardDescription>
            </div>
            <Select value={range} onValueChange={setRange}>
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="7d">Last 7 Days</SelectItem>
                <SelectItem value="30d">Last 30 Days</SelectItem>
                <SelectItem value="this_month">This Month</SelectItem>
                <SelectItem value="last_month">Last Month</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            {timeSeries.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8E3F5] bg-[#F8FAFB] p-6 text-center">
                <p className="text-sm font-semibold text-[#150C33]">No referral activity in this period yet</p>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  Share your referral link or campaign links to start seeing clicks and student registrations here.
                </p>
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timeSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8E3F5" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="clicks" name="Clicks" fill="#613399" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="registrations" name="Registrations" fill="#0A5C4A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Current Monthly Bracket */}
        <Card className="border-[#E8E3F5] lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg text-[#150C33]">
              <Layers className="h-5 w-5 text-[#613399]" />
              Current Monthly Bracket
            </CardTitle>
            <CardDescription>Month: {currentMonthBracket.month} (Africa/Lagos)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-[#E8E3F5] bg-[#F3EFFA]/60 p-4">
              <p className="text-xs font-medium text-muted-foreground">Active Marginal Rate</p>
              <p className="mt-1 font-display text-3xl font-extrabold text-[#231651]">
                {currentMonthBracket.activeRatePct}%
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#613399]">{currentMonthBracket.activeLabel}</p>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">100% Paid Qualifying Students</span>
                <span className="font-mono font-bold text-[#150C33]">
                  {currentMonthBracket.qualifyingStudents}
                  {currentMonthBracket.nextBracketAt ? ` / ${currentMonthBracket.nextBracketAt}` : "+"}
                </span>
              </div>
              <Progress value={bracketProgressPct} className="h-2" />
              <p className="text-xs text-muted-foreground">
                {currentMonthBracket.nextBracketAt
                  ? `${currentMonthBracket.remainingToNextBracket} more fully paid student(s) this month to reach the next marginal bracket.`
                  : "You have unlocked the top 15% marginal commission bracket for this month!"}
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <Button variant="cta" size="sm" className="w-full" asChild>
                <Link href="/partner/brackets">View Bracket Breakdown</Link>
              </Button>
              <Button variant="outline" size="sm" className="w-full" asChild>
                <Link href="/partner/payouts">
                  <CheckCircle2 className="h-4 w-4" />
                  Request Payout (Min ₦10,000)
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
