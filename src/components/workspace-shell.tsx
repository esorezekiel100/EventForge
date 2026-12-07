"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CalendarDays,
  BarChart3,
  ChevronDown,
  Library,
  FileText,
  LayoutDashboard,
  Mail,
  ShieldCheck,
  Settings2,
  TicketCheck,
  UsersRound,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOutAction } from "@/app/actions/auth-actions";
import { BrandLogo } from "@/components/brand-logo";

const navigation = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Forms", href: "/forms", icon: FileText },
  { label: "Attendees", href: "/attendees", icon: UsersRound },
  { label: "Check-in", href: "/check-in", icon: TicketCheck },
  { label: "Communication", href: "/communications", icon: Mail },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Templates", href: "/templates", icon: Library },
  { label: "Privacy", href: "/privacy", icon: ShieldCheck },
  { label: "Team", href: "/team", icon: UsersRound },
];

export function WorkspaceShell({
  children,
  user,
  organizations,
}: {
  children: React.ReactNode;
  user: { name?: string | null; email?: string | null };
  organizations: Array<{ id: string; name: string }>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedOrganization =
    organizations.find(({ id }) => id === searchParams.get("organization")) ??
    organizations[0];
  const initial = (user.name?.[0] ?? user.email?.[0] ?? "U").toUpperCase();

  function changeOrganization(organizationId: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("organization", organizationId);
    params.delete("event");
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b bg-[var(--surface)] md:fixed md:inset-y-0 md:left-0 md:z-20 md:flex md:w-64 md:flex-col md:border-b-0 md:border-r">
        <Link
          href={
            selectedOrganization
              ? `/dashboard?organization=${encodeURIComponent(selectedOrganization.id)}`
              : "/dashboard"
          }
          className="flex h-[72px] items-center gap-3 px-5"
        >
          <BrandLogo />
        </Link>
        <div className="hidden px-3 pb-5 pt-4 md:block">
          <div className="rounded-xl border bg-[var(--background)] px-3 py-3">
            <label className="block">
              <span className="text-xs text-[var(--muted)]">Organization</span>
              {organizations.length > 1 ? (
                <select
                  aria-label="Select organization"
                  value={selectedOrganization?.id ?? ""}
                  onChange={(event) => changeOrganization(event.target.value)}
                  className="mt-1 w-full truncate bg-transparent text-sm font-semibold outline-none"
                >
                  {organizations.map((organization) => (
                    <option key={organization.id} value={organization.id}>
                      {organization.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="mt-1 block truncate text-sm font-semibold">
                  {selectedOrganization?.name ?? "Your workspace"}
                </span>
              )}
            </label>
          </div>
        </div>
        <nav
          aria-label="Main navigation"
          className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0"
        >
          {navigation.map(({ label, href, icon: Icon }) => {
            const active =
              pathname === href ||
              (href !== "/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={
                  selectedOrganization
                    ? `${href}?organization=${encodeURIComponent(selectedOrganization.id)}`
                    : href
                }
                aria-current={active ? "page" : undefined}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)]"
                }`}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden border-t p-3 md:block">
          <div className="flex items-center gap-3 rounded-xl p-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
              {initial}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {user.name ?? "Event organizer"}
              </p>
              <p className="truncate text-xs text-[var(--muted)]">
                {user.email}
              </p>
            </div>
            <form action={signOutAction}>
              <button
                type="submit"
                className="rounded-md p-1 text-[var(--muted)] hover:text-[var(--foreground)]"
                aria-label="Sign out"
                title="Sign out"
              >
                <ChevronDown size={16} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1 md:pl-64">
        <header className="sticky top-0 z-10 flex h-[72px] items-center justify-between border-b bg-[var(--background)]/90 px-5 backdrop-blur sm:px-8">
          <div className="flex items-center gap-2 text-sm text-[var(--muted)] md:hidden">
            <CalendarDays size={17} aria-hidden="true" />
            {organizations.length > 1 ? (
              <select
                aria-label="Select organization"
                value={selectedOrganization?.id ?? ""}
                onChange={(event) => changeOrganization(event.target.value)}
                className="max-w-40 truncate bg-transparent font-semibold text-[var(--foreground)]"
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-semibold text-[var(--foreground)]">
                {selectedOrganization?.name ?? "EventForge"}
              </span>
            )}
          </div>
          <div className="hidden items-center gap-2 text-sm text-[var(--muted)] md:flex">
            <span>{selectedOrganization?.name ?? "Organization"}</span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[var(--foreground)]">
              {pathname.startsWith("/forms")
                ? "Forms"
                : pathname === "/team"
                  ? "Team"
                  : pathname.startsWith("/attendees")
                    ? "Attendees"
                    : pathname.startsWith("/check-in")
                      ? "Check-in"
                      : pathname.startsWith("/communications")
                        ? "Communication"
                        : pathname.startsWith("/analytics")
                          ? "Analytics"
                          : pathname.startsWith("/templates")
                            ? "Templates"
                            : pathname.startsWith("/privacy")
                              ? "Privacy"
                              : "Overview"}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <ThemeToggle />
            <div className="hidden items-center gap-2 text-right sm:flex md:hidden lg:flex">
              <div>
                <p className="max-w-40 truncate text-sm font-semibold">
                  {user.name ?? "Event organizer"}
                </p>
                <p className="max-w-40 truncate text-xs text-[var(--muted)]">
                  {user.email}
                </p>
              </div>
            </div>
            <span className="flex size-9 items-center justify-center rounded-full bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
              {initial}
            </span>
            <form action={signOutAction} className="md:hidden">
              <button
                type="submit"
                className="rounded-lg border px-2.5 py-2 text-xs font-medium text-[var(--muted)]"
              >
                Sign out
              </button>
            </form>
            <Settings2
              className="hidden text-[var(--muted)]"
              size={17}
              aria-hidden="true"
            />
          </div>
        </header>
        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
