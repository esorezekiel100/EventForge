import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { WorkspaceShell } from "@/components/workspace-shell";
import { listOrganizationsForUser } from "@/server/organization-service";

export default async function WorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const memberships = await listOrganizationsForUser(session.user.id);

  return (
    <WorkspaceShell
      user={{ name: session.user.name, email: session.user.email }}
      organizations={memberships.map(({ organization }) => ({
        id: organization.id,
        name: organization.name,
      }))}
    >
      {children}
    </WorkspaceShell>
  );
}
