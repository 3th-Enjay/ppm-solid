"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { BarChart3, CreditCard, Handshake, Home } from "lucide-react"
import { useAuthStore } from "@/lib/store"
import { getRoleHomePath } from "@/lib/role-routing"
import { clientLogout, makeLogoutGuard } from "@/lib/client-logout"
import { RoleDashboardShell } from "@/components/skillup/role-dashboard-shell"
import type { DashboardNavItem } from "@/components/skillup/dashboard-nav"
import { MotifLoadingState } from "@/components/brand/motifs"

const financeNavItems: DashboardNavItem[] = [
  { name: "Dashboard", href: "/finance", icon: Home },
  { name: "Transactions", href: "/finance/transactions", icon: CreditCard },
  { name: "Partner Liability", href: "/finance/partners", icon: Handshake },
  { name: "Reports", href: "/finance/reports", icon: BarChart3 },
]

function resolveFinanceHeaderTitle(pathname: string): string {
  if (pathname.startsWith("/finance/transactions")) return "Transactions Ledger"
  if (pathname.startsWith("/finance/partners")) return "Partner Liability & Reconciliation"
  if (pathname.startsWith("/finance/reports")) return "Financial Reports"
  return "Finance Dashboard"
}

export default function FinanceLayout({ children }: { children: React.ReactNode }) {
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
      const redirectTarget = encodeURIComponent(pathname || "/finance")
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
          if (!cancelled && user?.role === "finance" && token) {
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

        if (currentUser.role !== "finance") {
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
        if (!cancelled && !(user?.role === "finance" && token)) {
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

  if (!mounted || !hydrated || !user || user.role !== "finance" || !accessVerified) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFB] p-6">
        {mounted ? (
          <MotifLoadingState label="Verifying finance session..." />
        ) : (
          <p className="text-sm font-medium text-muted-foreground">Verifying finance session...</p>
        )}
      </div>
    )
  }

  const handleLogout = async () => {
    logoutGuard.start()
    await clientLogout()
    router.replace("/")
    clearAuth()
  }

  return (
    <RoleDashboardShell
      roleLabel="Finance"
      userName={user.name}
      userAvatar={user.avatar}
      navItems={financeNavItems}
      onLogout={handleLogout}
      homeHref="/finance"
      settingsHref="/finance#security"
      headerTitle={resolveFinanceHeaderTitle(pathname || "/finance")}
    >
      {children}
    </RoleDashboardShell>
  )
}
