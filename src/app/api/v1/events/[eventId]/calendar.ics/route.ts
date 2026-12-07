import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashApiKey } from "@/features/email/service";
import { formatCalendarInvite } from "@/features/email/service";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> },
) {
  const key = request.headers.get("x-api-key");
  if (!key) return NextResponse.json({ error: "API key required" }, { status: 401 });
  const apiKey = await prisma.apiKey.findUnique({ where: { keyHash: hashApiKey(key) } });
  if (!apiKey || apiKey.revokedAt || (apiKey.expiresAt && apiKey.expiresAt < new Date())) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }
  const { eventId } = await params;
  const event = await prisma.event.findFirst({
    where: { id: eventId, organizationId: apiKey.organizationId, deletedAt: null },
  });
  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

  const content = formatCalendarInvite({
    title: event.title,
    description: event.description,
    location: event.venue,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    uid: event.id,
  });
  return new NextResponse(content, { headers: { "Content-Type": "text/calendar; charset=utf-8" } });
}
