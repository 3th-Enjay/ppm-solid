"use client"

import type React from "react"
import { Check } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { GrowthPathMotif } from "@/components/brand/motifs"
import { cn } from "@/lib/utils"

export type OnboardingShellStep = {
  id: string
  title: string
  description: string
}

type OnboardingShellProps = {
  badge?: string
  title: string
  description: string
  currentStep: number
  steps: OnboardingShellStep[]
  children: React.ReactNode
  footer?: React.ReactNode
  progressValue?: number
  completedStepIds?: string[]
  /** Deprecated legacy props kept optional for call-site safety */
  aside?: React.ReactNode
  showSidebar?: boolean
  expanded?: boolean
}

/**
 * Rebrand V2 Single-Column Onboarding Shell
 * Replaces legacy double-sidebar layouts with one calm centered card (max-w-3xl)
 * and exactly one clear step progression header.
 */
export function OnboardingShell({
  badge,
  title,
  description,
  currentStep,
  steps,
  children,
  footer,
  progressValue,
  completedStepIds = [],
}: OnboardingShellProps) {
  const activeStep = steps[currentStep] || steps[0]
  const resolvedProgressValue = progressValue ?? Math.round(((currentStep + 1) / steps.length) * 100)
  const completedStepSet = new Set(completedStepIds)

  return (
    <div className="mx-auto w-full max-w-3xl py-4 md:py-6">
      <Card className="relative gap-0 overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-lifted)]">
        {/* Top Russian Violet Signature Header Band */}
        <CardHeader className="relative space-y-5 overflow-hidden bg-skillup-hero px-6 py-7 text-white sm:px-8">
          <GrowthPathMotif className="pointer-events-none absolute -right-10 -bottom-6 h-44 w-72 text-[#D6FFF6] opacity-40" />

          <div className="relative z-10 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {badge ? (
                <Badge variant="mint" className="text-[11px] font-bold">
                  {badge}
                </Badge>
              ) : null}
              <span className="font-mono text-xs font-semibold text-[#D6FFF6]">
                Step {currentStep + 1} of {steps.length}
              </span>
            </div>

            <CardTitle as="h1" className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {title}
            </CardTitle>
            <CardDescription className="max-w-2xl text-sm leading-relaxed text-[#E8E3F5]/90">
              {description}
            </CardDescription>
          </div>

          {/* Exactly ONE Clear Step Progress Bar */}
          <div className="relative z-10 space-y-3 rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-xs">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-white">{activeStep?.title}</span>
              <span className="font-mono font-bold text-[#D6FFF6]">{resolvedProgressValue}%</span>
            </div>
            <Progress
              value={resolvedProgressValue}
              aria-label={`Onboarding progress: ${resolvedProgressValue} percent`}
              className="h-2 bg-white/15 [&_[data-slot=progress-indicator]]:bg-[#D6FFF6]"
            />
            <div className="grid grid-cols-3 gap-2 pt-1">
              {steps.map((step, idx) => {
                const isDone = completedStepSet.has(step.id) || idx < currentStep
                const isActive = idx === currentStep
                return (
                  <div
                    key={step.id}
                    className={cn(
                      "flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                      isActive
                        ? "bg-white/15 text-white"
                        : isDone
                          ? "text-[#D6FFF6]"
                          : "text-[#C4BBE0]/70",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold",
                        isDone
                          ? "bg-[#D6FFF6] text-[#0A5C4A]"
                          : isActive
                            ? "border border-[#D6FFF6] bg-[#613399] text-white"
                            : "border border-white/25 text-white/70",
                      )}
                    >
                      {isDone ? <Check className="h-3 w-3" /> : idx + 1}
                    </span>
                    <span className="hidden truncate sm:inline">{step.title}</span>
                    <span className="truncate sm:hidden">Step {idx + 1}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 sm:p-8">
          <div>{children}</div>
          {footer ? <div className="mt-6 border-t border-border/70 pt-5 text-xs text-muted-foreground">{footer}</div> : null}
        </CardContent>
      </Card>
    </div>
  )
}
