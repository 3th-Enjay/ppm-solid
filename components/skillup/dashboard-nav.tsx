"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Award, BookOpen, CalendarClock, CreditCard, Home, User } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export interface DashboardNavItem {
  name: string
  href: string
  icon: LucideIcon
}

export const studentNavItems: DashboardNavItem[] = [
  { name: "Dashboard", href: "/dashboard", icon: Home },
  { name: "My Courses", href: "/dashboard/courses", icon: BookOpen },
  { name: "Campus & Schedule", href: "/dashboard/onsite-training", icon: CalendarClock },
  { name: "Certificates", href: "/dashboard/certificates", icon: Award },
  { name: "Payments", href: "/dashboard/payments", icon: CreditCard },
  { name: "Profile", href: "/dashboard/profile", icon: User },
]

interface DashboardNavProps {
  className?: string
  onItemClick?: () => void
  iconOnly?: boolean
  items?: DashboardNavItem[]
}

export function DashboardNav({
  className,
  onItemClick,
  iconOnly = false,
  items = studentNavItems,
}: DashboardNavProps) {
  const pathname = usePathname()

  return (
    <nav aria-label="Portal navigation" className={cn("space-y-1.5", className)}>
      {items.map((item) => {
        const Icon = item.icon
        const isRootDashboard =
          item.href === "/dashboard" ||
          item.href === "/instructor" ||
          item.href === "/admin" ||
          item.href === "/finance"
        const isActive = isRootDashboard
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`)

        return (
          <Link
            key={item.name}
            href={item.href}
            onClick={onItemClick}
            title={iconOnly ? item.name : undefined}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "group flex items-center rounded-xl text-sm font-semibold transition-all duration-150",
              iconOnly ? "min-h-11 justify-center px-0 py-3" : "gap-3 px-3.5 py-2.5",
              isActive
                ? "bg-[#231651] text-white shadow-sm dark:bg-[#613399] dark:text-white"
                : "text-muted-foreground hover:bg-[#E8E3F5]/65 hover:text-[#231651] dark:hover:bg-secondary dark:hover:text-foreground",
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0 transition-colors",
                isActive
                  ? "text-[#D6FFF6]"
                  : "text-[#613399]/75 group-hover:text-[#613399] dark:text-muted-foreground",
              )}
            />
            <span className={cn(iconOnly ? "sr-only" : "truncate")}>{item.name}</span>
          </Link>
        )
      })}
    </nav>
  )
}
