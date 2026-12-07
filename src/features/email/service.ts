import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

export type EmailMessage = {
  from: string;
  to: string[];
  subject: string;
  html: string;
};

export async function sendEmailBatch(
  messages: EmailMessage[],
  send: (message: EmailMessage) => Promise<{ ok: boolean }>,
) {
  let sent = 0;
  let failed = 0;
  for (const message of messages) {
    try {
      if ((await send(message)).ok) sent += 1;
      else failed += 1;
    } catch {
      failed += 1;
    }
  }
  return { sent, failed };
}

export interface SmsAdapter {
  send(phone: string, message: string): Promise<boolean>;
}

export class ConsoleSmsAdapter implements SmsAdapter {
  async send(phone: string, message: string) {
    if (!env.NODE_ENV || env.NODE_ENV === "test") {
      void phone;
      void message;
    }
    return true;
  }
}

export function formatCalendarInvite(input: {
  title: string;
  description?: string | null;
  location?: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  uid: string;
}) {
  const startsAt = input.startsAt ?? new Date();
  const endsAt = input.endsAt ?? new Date(startsAt.getTime() + 60 * 60 * 1000);
  const stamp = (date: Date) =>
    date
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
  const escape = (value: string) =>
    value
      .replaceAll("\\", "\\\\")
      .replaceAll("\n", "\\n")
      .replaceAll(",", "\\,")
      .replaceAll(";", "\\;");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EventForge//Event Registration//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escape(input.uid)}@eventforge.local`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(startsAt)}`,
    `DTEND:${stamp(endsAt)}`,
    `SUMMARY:${escape(input.title)}`,
    input.description ? `DESCRIPTION:${escape(input.description)}` : undefined,
    input.location ? `LOCATION:${escape(input.location)}` : undefined,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}

export function signWebhookPayload(secret: string, payload: string) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function generateApiKey() {
  return `ef_${randomBytes(24).toString("hex")}`;
}

export function hashApiKey(key: string) {
  return createHmac("sha256", "eventforge-api-key").update(key).digest("hex");
}
