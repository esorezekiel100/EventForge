import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashApiKey } from "@/features/email/service";

export async function GET(request: NextRequest) {
  const key = request.headers.get("x-api-key");
  if (!key) return NextResponse.json({ error: "API key required" }, { status: 401 });

  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash: hashApiKey(key) },
    include: { organization: { select: { id: true } } },
  });
  if (!apiKey || apiKey.revokedAt || (apiKey.expiresAt && apiKey.expiresAt < new Date())) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  await prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  });

  const eventId = request.nextUrl.searchParams.get("eventId");
  const registrations = await prisma.registration.findMany({
    where: {
      deletedAt: null,
      event: {
        organizationId: apiKey.organizationId,
        deletedAt: null,
        ...(eventId ? { id: eventId } : {}),
      },
    },
    include: {
      attendees: { where: { deletedAt: null }, select: { id: true, firstName: true, lastName: true, email: true } },
      ticketType: { select: { name: true } },
      event: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  return NextResponse.json({
    data: registrations.map((registration) => ({
      id: registration.id,
      event: registration.event,
      status: registration.status,
      quantity: registration.quantity,
      ticket: registration.ticketType?.name ?? null,
      totalAmount: Number(registration.totalAmount),
      currency: registration.currency,
      attendees: registration.attendees,
      createdAt: registration.createdAt,
    })),
  });
}
