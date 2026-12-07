import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SignUpForm } from "@/components/auth-forms";
import { BrandLogo } from "@/components/brand-logo";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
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
            <h1 className="text-2xl font-bold tracking-tight">
              Create your account
            </h1>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Start bringing your events to life.
            </p>
          </div>
          <SignUpForm />
        </section>
      </div>
    </main>
  );
}
