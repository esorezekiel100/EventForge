import "server-only";
import { RegistrationStatus, PaymentStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireOrganizationPermission } from "@/server/organization-service";

export async function getEventAnalytics(input: unknown) {
  const parsed = z
    .object({
      organizationId: z.string().cuid(),
      eventId: z.string().cuid(),
    })
    .parse(input);
  await requireOrganizationPermission(parsed.organizationId, "events:read");

  const [event, views] = await Promise.all([
    prisma.event.findFirst({
      where: {
        id: parsed.eventId,
        organizationId: parsed.organizationId,
        deletedAt: null,
      },
      select: {
        id: true,
        title: true,
        forms: {
          where: { deletedAt: null },
          select: { publishedVersion: { select: { schema: true } } },
        },
        registrations: {
          where: { deletedAt: null },
          select: {
            status: true,
            createdAt: true,
            payments: { select: { amount: true, status: true } },
            answers: { select: { questionKey: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    prisma.formView.count({
      where: { form: { eventId: parsed.eventId, deletedAt: null } },
    }),
  ]);
  if (!event) throw new Error("Event not found.");

  const starts = event.registrations.length;
  let completions = 0;
  let revenue = 0;
  const dayMap = new Map<
    string,
    { date: string; registrations: number; revenue: number }
  >();
  const answeredByQuestion = new Map<string, number>();

  event.registrations.forEach((registration) => {
    if (
      registration.status === RegistrationStatus.CONFIRMED ||
      registration.status === RegistrationStatus.REFUNDED
    ) {
      completions += 1;
    }

    const registrationRevenue = registration.payments.reduce(
      (sum, payment) =>
        payment.status === PaymentStatus.SUCCEEDED
          ? sum + Number(payment.amount)
          : sum,
      0,
    );
    revenue += registrationRevenue;

    const date = registration.createdAt.toISOString().slice(0, 10);
    const current = dayMap.get(date) ?? { date, registrations: 0, revenue: 0 };
    current.registrations += 1;
    current.revenue += registrationRevenue;
    dayMap.set(date, current);

    for (const questionKey of new Set(
      registration.answers.map((answer) => answer.questionKey),
    )) {
      answeredByQuestion.set(
        questionKey,
        (answeredByQuestion.get(questionKey) ?? 0) + 1,
      );
    }
  });

  const publishedSchema = event.forms
    .map((form) => form.publishedVersion?.schema)
    .find((schema) => schema);
  const fields = publishedSchema
    ? (publishedSchema as Prisma.JsonObject).fields
    : undefined;
  const fieldRows: Array<{ field: string; answered: number; dropoff: number }> =
    [];
  if (Array.isArray(fields)) {
    fields.forEach((field) => {
      if (!field || typeof field !== "object") return;
      const record = field as Prisma.JsonObject;
      if (record.type === "section_header") return;
      const id = String(record.id ?? "");
      const label = String(record.label ?? id);
      const answered = answeredByQuestion.get(id) ?? 0;
      fieldRows.push({
        field: label,
        answered,
        dropoff: starts === 0 ? 0 : Math.round((1 - answered / starts) * 100),
      });
    });
  }

  return {
    event: { id: event.id, title: event.title },
    metrics: {
      views,
      starts,
      completions,
      conversion: starts === 0 ? 0 : Math.round((completions / starts) * 100),
      revenue,
    },
    registrationsOverTime: [...dayMap.values()].sort((a, b) =>
      a.date.localeCompare(b.date),
    ),
    fieldDropoff: fieldRows,
  };
}
