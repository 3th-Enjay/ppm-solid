import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Coins,
  Handshake,
  Laptop,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ConnectedThinkingMotif,
  DigitalGridMotif,
  GrowthPathMotif,
  MotifSectionDivider,
} from "@/components/brand/motifs"
import { SectionShell } from "@/components/skillup/section-shell"
import { getAcademyName } from "@/lib/brand-config"

export const metadata: Metadata = {
  title: "Partner With Us | SkillUp Digitech Academy",
  description:
    "Partner with SkillUp Digitech Academy as a Referral, Venue, or Institutional Partner. Transparent monthly marginal commissions and real-time tracking.",
}

const partnershipModels = [
  {
    icon: Handshake,
    title: "Referral Partner",
    audience: "Individuals, creators, schools, churches, NGOs, HR teams & education consultants",
    summary:
      "Share your verified referral or campaign links with prospective students. SkillUp handles teaching, payment verification, certification, and reporting.",
    benefit: "10% – 15% monthly marginal commission on gross cleared tuition",
  },
  {
    icon: Building2,
    title: "Venue Partner",
    audience: "Schools, training halls & co-working hubs with reliable power & internet",
    summary:
      "Host weekend physical/hybrid Career Readiness cohorts at your approved facility and optionally refer students directly.",
    benefit: "10% Career Readiness venue share + referral commission when you refer",
  },
  {
    icon: Users,
    title: "Institutional Partner",
    audience: "Schools, corporates, sponsors & community organisations enrolling 20+ learners",
    summary:
      "Launch dedicated cohorts for your students, staff, or beneficiaries with individually negotiated, leadership-approved group pricing.",
    benefit: "Custom approved 20+ cohort pricing + applicable referral / venue share",
  },
]

const brackets = [
  {
    range: "First 1 – 10 qualifying students",
    rate: "10.0%",
    skillAcq: "₦5,000 / student",
    careerReady: "₦15,000 / student",
  },
  {
    range: "Next 11 – 30 qualifying students",
    rate: "12.5%",
    skillAcq: "₦6,250 / student",
    careerReady: "₦18,750 / student",
  },
  {
    range: "Students 31 onward",
    rate: "15.0%",
    skillAcq: "₦7,500 / student",
    careerReady: "₦22,500 / student",
  },
]

const onboardingSteps = [
  {
    step: "01",
    title: "Submit Partner Application",
    desc: "Tell us about your organisation or community, marketing channels, and preferred partnership model(s).",
  },
  {
    step: "02",
    title: "Administrative Review",
    desc: "Our partnerships team reviews every application manually—partners are never auto-approved.",
  },
  {
    step: "03",
    title: "Onboarding, KYC & Bank Setup",
    desc: "Upon approval, set your password, complete orientation and KYC verification, and add your settlement bank details.",
  },
  {
    step: "04",
    title: "Share Links & Track Earnings",
    desc: "Share your unique referral links, monitor student instalments in real time, and withdraw cleared balances from ₦10,000.",
  },
]

