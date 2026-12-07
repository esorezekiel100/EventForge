import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function OrganizationRequired({ section }: { section: string }) {
  return (
    <section className="rounded-2xl border bg-[var(--surface)] p-8 text-center">
      <h1 className="text-xl font-bold">Set up an organization first</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        Create an organization from your overview before using {section}.
      </p>
      <Link
        href="/dashboard"
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white"
      >
        Go to overview <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}
