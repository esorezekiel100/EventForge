import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/auth";
import {
  listOrganizationEvents,
  listAttendeeRegistrations,
} from "@/server/attendee-service";
import { listOrganizationsForUser } from "@/server/organization-service";
import { AttendeeTable } from "@/components/attendee-table";
import { OrganizationRequired } from "@/components/organization-required";
import { hasPermission } from "@/lib/authorization";

export const metadata: Metadata = { title: "Attendees" };

export default async function AttendeesPage({
  searchParams,
}: {
  searchParams: Promise<{
    organization?: string;
    event?: string;
    status?: string;
    search?: string;
  }>;
}) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const memberships = await listOrganizationsForUser(session.user.id);
  const params = await searchParams;
  const currentMembership =
    memberships.find(
      ({ organization }) => organization.id === params.organization,
    ) ?? memberships[0];
  const organization = currentMembership?.organization;
  if (!organization) return <OrganizationRequired section="attendees" />;

  const events = await listOrganizationEvents(organization.id);
  const registrations = await listAttendeeRegistrations({
    organizationId: organization.id,
    eventId: params.event,
    status: params.status || undefined,
    search: params.search,
  });

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--accent)]">
            {organization.name}
          </p>
          <h1 className="mt-2 text-3xl font-bold">Attendees</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Search registrations, check people in, and export attendee data.
          </p>
        </div>
        <Link
          href={`/api/attendees/export.csv?organization=${organization.id}${params.event ? `&event=${params.event}` : ""}${params.status ? `&status=${params.status}` : ""}${params.search ? `&search=${encodeURIComponent(params.search)}` : ""}`}
          className="rounded-xl border px-4 py-2.5 text-sm font-semibold"
        >
          Export CSV
        </Link>
      </section>

      {memberships.length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Organizations">
          {memberships.map(({ organization: item }) => (
            <Link
              key={item.id}
              href={`/attendees?organization=${item.id}`}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                item.id === organization.id
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : ""
              }`}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      )}

      <AttendeeTable
        organizationId={organization.id}
        events={events}
        registrations={registrations}
        canCheckIn={hasPermission(currentMembership.role, "checkin:write")}
        canManageAttendees={hasPermission(currentMembership.role, "events:write")}
        initialEvent={params.event ?? ""}
        initialStatus={params.status ?? ""}
        initialSearch={params.search ?? ""}
      />
    </div>
  );
}
