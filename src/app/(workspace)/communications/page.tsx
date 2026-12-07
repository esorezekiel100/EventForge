import type { Metadata } from "next";
import { auth } from "@/auth";
import { listOrganizationsForUser } from "@/server/organization-service";
import { listCommunications } from "@/server/communication-service";
import { CommunicationsWorkspace } from "@/components/communications-workspace";
import { OrganizationRequired } from "@/components/organization-required";

export const metadata: Metadata = { title: "Communication" };

export default async function CommunicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ organization?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const memberships = await listOrganizationsForUser(session.user.id);
  const { organization: organizationId } = await searchParams;
  const organization =
    memberships.find(({ organization }) => organization.id === organizationId)
      ?.organization ?? memberships[0]?.organization;
  if (!organization) return <OrganizationRequired section="communications" />;
  const communications = await listCommunications(organization.id);
  return (
    <CommunicationsWorkspace
      organizationId={organization.id}
      templates={communications.templates}
      webhooks={communications.webhooks}
      apiKeys={communications.apiKeys}
      events={communications.events}
    />
  );
}
