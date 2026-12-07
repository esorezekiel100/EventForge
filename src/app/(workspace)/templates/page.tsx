import type { Metadata } from "next";
import { auth } from "@/auth";
import { listOrganizationsForUser } from "@/server/organization-service";
import { TemplateGallery } from "@/components/template-gallery";
import { OrganizationRequired } from "@/components/organization-required";

export const metadata: Metadata = { title: "Templates" };

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ organization?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const memberships = await listOrganizationsForUser(session.user.id);
  const params = await searchParams;
  const organization =
    memberships.find(
      ({ organization }) => organization.id === params.organization,
    )?.organization ?? memberships[0]?.organization;
  if (!organization) return <OrganizationRequired section="templates" />;
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[var(--accent)]">
          {organization.name}
        </p>
        <h1 className="mt-2 text-3xl font-bold">Form templates</h1>
      </div>
      <TemplateGallery organizationId={organization.id} />
    </div>
  );
}
