import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { requireOrganizationPermission } from "@/server/organization-service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ attendeeId: string }> },
) {
  const { attendeeId } = await params;
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const attendee = await prisma.attendee.findFirst({
    where: { id: attendeeId, deletedAt: null },
    include: {
      registration: {
        include: {
          event: { select: { id: true, title: true, slug: true, organizationId: true } },
          ticketType: { select: { name: true } },
        },
      },
    },
  });
  if (!attendee) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  await requireOrganizationPermission(
    attendee.registration.event.organizationId,
    "events:read",
  );

  const qrPayload = JSON.stringify({
    eventId: attendee.registration.event.id,
    registrationId: attendee.registrationId,
    attendeeId: attendee.id,
  });
  const qr = await QRCode.toBuffer(qrPayload, {
    type: "png",
    width: 320,
    margin: 2,
    errorCorrectionLevel: "M",
  });
  return new NextResponse(new Uint8Array(qr), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": 'inline; filename="event-ticket.png"',
      "Cache-Control": "private, max-age=300",
    },
  });
}
