import { NextRequest, NextResponse } from "next/server";
import { getPublishedForm } from "@/server/public-form-service";
import { formatCalendarInvite } from "@/features/email/service";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const published = await getPublishedForm(slug);
  if (!published) return new NextResponse("Event not found", { status: 404 });

  const content = formatCalendarInvite({
    title: published.event.title,
    description: published.event.description,
    location: published.event.venue,
    startsAt: published.event.startsAt,
    endsAt: published.event.endsAt,
    uid: published.event.id,
  });
  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}.ics"`,
    },
  });
}
