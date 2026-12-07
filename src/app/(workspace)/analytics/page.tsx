import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/auth";
import { listOrganizationEvents } from "@/server/attendee-service";
import { listOrganizationsForUser } from "@/server/organization-service";
import { getEventAnalytics } from "@/server/analytics-service";
import { AnalyticsDashboard } from "@/components/analytics-dashboard";
import { OrganizationRequired } from "@/components/organization-required";

export const metadata: Metadata = { title: "Analytics" };

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ organization?: string; event?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const memberships = await listOrganizationsForUser(session.user.id);
  const params = await searchParams;
  const organization =
    memberships.find(
      ({ organization }) => organization.id === params.organization,
    )?.organization ?? memberships[0]?.organization;
  if (!organization) return <OrganizationRequired section="analytics" />;
  const events = await listOrganizationEvents(organization.id);
  const eventId =
    params.event && events.some((event) => event.id === params.event)
      ? params.event
      : events[0]?.id;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[var(--accent)]">
          {organization.name}
        </p>
        <h1 className="mt-2 text-3xl font-bold">Analytics</h1>
      </div>
      {events.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-12 text-center">
          <p className="text-sm text-[var(--muted)]">
            Create an event and publish its registration form to see analytics.
          </p>
          <Link
            href={`/forms?organization=${organization.id}`}
            className="mt-4 inline-flex rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Create a form
          </Link>
        </div>
      ) : (
        <>
          <nav className="flex gap-2 overflow-x-auto">
            {events.map((event) => (
              <Link
                key={event.id}
                href={`/analytics?organization=${organization.id}&event=${event.id}`}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  event.id === eventId
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : ""
                }`}
              >
                {event.title}
              </Link>
            ))}
          </nav>
          {eventId && (
            <AnalyticsDashboard
              data={await getEventAnalytics({
                organizationId: organization.id,
                eventId,
              })}
            />
          )}
        </>
      )}
    </div>
  );
}
