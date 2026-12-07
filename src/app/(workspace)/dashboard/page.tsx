import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  Lightbulb,
  UsersRound,
} from "lucide-react";
import { auth } from "@/auth";
import { DeleteEventButton } from "@/components/delete-event-button";
import { CreateOrganizationForm } from "@/components/organization-forms";
import { hasPermission } from "@/lib/authorization";
import { listEventsForOrganization } from "@/server/event-service";
import { listOrganizationsForUser } from "@/server/organization-service";

export const metadata: Metadata = { title: "Overview" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ organization?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const memberships = await listOrganizationsForUser(session.user.id);
  const { organization: requestedOrganizationId } = await searchParams;
  const activeOrganization =
    memberships.find(
      ({ organization }) => organization.id === requestedOrganizationId,
    )?.organization ?? memberships[0]?.organization;
  const activeMembership =
    memberships.find(
      ({ organization }) => organization.id === activeOrganization?.id,
    ) ?? memberships[0];
  const events = activeOrganization
    ? await listEventsForOrganization(activeOrganization.id)
    : [];
  const canManageEvents = activeMembership
    ? hasPermission(activeMembership.role, "events:write")
    : false;

  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm font-semibold text-[var(--accent)]">
          {activeOrganization?.name.toUpperCase() ?? "YOUR WORKSPACE"}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          Good things happen when events come together.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted)]">
          Set up your organization and bring your event team into one calm,
          organized place.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          icon={CalendarDays}
          label="Events"
          value={activeOrganization?._count.events ?? 0}
          detail="In this organization"
        />
        <MetricCard
          icon={UsersRound}
          label="Team members"
          value={activeOrganization?._count.memberships ?? 0}
          detail="In this organization"
        />
        <div className="rounded-2xl border bg-[var(--surface)] p-5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Lightbulb size={19} aria-hidden="true" />
          </div>
          <p className="mt-5 text-sm font-medium text-[var(--muted)]">
            Your next event starts here
          </p>
          <p className="mt-2 text-sm leading-6">
            Create a workspace for your organization, then invite your team.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border bg-[var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-semibold">Your events</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Events in {activeOrganization?.name ?? "your workspace"}.
            </p>
          </div>
          <span className="rounded-full bg-[var(--background)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
            {events.length} {events.length === 1 ? "event" : "events"}
          </span>
        </div>
        {events.length > 0 ? (
          <ul className="divide-y">
            {events.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{event.title}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {event.startsAt
                      ? event.startsAt.toLocaleDateString()
                      : "Date not set"}{" "}
                    · {event.status.toLowerCase()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {event.forms[0] && (
                    <Link
                      href={`/forms/${event.forms[0].id}/edit`}
                      className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-medium transition hover:bg-[var(--background)]"
                    >
                      Open form
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  )}
                  {canManageEvents && (
                    <DeleteEventButton
                      eventId={event.id}
                      eventTitle={event.title}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-[var(--muted)] sm:px-6">
            No active events yet. Create a form to start an event.
          </p>
        )}
      </section>

      <section className="rounded-2xl border bg-[var(--surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-semibold">Your organizations</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Workspaces you belong to and their teams.
            </p>
          </div>
          <span className="rounded-full bg-[var(--background)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
            {memberships.length}{" "}
            {memberships.length === 1 ? "workspace" : "workspaces"}
          </span>
        </div>
        {memberships.length > 0 && (
          <ul className="divide-y">
            {memberships.map(({ organization, role }) => (
              <li
                key={organization.id}
                className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
              >
                <div>
                  <p className="font-semibold">{organization.name}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {organization._count.events} events ·{" "}
                    {organization._count.memberships} members ·{" "}
                    {role.toLowerCase()}
                  </p>
                </div>
                <a
                  href={`/team?organization=${organization.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-medium transition hover:bg-[var(--background)]"
                >
                  Manage team <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        )}
        {memberships.length === 0 && (
          <div className="px-5 py-8 text-center sm:px-6">
            <p className="font-semibold">Create your first organization</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Your events and collaborators will live in this workspace.
            </p>
          </div>
        )}
        <div className="border-t p-5 sm:px-6">
          <CreateOrganizationForm />
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border bg-[var(--surface)] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[var(--muted)]">{label}</p>
        <Icon size={18} className="text-[var(--accent)]" aria-hidden="true" />
      </div>
      <p className="mt-4 text-3xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-[var(--muted)]">{detail}</p>
    </div>
  );
}
