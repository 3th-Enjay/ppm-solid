"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const AUTH_TABS = [
  { href: "/login", label: "Sign In" },
  { href: "/register", label: "Student Signup" },
  { href: "/register-instructor", label: "Instructor Signup" },
]

export function AuthNavSwitcher() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Authentication navigation"
      className="inline-flex items-center rounded-2xl border border-border bg-card p-1 shadow-xs"
    >
      {AUTH_TABS.map((tab) => {
        const active = pathname === tab.href
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm",
              active
                ? "bg-[#231651] text-white shadow-xs"
                : "text-muted-foreground hover:bg-secondary hover:text-[#231651]",
            )}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
