import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { escapeHtml } from "@/lib/security";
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
          event: { select: { title: true, organizationId: true } },
          ticketType: { select: { name: true } },
        },
      },
    },
  });
  if (!attendee) return NextResponse.json({ error: "Attendee not found" }, { status: 404 });
  await requireOrganizationPermission(
    attendee.registration.event.organizationId,
    "events:read",
  );
  const name = [attendee.firstName, attendee.lastName].filter(Boolean).join(" ") || "Attendee";
  const html = `<!doctype html><html><head><title>${escapeHtml(name)} badge</title><style>@media print{body{margin:0}}body{font-family:Arial,sans-serif}article{width:4in;height:3in;border:2px solid #17212b;border-radius:.25in;box-sizing:border-box;margin:.25in auto;padding:.35in;text-align:center}h1{font-size:28px;margin:1rem 0}.ticket{font-size:14px;text-transform:uppercase;color:#64748b}</style></head><body><article><p class="ticket">${escapeHtml(attendee.registration.ticketType?.name ?? "Registration")}</p><h1>${escapeHtml(name)}</h1><p>${escapeHtml(attendee.registration.event.title)}</p></article><script>window.print()</script></body></html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
