"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  CheckSquare,
  Coins,
  FolderKanban,
  Home,
  Layers,
  Link2,
  Users,
  Wallet,
} from "lucide-react"
import { MotifLoadingState } from "@/components/brand/motifs"
import type { DashboardNavItem } from "@/components/skillup/dashboard-nav"
import { RoleDashboardShell } from "@/components/skillup/role-dashboard-shell"
import { clientLogout, makeLogoutGuard } from "@/lib/client-logout"
import { getRoleHomePath } from "@/lib/role-routing"
import { useAuthStore } from "@/lib/store"

const partnerNavItems: DashboardNavItem[] = [
  { name: "Overview", href: "/partner", icon: Home },
  { name: "Onboarding & KYC", href: "/partner/onboarding", icon: CheckSquare },
  { name: "Referral Links", href: "/partner/links", icon: Link2 },
  { name: "Referred Students", href: "/partner/students", icon: Users },
  { name: "Earnings & Ledger", href: "/partner/earnings", icon: Coins },
  { name: "Monthly Brackets", href: "/partner/brackets", icon: Layers },
  { name: "Payouts", href: "/partner/payouts", icon: Wallet },
  { name: "Marketing Kit", href: "/partner/resources", icon: FolderKanban },
]

function resolvePartnerHeaderTitle(pathname: string): string {
  if (pathname.startsWith("/partner/onboarding")) return "Partner Onboarding & KYC"
  if (pathname.startsWith("/partner/links")) return "Referral & Campaign Links"
  if (pathname.startsWith("/partner/students")) return "Referred Students"
  if (pathname.startsWith("/partner/earnings")) return "Commission Earnings & Ledger"
  if (pathname.startsWith("/partner/brackets")) return "Monthly Commission Brackets"
  if (pathname.startsWith("/partner/payouts")) return "Payouts & Bank Account"
  if (pathname.startsWith("/partner/resources")) return "Partner Marketing Kit"
  return "Partner Dashboard"
}

export default function PartnerLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, token, setAuth, clearAuth, hydrated } = useAuthStore()
  const logoutGuard = useMemo(() => makeLogoutGuard(), [])
  const [mounted, setMounted] = useState(false)
  const [accessVerified, setAccessVerified] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    if (logoutGuard.isLoggingOut()) return
    if (!hydrated) return

    let cancelled = false

    const redirectToLogin = () => {
      clearAuth()
      const redirectTarget = encodeURIComponent(pathname || "/partner")
      router.replace(`/login?redirect=${redirectTarget}`)
    }

    const verifyAccess = async () => {
      try {
        const res = await fetch("/api/auth/me", {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })

        if (res.status === 401 || res.status === 403) {
          if (!cancelled) {
            setAccessVerified(false)
            redirectToLogin()
          }
          return
        }

        if (!res.ok) {
          if (!cancelled && user?.role === "partner" && token) {
            setAccessVerified(true)
          }
          return
        }

        const data = await res.json()
        const currentUser = data?.user
        const resolvedToken = data?.token || token

        if (!currentUser || !resolvedToken) {
          if (!cancelled) {
            setAccessVerified(false)
            redirectToLogin()
          }
          return
        }

        if (currentUser.role !== "partner") {
          if (!cancelled) {
            setAccessVerified(false)
            router.replace(getRoleHomePath(currentUser.role))
          }
          return
        }

        if (!cancelled) {
          setAccessVerified(true)
        }

        if (resolvedToken !== token || currentUser.id !== user?.id || currentUser.role !== user?.role) {
          setAuth(currentUser, resolvedToken)
        }
      } catch {
        if (!cancelled && !(user?.role === "partner" && token)) {
          setAccessVerified(false)
          redirectToLogin()
        }
      }
    }

    void verifyAccess()

    return () => {
      cancelled = true
    }
  }, [mounted, hydrated, token, user?.id, user?.role, pathname, setAuth, clearAuth, router, logoutGuard])

  if (!mounted || !hydrated || !user || user.role !== "partner" || !accessVerified) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFB] p-6">
        {mounted ? (
          <MotifLoadingState label="Verifying partner session..." />
        ) : (
          <div className="text-sm text-muted-foreground">Loading...</div>
        )}
      </div>
    )
  }

  return (
    <RoleDashboardShell
      roleLabel="Partner"
      userName={user.name || "Partner"}
      userAvatar={user.avatar}
      navItems={partnerNavItems}
      homeHref="/partner"
      settingsHref="/partner/onboarding"
      headerTitle={resolvePartnerHeaderTitle(pathname)}
      onLogout={async () => {
        logoutGuard.start()
        clearAuth()
        await clientLogout()
        router.replace("/login")
      }}
    >
      {children}
    </RoleDashboardShell>
  )
}
