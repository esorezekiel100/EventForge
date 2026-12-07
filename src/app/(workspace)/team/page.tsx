import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { AddMemberForm, MemberRoleForm } from "@/components/organization-forms";
import { removeMemberAction } from "@/app/actions/organization-actions";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/authorization";
import { listOrganizationsForUser } from "@/server/organization-service";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ organization?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) return null;
  const { organization: requestedOrganizationId } = await searchParams;
  const memberships = await listOrganizationsForUser(session.user.id);
  const currentMembership =
    memberships.find(
      ({ organization }) => organization.id === requestedOrganizationId,
    ) ?? memberships[0];

  if (!currentMembership) {
    return (
      <section className="rounded-2xl border bg-[var(--surface)] p-8 text-center">
        <h1 className="text-xl font-bold">Start with an organization</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Create an organization from your overview before adding teammates.
        </p>
      </section>
    );
  }

  const canManageTeam = hasPermission(currentMembership.role, "team:manage");
  const members = canManageTeam
    ? await prisma.membership.findMany({
        where: { organizationId: currentMembership.organization.id },
        include: {
          user: { select: { id: true, name: true, email: true, image: true } },
        },
        orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      })
    : [];

  if (
    canManageTeam &&
    !members.some(({ userId }) => userId === session.user.id)
  ) {
    notFound();
  }

  return (
    <div className="space-y-7">
      <section>
        <p className="text-sm font-semibold text-[var(--accent)]">
          ORGANIZATION
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Team</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Manage access to {currentMembership.organization.name}.
        </p>
      </section>

      {memberships.length > 1 && (
        <nav aria-label="Select organization" className="flex flex-wrap gap-2">
          {memberships.map(({ organization }) => (
            <a
              key={organization.id}
              href={`/team?organization=${organization.id}`}
              aria-current={
                organization.id === currentMembership.organization.id
                  ? "page"
                  : undefined
              }
              className={`rounded-full border px-3 py-1.5 text-sm ${organization.id === currentMembership.organization.id ? "border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]" : "text-[var(--muted)] hover:text-[var(--foreground)]"}`}
            >
              {organization.name}
            </a>
          ))}
        </nav>
      )}

      {!canManageTeam ? (
        <div className="rounded-2xl border bg-[var(--surface)] p-6">
          <h2 className="font-semibold">Team management is restricted</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Your role is {currentMembership.role.toLowerCase()}. Ask an
            organization owner to make team changes.
          </p>
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <div>
              <h2 className="font-semibold">Add a teammate</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                They must already have an EventForge account. Choose the access
                level they need.
              </p>
            </div>
            <AddMemberForm organizationId={currentMembership.organization.id} />
          </section>
          <section className="overflow-hidden rounded-2xl border bg-[var(--surface)]">
            <div className="flex items-center justify-between border-b px-5 py-4 sm:px-6">
              <div>
                <h2 className="font-semibold">Members</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  People with access to this organization.
                </p>
              </div>
              <span className="rounded-full bg-[var(--background)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
                {members.length}
              </span>
            </div>
            <ul className="divide-y">
              {members.map(({ id, role, user, userId }) => (
                <li
                  key={id}
                  className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-sm font-bold text-[var(--accent)]">
                      {(user.name?.[0] ?? user.email[0]).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {user.name ?? "Event organizer"}
                        {userId === session.user.id && (
                          <span className="ml-2 text-xs font-normal text-[var(--muted)]">
                            You
                          </span>
                        )}
                      </p>
                      <p className="truncate text-sm text-[var(--muted)]">
                        {user.email}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <MemberRoleForm
                      organizationId={currentMembership.organization.id}
                      membershipId={id}
                      role={role}
                    />
                    {userId !== session.user.id && (
                      <form action={removeMemberAction}>
                        <input
                          type="hidden"
                          name="organizationId"
                          value={currentMembership.organization.id}
                        />
                        <input type="hidden" name="membershipId" value={id} />
                        <button className="rounded-lg border px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950">
                          Remove
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
