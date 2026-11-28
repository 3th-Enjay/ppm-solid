"use client"

import type { ReactNode } from "react"
import { useState } from "react"
import Link from "next/link"
import { LogOut, Menu } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DashboardNav, type DashboardNavItem } from "@/components/skillup/dashboard-nav"
import { UserAvatar } from "@/components/skillup/user-avatar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { toDisplayName } from "@/lib/utils/name"
import { Logo, LogoMark } from "@/components/ui/logo"
import { getAcademyName } from "@/lib/brand-config"

interface RoleDashboardShellProps {
  roleLabel: string
  userName: string
  userAvatar?: string | null
  navItems: DashboardNavItem[]
  children: ReactNode
  onLogout: () => Promise<void> | void
  homeHref: string
  settingsHref?: string
  headerTitle?: string
}

export function RoleDashboardShell({
  roleLabel,
  userName,
  userAvatar,
  navItems,
  children,
  onLogout,
  homeHref,
  settingsHref,
  headerTitle,
}: RoleDashboardShellProps) {
  const [open, setOpen] = useState(false)
  const displayName = toDisplayName(userName)
  const resolvedSettingsHref = settingsHref || `${homeHref}/settings`
  const resolvedHeaderTitle = headerTitle || `${roleLabel} Dashboard`
  const academyName = getAcademyName()

  return (
    <div className="flex min-h-screen bg-[#F8FAFB] dark:bg-background">
      <aside className="hidden w-72 shrink-0 border-r border-border/80 bg-white/80 p-4 dark:bg-card/80 lg:block">
        <div className="sticky top-4 flex h-[calc(100vh-2rem)] flex-col rounded-2xl border border-border/80 bg-card p-4 shadow-[var(--shadow-soft)]">
          <Link
            href={homeHref}
            className="mb-4 flex items-center gap-3 border-b border-border/80 pb-4 transition-opacity hover:opacity-90"
          >
            <LogoMark size={36} className="h-9 w-9 shrink-0" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-[#231651] dark:text-foreground">
                {academyName}
              </p>
              <p className="text-xs font-medium text-[#613399] dark:text-[#D6FFF6]">{roleLabel} Portal</p>
            </div>
          </Link>

          <div className="mb-4 rounded-2xl border border-[#E8E3F5] bg-[#F8FAFB] p-3 dark:border-border/80 dark:bg-muted/40">
            <div className="flex items-center gap-3">
              <UserAvatar name={displayName} imageUrl={userAvatar || null} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#150C33] dark:text-foreground">{displayName}</p>
                <p className="text-xs text-muted-foreground">{roleLabel} Account</p>
              </div>
            </div>
          </div>

          <DashboardNav className="flex-1 overflow-y-auto" items={navItems} />

          <div className="mt-4 border-t border-border/80 pt-4">
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-center gap-2 rounded-xl border-border/90 text-muted-foreground hover:border-[#231651]/30 hover:text-[#231651]"
              onClick={() => onLogout()}
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border/80 bg-white/90 backdrop-blur-xl dark:bg-background/90">
          <div className="px-4 py-3 md:px-6 lg:px-8">
            <div className="hidden min-h-11 items-center justify-between md:flex">
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-[#613399]" aria-hidden="true" />
                <p className="font-display text-base font-bold text-[#231651] dark:text-foreground">
                  {resolvedHeaderTitle}
                </p>
              </div>
              <DropdownMenu>
                <UserAvatar name={displayName} imageUrl={userAvatar || null} size="md" dropdownTrigger />
                <DropdownMenuContent align="end" className="w-48 rounded-xl">
                  <DropdownMenuItem asChild>
                    <Link href={homeHref}>Dashboard</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={resolvedSettingsHref}>Account &amp; Security</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onLogout()}>Sign Out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="grid min-h-11 grid-cols-[44px_1fr_44px] items-center md:hidden">
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label="Open navigation"
                    className="size-11 rounded-2xl border-border/80"
                  >
                    <Menu className="h-5 w-5 text-[#231651] dark:text-foreground" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[88%] max-w-sm rounded-r-3xl">
                  <SheetHeader>
                    <SheetTitle className="flex items-center gap-2.5 text-left font-display text-[#231651] dark:text-foreground">
                      <LogoMark size={26} className="h-6 w-6 shrink-0" />
                      <span className="truncate">{academyName}</span>
                    </SheetTitle>
                  </SheetHeader>
                  <div className="mt-5 flex h-[calc(100%-4rem)] flex-col justify-between gap-4">
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[#E8E3F5] bg-[#F8FAFB] p-3 dark:border-border/80 dark:bg-muted/40">
                        <p className="text-xs font-medium text-[#613399]">{roleLabel} Account</p>
                        <p className="truncate text-sm font-semibold text-[#150C33] dark:text-foreground">
                          {displayName}
                        </p>
                      </div>
                      <DashboardNav items={navItems} onItemClick={() => setOpen(false)} />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-center gap-2 rounded-xl"
                      onClick={() => {
                        setOpen(false)
                        void onLogout()
                      }}
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>

              <div className="flex items-center justify-center">
                <Logo variant="compact" href={homeHref} academyName={academyName} />
              </div>

              <div className="flex justify-end">
                <DropdownMenu>
                  <UserAvatar name={displayName} imageUrl={userAvatar || null} size="sm" dropdownTrigger />
                  <DropdownMenuContent align="end" className="w-48 rounded-xl">
                    <DropdownMenuItem asChild>
                      <Link href={homeHref}>Dashboard</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href={resolvedSettingsHref}>Account &amp; Security</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onLogout()}>Sign Out</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden">{children}</main>
      </div>
    </div>
  )
}
