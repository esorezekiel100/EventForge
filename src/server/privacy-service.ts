import "server-only";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function exportPersonalData() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("You must be signed in.");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id, deletedAt: null },
    include: {
      memberships: {
        include: { organization: { select: { id: true, name: true, slug: true } } },
      },
      registrations: {
        include: {
          event: { select: { id: true, title: true, slug: true } },
          attendees: true,
          answers: true,
        },
      },
      createdEvents: {
        select: { id: true, title: true, slug: true, createdAt: true },
      },
      apiKeys: {
        select: { id: true, name: true, createdAt: true, lastUsedAt: true, revokedAt: true },
      },
      auditLogs: {
        select: { id: true, action: true, resourceType: true, resourceId: true, createdAt: true },
      },
    },
  });
  if (!user) throw new Error("Account not found.");

  return {
    exportedAt: new Date().toISOString(),
    profile: {
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      createdAt: user.createdAt,
    },
    memberships: user.memberships,
    registrations: user.registrations,
    createdEvents: user.createdEvents,
    apiKeys: user.apiKeys,
    auditLogs: user.auditLogs,
  };
}

export async function deletePersonalData() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("You must be signed in.");

  await prisma.$transaction(async (transaction) => {
    const attendeeIds = await transaction.attendee.findMany({
      where: { registration: { userId: session.user!.id } },
      select: { id: true },
    });
    if (attendeeIds.length > 0) {
      await transaction.attendee.updateMany({
        where: { id: { in: attendeeIds.map((item) => item.id) } },
        data: {
          firstName: "Deleted",
          lastName: "User",
          email: null,
          phone: null,
          deletedAt: new Date(),
        },
      });
    }
    await transaction.registration.updateMany({
      where: { userId: session.user!.id },
      data: { userId: null, deletedAt: new Date() },
    });
    await transaction.membership.deleteMany({ where: { userId: session.user!.id } });
    await transaction.account.deleteMany({ where: { userId: session.user!.id } });
    await transaction.session.deleteMany({ where: { userId: session.user!.id } });
    await transaction.user.update({
      where: { id: session.user!.id },
      data: {
        name: "Deleted User",
        email: `deleted-${session.user!.id}@deleted.eventforge.local`,
        image: null,
        passwordHash: null,
        deletedAt: new Date(),
      },
    });
  });
}
