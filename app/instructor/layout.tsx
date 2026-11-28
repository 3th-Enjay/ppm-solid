"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { BarChart3, BookOpen, Calendar, ClipboardCheck, Home, Settings, Upload } from "lucide-react"
import { useAuthStore } from "@/lib/store"
import { getRoleHomePath } from "@/lib/role-routing"
import { clientLogout, makeLogoutGuard } from "@/lib/client-logout"
import { RoleDashboardShell } from "@/components/skillup/role-dashboard-shell"
import type { DashboardNavItem } from "@/components/skillup/dashboard-nav"
import { MotifLoadingState } from "@/components/brand/motifs"

const instructorNavItems: DashboardNavItem[] = [
  { name: "Dashboard", href: "/instructor", icon: Home },
  { name: "My Courses", href: "/instructor/courses", icon: BookOpen },
  { name: "Create Course", href: "/instructor/courses/new", icon: Upload },
  { name: "Attendance & Labs", href: "/instructor/attendance", icon: Calendar },
  { name: "Evaluations", href: "/instructor/evaluations", icon: ClipboardCheck },
  { name: "Analytics", href: "/instructor/analytics", icon: BarChart3 },
  { name: "Settings", href: "/instructor/settings", icon: Settings },
]

function resolveInstructorHeaderTitle(pathname: string): string {
  if (pathname.startsWith("/instructor/courses/new")) return "Create Course"
  if (pathname.startsWith("/instructor/courses")) return "My Courses"
  if (pathname.startsWith("/instructor/attendance")) return "Attendance & Labs"
  if (pathname.startsWith("/instructor/evaluations")) return "Evaluation Workspace"
  if (pathname.startsWith("/instructor/analytics")) return "Instructor Analytics"
  if (pathname.startsWith("/instructor/settings")) return "Faculty Settings"
  if (pathname.startsWith("/instructor/upload")) return "YouTube Upload Guide"
  return "Instructor Dashboard"
}

export default function InstructorLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, setAuth, clearAuth, hydrated } = useAuthStore()
  const logoutGuard = useMemo(() => makeLogoutGuard(), [])
  const [mounted, setMounted] = useState(false)
  const [checkingSession, setCheckingSession] = useState(false)
  const [sessionChecked, setSessionChecked] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    if (logoutGuard.isLoggingOut()) return
    if (!hydrated) return

    if (user) {
      setCheckingSession(false)
      setSessionChecked(true)
      if (user.role !== "instructor") {
        router.replace(getRoleHomePath(user.role))
      }
      return
    }

    if (sessionChecked) {
      router.push(`/login?redirect=${encodeURIComponent(pathname || "/instructor")}`)
      return
    }

    let cancelled = false
    setCheckingSession(true)

    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return
        setCheckingSession(false)
        setSessionChecked(true)
        if (data?.user) {
          setAuth(data.user, data.token || "")
          if (data.user.role !== "instructor") {
            router.replace(getRoleHomePath(data.user.role))
          }
        } else {
          router.push(`/login?redirect=${encodeURIComponent(pathname || "/instructor")}`)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCheckingSession(false)
          setSessionChecked(true)
          router.push(`/login?redirect=${encodeURIComponent(pathname || "/instructor")}`)
        }
      })

    return () => {
      cancelled = true
    }
  }, [mounted, user, hydrated, sessionChecked, pathname, router, logoutGuard, setAuth])

  if (!mounted || !hydrated || checkingSession || !user || user.role !== "instructor") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFB] p-6">
        {mounted ? (
          <MotifLoadingState label="Loading your faculty workspace..." />
        ) : (
          <p className="text-sm font-medium text-muted-foreground">Loading your faculty workspace...</p>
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
      roleLabel="Instructor"
      userName={user.name}
      userAvatar={user.avatar}
      navItems={instructorNavItems}
      onLogout={handleLogout}
      homeHref="/instructor"
      settingsHref="/instructor/settings"
      headerTitle={resolveInstructorHeaderTitle(pathname || "/instructor")}
    >
      {children}
    </RoleDashboardShell>
  )
}
