import "server-only";
import { RegistrationStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/auth";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { requireOrganizationPermission } from "@/server/organization-service";

const listSchema = z.object({
  organizationId: z.string().cuid(),
  eventId: z.string().cuid().optional(),
  status: z.nativeEnum(RegistrationStatus).optional(),
  search: z.string().trim().max(100).optional(),
});

export async function listAttendeeRegistrations(input: unknown) {
  const parsed = listSchema.parse(input);
  await requireOrganizationPermission(parsed.organizationId, "events:read");
  const search = parsed.search;

  return prisma.registration.findMany({
    where: {
      deletedAt: null,
      event: {
        organizationId: parsed.organizationId,
        deletedAt: null,
        ...(parsed.eventId ? { id: parsed.eventId } : {}),
      },
      ...(parsed.status ? { status: parsed.status } : {}),
      ...(search
        ? {
            OR: [
              { resumeToken: { contains: search, mode: Prisma.QueryMode.insensitive } },
              { attendees: { some: { firstName: { contains: search, mode: Prisma.QueryMode.insensitive } } } },
              { attendees: { some: { lastName: { contains: search, mode: Prisma.QueryMode.insensitive } } } },
              { attendees: { some: { email: { contains: search, mode: Prisma.QueryMode.insensitive } } } },
            ],
          }
        : {}),
    },
    include: {
      event: { select: { id: true, title: true, slug: true } },
      ticketType: { select: { id: true, name: true } },
      attendees: {
        where: { deletedAt: null },
        include: { checkIns: { select: { id: true, checkedInAt: true, method: true } } },
      },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function listOrganizationEvents(organizationId: string) {
  await requireOrganizationPermission(organizationId, "events:read");
  return prisma.event.findMany({
    where: { organizationId, deletedAt: null },
    select: { id: true, title: true, slug: true, status: true },
    orderBy: { updatedAt: "desc" },
  });
}

export async function checkInAttendee(input: unknown) {
  const parsed = z.object({
    organizationId: z.string().cuid(),
    attendeeId: z.string().cuid(),
    eventId: z.string().cuid(),
    method: z.enum(["QR", "MANUAL"]).default("MANUAL"),
  }).parse(input);
  const access = await requireOrganizationPermission(parsed.organizationId, "checkin:write");

  return prisma.$transaction(async (transaction) => {
    const attendee = await transaction.attendee.findFirst({
      where: {
        id: parsed.attendeeId,
        deletedAt: null,
        registration: {
          eventId: parsed.eventId,
          event: { organizationId: parsed.organizationId, deletedAt: null },
        },
      },
    });
    if (!attendee) throw new Error("Attendee not found.");

    return transaction.checkIn.upsert({
      where: {
        eventId_attendeeId: {
          eventId: parsed.eventId,
          attendeeId: parsed.attendeeId,
        },
      },
      update: {
        method: parsed.method,
        checkedInById: access.userId,
      },
      create: {
        eventId: parsed.eventId,
        attendeeId: parsed.attendeeId,
        checkedInById: access.userId,
        method: parsed.method,
      },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function undoCheckIn(input: unknown) {
  const parsed = z.object({
    organizationId: z.string().cuid(),
    attendeeId: z.string().cuid(),
    eventId: z.string().cuid(),
  }).parse(input);
  await requireOrganizationPermission(parsed.organizationId, "checkin:write");

  await prisma.checkIn.deleteMany({
    where: {
      attendeeId: parsed.attendeeId,
      eventId: parsed.eventId,
    },
  });
}

export async function resendAttendeeTicket(input: unknown) {
  const parsed = z.object({
    organizationId: z.string().cuid(),
    attendeeId: z.string().cuid(),
  }).parse(input);
  await requireOrganizationPermission(parsed.organizationId, "events:write");

  const attendee = await prisma.attendee.findFirst({
    where: {
      id: parsed.attendeeId,
      deletedAt: null,
      registration: {
        event: { organizationId: parsed.organizationId, deletedAt: null },
      },
    },
    select: {
      email: true,
      registration: {
        select: {
          id: true,
          event: { select: { title: true, slug: true } },
        },
      },
    },
  });
  if (!attendee?.email) throw new Error("This attendee does not have an email address.");

  const session = await auth();
  if (!session?.user?.id) throw new Error("You must be signed in.");

  if (env.RESEND_API_KEY) {
    const ticketUrl = `${env.AUTH_URL.replace(/\/$/, "")}/api/attendees/${parsed.attendeeId}/ticket`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [attendee.email],
        subject: `Your ticket for ${attendee.registration.event.title}`,
        html: `<p>Your ticket is ready.</p><p><a href="${ticketUrl}">Open your ticket</a></p>`,
      }),
    });
    if (!response.ok) throw new Error("The ticket email could not be sent.");
  }

  return { email: attendee.email, eventTitle: attendee.registration.event.title };
}
