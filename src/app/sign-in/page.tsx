import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SignInForm } from "@/components/auth-forms";
import { BrandLogo } from "@/components/brand-logo";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--foreground)]"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to EventForge
        </Link>
        <section className="rounded-3xl border bg-[var(--surface)] p-7 shadow-sm sm:p-9">
          <div className="mb-7">
            <div className="mb-5">
              <BrandLogo markSize={44} markOnly />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Sign in to pick up where you left off.
            </p>
          </div>
          <SignInForm
            providers={{
              email: Boolean(env.RESEND_API_KEY),
              google: Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET),
            }}
            registered={params.registered === "1"}
          />
        </section>
        <p className="mt-6 text-center text-xs text-[var(--muted)]">
          By continuing, you agree to our Terms of Service and Privacy Policy.
        </p>
      </div>
    </main>
  );
}
