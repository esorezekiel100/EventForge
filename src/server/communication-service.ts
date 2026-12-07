import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { requireOrganizationPermission } from "@/server/organization-service";
import { renderEmailTemplate } from "@/features/email/templates";
import {
  generateApiKey,
  hashApiKey,
  sendEmailBatch,
  signWebhookPayload,
} from "@/features/email/service";

export async function listCommunications(organizationId: string) {
  await requireOrganizationPermission(organizationId, "events:read");
  const [templates, webhooks, apiKeys, events] = await Promise.all([
    prisma.emailTemplate.findMany({
      where: { organizationId, deletedAt: null },
      include: { event: { select: { id: true, title: true } } },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.webhook.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.apiKey.findMany({
      where: { organizationId, revokedAt: null },
      select: {
        id: true,
        name: true,
        lastUsedAt: true,
        expiresAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.event.findMany({
      where: { organizationId, deletedAt: null },
      select: { id: true, title: true },
      orderBy: { updatedAt: "desc" },
    }),
  ]);
  return { templates, webhooks, apiKeys, events };
}

export async function saveEmailTemplate(input: unknown) {
  const parsed = z
    .object({
      organizationId: z.string().cuid(),
      id: z.string().cuid().optional(),
      eventId: z.string().cuid().optional(),
      name: z.string().trim().min(2).max(80),
      subject: z.string().trim().min(2).max(200),
      body: z.string().trim().min(2).max(20000),
    })
    .parse(input);
  await requireOrganizationPermission(parsed.organizationId, "events:write");

  const data = {
    name: parsed.name,
    subject: parsed.subject,
    body: parsed.body,
    eventId: parsed.eventId ?? null,
  };
  if (parsed.id) {
    return prisma.emailTemplate.update({
      where: { id: parsed.id },
      data,
    });
  }
  return prisma.emailTemplate.create({
    data: { organizationId: parsed.organizationId, ...data },
  });
}

export async function sendBulkEmail(input: unknown) {
  const parsed = z
    .object({
      organizationId: z.string().cuid(),
      eventId: z.string().cuid(),
      templateId: z.string().cuid(),
    })
    .parse(input);
  await requireOrganizationPermission(parsed.organizationId, "events:write");
  if (!env.RESEND_API_KEY) throw new Error("Resend is not configured.");

  const [event, template, registrations] = await Promise.all([
    prisma.event.findFirst({
      where: {
        id: parsed.eventId,
        organizationId: parsed.organizationId,
        deletedAt: null,
      },
      select: { id: true, title: true },
    }),
    prisma.emailTemplate.findFirst({
      where: {
        id: parsed.templateId,
        organizationId: parsed.organizationId,
        deletedAt: null,
        OR: [{ eventId: null }, { eventId: parsed.eventId }],
      },
    }),
    prisma.registration.findMany({
      where: {
        eventId: parsed.eventId,
        deletedAt: null,
        attendees: { some: { email: { not: null }, deletedAt: null } },
      },
      include: {
        attendees: {
          where: { deletedAt: null },
          select: { firstName: true, email: true },
        },
        ticketType: { select: { name: true } },
      },
    }),
  ]);
  if (!event || !template) throw new Error("Event or template not found.");

  const messages = registrations.flatMap((registration) =>
    registration.attendees.flatMap((attendee) => {
      if (!attendee.email) return [];
      const name = attendee.firstName ?? attendee.email;
      return [
        {
          from: env.EMAIL_FROM,
          to: [attendee.email],
          subject: renderEmailTemplate(template.subject, {
            name,
            event: event.title,
            ticket: registration.ticketType?.name,
          }),
          html: renderEmailTemplate(template.body, {
            name,
            event: event.title,
            ticket: registration.ticketType?.name,
          }).replaceAll("\n", "<br>"),
        },
      ];
    }),
  );
  return sendEmailBatch(messages, (message) =>
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    }),
  );
}

export async function saveWebhook(input: unknown) {
  const parsed = z
    .object({
      organizationId: z.string().cuid(),
      name: z.string().trim().min(2).max(80),
      url: z.string().url(),
      events: z.array(z.string().trim().min(2).max(80)).min(1).max(30),
    })
    .parse(input);
  await requireOrganizationPermission(parsed.organizationId, "events:write");
  return prisma.webhook.create({
    data: {
      organizationId: parsed.organizationId,
      name: parsed.name,
      url: parsed.url,
      events: parsed.events,
      secret: randomBytes(32).toString("hex"),
    },
  });
}

export async function triggerOutgoingWebhooks(
  organizationId: string,
  eventName: string,
  payload: unknown,
) {
  const webhooks = await prisma.webhook.findMany({
    where: { organizationId, enabled: true, events: { has: eventName } },
  });
  const body = JSON.stringify({
    event: eventName,
    data: payload,
    timestamp: new Date().toISOString(),
  });

  for (const webhook of webhooks) {
    let delivered = false;
    let lastStatus = 0;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await fetch(webhook.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-EventForge-Event": eventName,
            "X-EventForge-Signature": signWebhookPayload(webhook.secret, body),
            "User-Agent": "EventForge-Webhooks/1.0",
          },
          body,
        });
        lastStatus = response.status;
        if (response.ok) {
          delivered = true;
          break;
        }
      } catch {
        lastStatus = 0;
      }
      if (attempt < 2)
        await new Promise((resolve) =>
          setTimeout(resolve, 250 * (attempt + 1)),
        );
    }
    await prisma.auditLog.create({
      data: {
        organizationId,
        action: delivered ? "webhook.delivered" : "webhook.failed",
        resourceType: "webhook",
        resourceId: webhook.id,
        metadata: {
          event: eventName,
          status: lastStatus,
          attempts: delivered ? 1 : 3,
        },
      },
    });
  }
}

