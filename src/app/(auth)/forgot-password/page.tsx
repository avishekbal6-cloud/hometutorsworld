import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Reset your password | HomeTutorsWorld" };

export default function ForgotPasswordPage() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-extrabold">Reset your password</h1>
      <p className="text-muted">Enter your email and we&apos;ll send you a link to set a new password.</p>
      <ForgotPasswordForm />
      <Link href="/login" className="text-center text-sm font-semibold text-primary hover:underline">Back to log in</Link>
    </div>
  );
}
