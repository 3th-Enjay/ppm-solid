import type React from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Logo } from "@/components/ui/logo"
import { Button } from "@/components/ui/button"
import { DigitalGridMotif } from "@/components/brand/motifs"
import { getAcademyName } from "@/lib/brand-config"

export default function WelcomeOnboardingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const academyName = getAcademyName()

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-background">
      <DigitalGridMotif className="pointer-events-none absolute right-0 top-16 h-60 w-96 text-[#231651] opacity-25" />

      <header className="relative z-20 border-b border-border/80 bg-card/95 backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Logo variant="compact" />
          <Button variant="ghost" size="sm" asChild>
            <Link href="/dashboard">
              Skip to Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </header>

      <main className="container relative z-10 flex-1 py-6 md:py-10">{children}</main>

      <footer className="relative z-10 border-t border-border/70 bg-card/60 py-5 text-center text-xs text-muted-foreground">
        <p>
          &copy; {new Date().getFullYear()} {academyName} &bull; Enugu Main Learning Centre (14 Garden Avenue, GRA, Enugu)
        </p>
      </footer>
    </div>
  )
}
