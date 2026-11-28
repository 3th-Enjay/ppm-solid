import { redirect } from "next/navigation"

export default function RegisterOnsiteRedirectPage() {
  redirect("/register?programme=career-readiness")
}