export async function createApiKey(input: unknown) {
  const parsed = z
    .object({
      organizationId: z.string().cuid(),
      name: z.string().trim().min(2).max(80),
    })
    .parse(input);
  const access = await requireOrganizationPermission(
    parsed.organizationId,
    "organization:manage",
  );
  const key = generateApiKey();
  const record = await prisma.apiKey.create({
    data: {
      organizationId: parsed.organizationId,
      createdById: access.userId,
      name: parsed.name,
      keyHash: hashApiKey(key),
    },
  });
  return { id: record.id, name: record.name, key };
}

export async function revokeApiKey(input: unknown) {
  const parsed = z
    .object({
      organizationId: z.string().cuid(),
      apiKeyId: z.string().cuid(),
    })
    .parse(input);
  await requireOrganizationPermission(
    parsed.organizationId,
    "organization:manage",
  );
  await prisma.apiKey.updateMany({
    where: {
      id: parsed.apiKeyId,
      organizationId: parsed.organizationId,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
}

export async function sendEventReminders(input: unknown) {
  const parsed = z
    .object({
      organizationId: z.string().cuid(),
      eventId: z.string().cuid(),
    })
    .parse(input);
  await requireOrganizationPermission(parsed.organizationId, "events:write");
  if (!env.RESEND_API_KEY) throw new Error("Resend is not configured.");

  const event = await prisma.event.findFirst({
    where: {
      id: parsed.eventId,
      organizationId: parsed.organizationId,
      deletedAt: null,
    },
  });
  if (!event) throw new Error("Event not found.");

  const registrations = await prisma.registration.findMany({
    where: {
      eventId: parsed.eventId,
      status: "CONFIRMED",
      deletedAt: null,
      attendees: { some: { email: { not: null }, deletedAt: null } },
    },
    include: {
      attendees: {
        where: { deletedAt: null },
        select: { firstName: true, email: true },
      },
    },
  });
  const messages = registrations.flatMap((registration) =>
    registration.attendees.flatMap((attendee) =>
      attendee.email
        ? [
            {
              from: env.EMAIL_FROM,
              to: [attendee.email],
              subject: `Reminder: ${event.title}`,
              html: `<p>Hi ${attendee.firstName ?? "there"}, this is a reminder for ${event.title}.</p>`,
            },
          ]
        : [],
    ),
  );
  return sendEmailBatch(messages, (message) =>
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    }),
  );
}
