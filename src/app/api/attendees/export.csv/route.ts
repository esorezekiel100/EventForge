import { NextRequest, NextResponse } from "next/server";
import { listAttendeeRegistrations } from "@/server/attendee-service";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const organization = searchParams.get("organization");
  if (!organization) return NextResponse.json({ error: "Organization required" }, { status: 400 });

  const registrations = await listAttendeeRegistrations({
    organizationId: organization,
    eventId: searchParams.get("event") || undefined,
    status: searchParams.get("status") || undefined,
    search: searchParams.get("search") || undefined,
  });

  const rows = [["Name", "Email", "Event", "Ticket", "Quantity", "Status", "Checked In"]];
  registrations.forEach((registration) => {
    if (registration.attendees.length === 0) {
      rows.push(["", "", registration.event.title, registration.ticketType?.name ?? "Registration", String(registration.quantity), registration.status, "No"]);
      return;
    }
    registration.attendees.forEach((attendee) => {
      rows.push([
        [attendee.firstName, attendee.lastName].filter(Boolean).join(" "),
        attendee.email ?? "",
        registration.event.title,
        registration.ticketType?.name ?? "Registration",
        String(registration.quantity),
        registration.status,
        attendee.checkIns.length ? "Yes" : "No",
      ]);
    });
  });

  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const safe =
            /^[=+\-@]/.test(value) ? `'${value}` : value;
          return `"${safe.replaceAll('"', '""')}"`;
        })
        .join(","),
    )
    .join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="eventforge-attendees.csv"',
    },
  });
}
