import type React from "react"
import Link from "next/link"
import { ArrowLeft, CheckCircle2, MapPin, ShieldCheck } from "lucide-react"
import { Logo } from "@/components/ui/logo"
import { Badge } from "@/components/ui/badge"
import { AuthNavSwitcher } from "@/components/auth/auth-nav-switcher"
import { DigitalGridMotif, SkillUpAcademySignatureMotif } from "@/components/brand/motifs"
import { getAcademyName } from "@/lib/brand-config"

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const academyName = getAcademyName()

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-12">
      {/* LEFT PANEL — SKILLUP ACADEMY SIGNATURE MOTIF STAGE (Desktop) */}
      <aside className="relative hidden overflow-hidden bg-skillup-hero text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between xl:col-span-5">
        {/* Unique SkillUp Academy Signature Motif Composition */}
        <SkillUpAcademySignatureMotif className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-90" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(97,51,153,0.45)_0%,transparent_52%),radial-gradient(circle_at_85%_85%,rgba(214,255,246,0.12)_0%,transparent_48%)]"
        />

        {/* Top Brand Anchor */}
        <div className="relative z-10 flex items-center justify-between px-8 pt-8 xl:px-10">
          <Logo variant="horizontal" tone="dark" />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#E8E3F5] backdrop-blur-xs transition-colors hover:bg-white/20 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>

        {/* Center Editorial Brand Promise & Photography */}
        <div className="relative z-10 space-y-6 px-8 py-8 xl:px-10">
          <div className="space-y-3">
            <Badge variant="mint" className="text-[11px] font-bold">
              SkillUp Academy Portal
            </Badge>
            <h2 className="font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-white xl:text-[2.25rem]">
              Where Practical Tech Skills Become{" "}
              <span className="text-[#D6FFF6]">Verifiable Careers.</span>
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-[#E8E3F5]/85">
              One unified portal for teenagers (13–18), adult career builders, faculty mentors, and campus cohorts.
            </p>
          </div>

          {/* Framed Academy Photo Card with Maker Corner Accents */}
          <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-[#150C33]/80 p-2 shadow-2xl backdrop-blur-xs">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-2 top-2 z-10 h-4 w-4 rounded-tl-md border-l-2 border-t-2 border-[#D6FFF6]/75"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 right-2 z-10 h-4 w-4 rounded-br-md border-b-2 border-r-2 border-[#D6FFF6]/75"
            />
            <div className="overflow-hidden rounded-2xl">
              <img
                src="/images/hero/hero-african-tech-learners.jpg"
                alt="African teenagers and young adults collaborating on coding projects at SkillUp Digitech Academy"
                className="aspect-[16/9] w-full object-cover"
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between px-2 pb-1 text-[11px]">
              <span className="font-semibold text-white">Structured Hybrid &amp; Online Cohorts</span>
              <span className="font-mono text-[#D6FFF6]">AI · DEV · DESIGN</span>
            </div>
          </div>

          {/* Compact Trust Signals */}
          <ul className="space-y-2.5 text-xs font-medium text-[#E8E3F5]/90">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D6FFF6]" />
              <span>2 complimentary foundation courses included with paid tracks</span>
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#D6FFF6]" />
              <span>OTP-verified security &amp; teen guardian consent safeguards</span>
            </li>
            <li className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 shrink-0 text-[#D6FFF6]" />
              <span>Enugu Main Learning Centre · 14 Garden Avenue, GRA, Enugu</span>
            </li>
          </ul>
        </div>

        {/* Bottom Architectural Coordinate Stamp */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 px-8 py-5 font-mono text-[11px] text-[#C4BBE0]/85 xl:px-10">
          <span>ENUGU_GRA · 6.4584°N</span>
          <Link href="/verify" className="text-[#D6FFF6] hover:underline">
            /verify registry &rarr;
          </Link>
        </div>
      </aside>

      {/* RIGHT PANEL — CALM FOCUSED AUTH WORKSPACE */}
      <div className="relative flex min-h-screen flex-col lg:col-span-7">
        <DigitalGridMotif className="pointer-events-none absolute right-0 top-0 h-52 w-80 text-[#231651] opacity-25" />

        {/* Mobile/Tablet Signature Brand Header Band */}
        <div className="relative overflow-hidden bg-skillup-hero px-4 py-4 text-white lg:hidden">
          <SkillUpAcademySignatureMotif className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 opacity-70" />
          <div className="relative z-10 flex items-center justify-between">
            <Logo variant="compact" tone="dark" />
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
          </div>
        </div>

        {/* Clean Top Switcher Bar */}
        <header className="relative z-10 flex flex-wrap items-center justify-center gap-3 px-4 pt-6 sm:px-8 lg:justify-between">
          <AuthNavSwitcher />
          <Link
            href="/courses"
            className="hidden text-xs font-semibold text-muted-foreground transition-colors hover:text-[#231651] lg:inline-flex"
          >
            Browse Courses &rarr;
          </Link>
        </header>

        {/* Main Centered Form Slot */}
        <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:px-8">
          <div className="w-full max-w-lg">{children}</div>
        </main>

        {/* Minimal Footer */}
        <footer className="relative z-10 border-t border-border/70 px-4 py-4 text-center text-xs text-muted-foreground">
          <p>
            &copy; {new Date().getFullYear()} {academyName}.{" "}
            <Link href="/privacy" className="font-medium hover:text-[#231651]">
              Privacy
            </Link>{" "}
            &bull;{" "}
            <Link href="/terms" className="font-medium hover:text-[#231651]">
              Terms
            </Link>{" "}
            &bull;{" "}
            <Link href="/verify" className="font-medium hover:text-[#231651]">
              Verify Certificate
            </Link>
          </p>
        </footer>
      </div>
    </div>
  )
}
