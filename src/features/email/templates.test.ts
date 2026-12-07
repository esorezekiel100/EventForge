import { describe, expect, it } from "vitest";
import {
  formatCalendarInvite,
  sendEmailBatch,
  signWebhookPayload,
  safeEqual,
} from "@/features/email/service";
import { renderEmailTemplate } from "@/features/email/templates";

describe("communication helpers", () => {
  it("renders supported template variables", () => {
    expect(
      renderEmailTemplate("Hello {{name}} for {{event}}: {{ticket}}", {
        name: "Ada",
        event: "Summit",
        ticket: "VIP",
      }),
    ).toBe("Hello Ada for Summit: VIP");
  });

  it("creates HMAC signatures consistently", () => {
    const signature = signWebhookPayload("secret", '{"ok":true}');
    expect(signature).toHaveLength(64);
    expect(safeEqual(signature, signature)).toBe(true);
    expect(safeEqual(signature, "different")).toBe(false);
  });

  it("formats a standards-shaped calendar invite", () => {
    const ics = formatCalendarInvite({
      title: "Product Summit",
      description: "Annual event",
      location: "Pier 27",
      startsAt: new Date("2027-05-20T13:00:00.000Z"),
      endsAt: new Date("2027-05-20T22:00:00.000Z"),
      uid: "event-123",
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:Product Summit");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("reports unsuccessful and unreachable recipients without stopping the batch", async () => {
    const result = await sendEmailBatch(
      [
        {
          from: "events@example.com",
          to: ["one@example.com"],
          subject: "One",
          html: "One",
        },
        {
          from: "events@example.com",
          to: ["two@example.com"],
          subject: "Two",
          html: "Two",
        },
        {
          from: "events@example.com",
          to: ["three@example.com"],
          subject: "Three",
          html: "Three",
        },
      ],
      async (message) => {
        if (message.to[0] === "two@example.com") return { ok: false };
        if (message.to[0] === "three@example.com")
          throw new Error("Network unavailable");
        return { ok: true };
      },
    );

    expect(result).toEqual({ sent: 1, failed: 2 });
  });
});
