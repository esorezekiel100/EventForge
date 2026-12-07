import type { Metadata } from "next";
import { auth } from "@/auth";
import {
  listOrganizationEvents,
  listAttendeeRegistrations,
} from "@/server/attendee-service";
import { listOrganizationsForUser } from "@/server/organization-service";
import { CheckInWorkspace } from "@/components/check-in-workspace";
import { OrganizationRequired } from "@/components/organization-required";
import { hasPermission } from "@/lib/authorization";

export const metadata: Metadata = { title: "Check-in" };

export default async function CheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ organization?: string; event?: string }>;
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
  if (!organization) return <OrganizationRequired section="check-in" />;
  const events = await listOrganizationEvents(organization.id);
  const eventId =
    params.event && events.some((event) => event.id === params.event)
      ? params.event
      : events[0]?.id;
  const registrations = eventId
    ? await listAttendeeRegistrations({
        organizationId: organization.id,
        eventId,
      })
    : [];

  return (
    <CheckInWorkspace
      organizationId={organization.id}
      events={events}
      eventId={eventId}
      registrations={registrations}
      canCheckIn={hasPermission(currentMembership.role, "checkin:write")}
    />
  );
}