export default function PartnersDiscoveryPage() {
  const academyName = getAcademyName()

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden bg-skillup-hero py-16 text-white md:py-24">
        <DigitalGridMotif className="pointer-events-none absolute left-0 top-0 h-56 w-96 text-[#D6FFF6] opacity-25" />
        <ConnectedThinkingMotif className="pointer-events-none absolute -right-10 bottom-0 h-64 w-96 text-[#B9A6E8] opacity-60" />

        <div className="container relative z-10 mx-auto max-w-4xl space-y-6 text-center">
          <Badge variant="mint" className="px-4 py-1 text-xs font-bold">
            <Sparkles className="h-3.5 w-3.5" />
            {academyName} Partnership Programme
          </Badge>

          <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl md:text-6xl">
            You Bring the Learners.{" "}
            <span className="text-[#D6FFF6]">We Train, Certify &amp; Reward You.</span>
          </h1>

          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[#E8E3F5]/90 sm:text-base md:text-lg">
            Partner with {academyName}—the practical training arm of Penthauze Media &amp; Marketing (PMM)—to bring
            practitioner-led AI, software engineering, and digital skills to your students, staff, or audience with
            zero curriculum or teaching overhead.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button variant="mint" size="lg" asChild>
              <Link href="/partners/apply">
                Apply to Become a Partner
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline-dark" size="lg" asChild>
              <Link href="/login?redirect=/partner">Existing Partner Sign In</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Partnership Models */}
      <SectionShell>
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="lavender">Three Combinable Models</Badge>
          <h2 className="mt-3 font-display text-2xl font-bold text-[#150C33] sm:text-3xl">
            Choose the Partnership Model That Fits Your Reach
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Organisations and individuals can select one model or combine Referral, Venue, and Institutional models.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {partnershipModels.map((model) => {
            const Icon = model.icon
            return (
              <Card key={model.title} className="border-[#E8E3F5] bg-white shadow-sm">
                <CardHeader>
                  <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#613399]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-xl text-[#150C33]">{model.title}</CardTitle>
                  <CardDescription className="text-xs font-medium text-[#613399]">
                    {model.audience}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm leading-relaxed text-muted-foreground">{model.summary}</p>
                  <div className="rounded-xl border border-[#E8E3F5] bg-[#F8FAFB] px-3.5 py-2.5 text-xs font-semibold text-[#0A5C4A]">
                    {model.benefit}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </SectionShell>

      <MotifSectionDivider variant="growth" />

      {/* Programmes & Commission Brackets */}
      <SectionShell backgroundType="gradient">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-5">
            <Badge variant="mint">Transparent Economics</Badge>
            <h2 className="font-display text-2xl font-bold text-[#150C33] sm:text-3xl">
              Two Distinct Programmes &amp; Marginal Monthly Brackets
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Commissions are calculated on <strong>gross cleared tuition actually received</strong> (Paystack or
              verified bank transfer, without deducting Paystack gateway fees). Partners never collect cash on
              SkillUp&apos;s behalf.
            </p>

            <div className="space-y-3">
              <div className="rounded-2xl border border-[#E8E3F5] bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-[#231651]">Skill Acquisition</span>
                  <span className="font-mono text-sm font-bold text-[#0A5C4A]">₦50,000 / course</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Individual courses (Frontend, Backend, Digital Marketing, Graphic Design, Video Editing, Social Media
                  Management, AI Automation). Additional courses can be added from the student dashboard.
                </p>
              </div>

              <div className="rounded-2xl border border-[#E8E3F5] bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-[#231651]">Career Readiness</span>
                  <span className="font-mono text-sm font-bold text-[#0A5C4A]">₦150,000 fixed</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Packaged career pathways (Software Development, Social Media Management, AI Engineering) with weekend
                  hybrid delivery and 50%/50% instalment support.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <Card className="border-[#E8E3F5] bg-white shadow-sm">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-lg text-[#150C33]">
                      <Coins className="h-5 w-5 text-[#613399]" />
                      Monthly Marginal Commission Brackets
                    </CardTitle>
                    <CardDescription>
                      Evaluated per calendar month as referred students complete 100% of applicable tuition.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E8E3F5] text-xs uppercase text-muted-foreground">
                        <th className="py-2.5 pr-3">Monthly Qualifying Students</th>
                        <th className="py-2.5 pr-3">Rate</th>
                        <th className="py-2.5 pr-3">Skill Acquisition (₦50k)</th>
                        <th className="py-2.5">Career Readiness (₦150k)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E3F5]">
                      {brackets.map((b) => (
                        <tr key={b.range}>
                          <td className="py-3 pr-3 font-medium text-[#150C33]">{b.range}</td>
                          <td className="py-3 pr-3 font-mono font-bold text-[#613399]">{b.rate}</td>
                          <td className="py-3 pr-3 font-mono text-[#0A5C4A]">{b.skillAcq}</td>
                          <td className="py-3 font-mono text-[#0A5C4A]">{b.careerReady}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-xl border border-[#E8E3F5] bg-[#F3EFFA]/60 p-3.5 text-xs text-[#231651]">
                  <strong>Instalments &amp; Qualifying Count:</strong> A cleared 50% deposit earns proportional
                  commission immediately, and the student increments your monthly qualifying bracket count once 100%
                  tuition clears. Minimum payout threshold: <strong>₦10,000</strong>.
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </SectionShell>

      {/* Onboarding & Governance */}
      <SectionShell>
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="lavender">Application &amp; Governance</Badge>
          <h2 className="mt-3 font-display text-2xl font-bold text-[#150C33] sm:text-3xl">
            How Partner Onboarding Works
          </h2>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {onboardingSteps.map((item) => (
            <Card key={item.step} className="border-[#E8E3F5] bg-white">
              <CardContent className="space-y-2.5 p-5">
                <span className="font-mono text-xs font-bold text-[#613399]">STEP {item.step}</span>
                <h3 className="font-display text-base font-bold text-[#150C33]">{item.title}</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-10 grid gap-4 rounded-2xl border border-[#E8E3F5] bg-[#F8FAFB] p-6 md:grid-cols-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0A5C4A]" />
            <div>
              <p className="text-sm font-semibold text-[#150C33]">60-Day First-Touch Attribution</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Server-validated links bind permanently when a student completes registration within 60 days.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Laptop className="mt-0.5 h-5 w-5 shrink-0 text-[#613399]" />
            <div>
              <p className="text-sm font-semibold text-[#150C33]">Quality &amp; BYOL Standards</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Every learner uses their own laptop, YouTube account, and LinkedIn account to build public portfolio
                proof.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0A5C4A]" />
            <div>
              <p className="text-sm font-semibold text-[#150C33]">Official Brand Protection</p>
              <p className="mt-1 text-xs text-muted-foreground">
                No cash collection or unauthorised fee discounting. Certificates are issued solely by SkillUp Digitech.
              </p>
            </div>
          </div>
        </div>

        <div className="relative mt-12 overflow-hidden rounded-3xl bg-[#231651] p-8 text-center text-white md:p-12">
          <GrowthPathMotif className="pointer-events-none absolute -right-10 -top-6 h-56 w-56 text-[#613399] opacity-30" />
          <div className="relative z-10 mx-auto max-w-2xl space-y-4">
            <h2 className="font-display text-2xl font-bold sm:text-3xl">Ready to Partner With SkillUp?</h2>
            <p className="text-sm text-[#E8E3F5]/90">
              Submit your application in under 5 minutes. Our team reviews all requests and equips approved partners
              with a dedicated dashboard, referral code, and ready-to-share marketing kit.
            </p>
            <div className="pt-2">
              <Button variant="mint" size="lg" asChild>
                <Link href="/partners/apply">
                  Apply to Become a Partner
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </SectionShell>
    </div>
  )
}
