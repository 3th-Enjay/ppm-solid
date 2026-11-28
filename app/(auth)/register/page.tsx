import { Suspense } from "react"
import { StudentSignupForm } from "@/components/auth/student-signup-form"
import { MotifLoadingState } from "@/components/brand/motifs"

export default function RegisterPage() {
  return (
    <Suspense fallback={<MotifLoadingState label="Preparing student registration..." />}>
      <StudentSignupForm />
    </Suspense>
  )
}
