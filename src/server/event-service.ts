import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrganizationPermission } from "@/server/organization-service";

const deleteEventInputSchema = z.object({
  eventId: z.string().cuid(),
});

export async function listEventsForOrganization(organizationId: string) {
  await requireOrganizationPermission(organizationId, "events:read");
  return prisma.event.findMany({
    where: { organizationId, deletedAt: null },
    select: {
      id: true,
      title: true,
      status: true,
      startsAt: true,
      forms: {
        where: { deletedAt: null },
        orderBy: { updatedAt: "desc" },
        take: 1,
        select: { id: true, title: true },
      },
    },
    orderBy: [{ startsAt: "asc" }, { createdAt: "desc" }],
  });
}

export async function deleteEvent(input: unknown) {
  const { eventId } = deleteEventInputSchema.parse(input);
  const event = await prisma.event.findFirst({
    where: { id: eventId, deletedAt: null },
    select: { id: true, organizationId: true },
  });
  if (!event) throw new Error("Event not found.");

  await requireOrganizationPermission(event.organizationId, "events:write");
  await prisma.event.update({
    where: { id: event.id },
    data: { deletedAt: new Date() },
  });

  return { id: event.id };
}
