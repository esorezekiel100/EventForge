import "server-only";
import { randomUUID } from "node:crypto";
import {
  FormStatus,
  RegistrationStatus,
  WaitlistStatus,
  PaymentStatus,
  Prisma,
} from "@prisma/client";
import { z } from "zod";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import {
  createFormResponseSchema,
  formDefinitionSchema,
} from "@/features/forms/schema";
import {
  NonePaymentProvider,
  PaystackPaymentProvider,
  StripePaymentProvider,
} from "@/features/payments/adapters";
import { enqueueSpreadsheetJobs } from "@/server/spreadsheet-queue";

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function getPublishedForm(slug: string) {
  const event = await prisma.event.findFirst({
    where: {
      slug,
      deletedAt: null,
      forms: {
        some: {
          status: FormStatus.PUBLISHED,
          deletedAt: null,
          publishedVersionId: { not: null },
        },
      },
    },
    select: {
      id: true,
      slug: true,
      organizationId: true,
      title: true,
      description: true,
      startsAt: true,
      endsAt: true,
      venue: true,
      timezone: true,
      ticketTypes: {
        where: { deletedAt: null },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          price: true,
          currency: true,
          capacity: true,
          salesStartAt: true,
          salesEndAt: true,
        },
      },
      sessions: {
        orderBy: { startsAt: "asc" },
        select: {
          id: true,
          title: true,
          startsAt: true,
          endsAt: true,
          capacity: true,
        },
      },
      forms: {
        where: {
          status: FormStatus.PUBLISHED,
          deletedAt: null,
        },
        orderBy: { updatedAt: "desc" },
        take: 1,
        select: {
          id: true,
          title: true,
          publishedVersion: {
            select: { id: true, version: true, schema: true },
          },
        },
      },
    },
  });

  if (!event?.forms[0]?.publishedVersion) return null;
  const form = event.forms[0];
  const publishedVersion = event.forms[0].publishedVersion;
  return {
    event,
    form: {
      id: form.id,
      title: form.title,
      version: publishedVersion.version,
      versionId: publishedVersion.id,
      schema: formDefinitionSchema.parse(publishedVersion.schema),
    },
  };
}

export async function recordPublishedFormView(formId: string) {
  await prisma.formView.create({ data: { formId } });
}

export async function getPublishedFormForResume(resumeToken: string) {
  const registration = await prisma.registration.findUnique({
    where: { resumeToken, deletedAt: null },
    include: {
      event: {
        select: { slug: true },
      },
      answers: true,
    },
  });
  if (!registration) return null;

  const published = await getPublishedForm(registration.event.slug);
  if (!published) return null;
  const answers = Object.fromEntries(
    registration.answers.map((answer) => [answer.questionKey, answer.value]),
  );
  return { published, answers };
}

const submissionSchema = z.object({
  slug: z.string().trim().min(1).max(100),
  resumeToken: z.string().trim().min(1).max(100).optional(),
  honeypot: z.string().max(200).optional(),
  answers: z.record(z.string(), z.unknown()),
  quantity: z.number().int().min(1).max(20).default(1),
  ticketTypeId: z.string().cuid().optional(),
  promoCode: z.string().trim().max(50).optional(),
  sessionIds: z.array(z.string().cuid()).max(50).default([]),
  paymentProvider: z.enum(["stripe", "paystack"]).optional(),
});

export async function submitPublicForm(input: unknown) {
  const parsed = submissionSchema.parse(input);
  if (parsed.honeypot?.trim())
    throw new Error("Your submission could not be accepted.");

  const published = await getPublishedForm(parsed.slug);
  if (!published) throw new Error("This form is not currently published.");

  const responseSchema = createFormResponseSchema(published.form.schema);
  const answers = responseSchema.parse(parsed.answers);

  return prisma.$transaction(
    async (transaction) => {
      const ticket = parsed.ticketTypeId
        ? published.event.ticketTypes.find(
            (item) => item.id === parsed.ticketTypeId,
          )
        : null;
      let promo = null;
      if (parsed.promoCode) {
        promo = await transaction.promoCode.findFirst({
          where: {
            eventId: published.event.id,
            code: parsed.promoCode,
            OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }],
            AND: [
              {
                OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }],
              },
            ],
          },
        });
        if (!promo) throw new Error("This promo code is invalid or expired.");
        if (promo.usageLimit !== null && promo.usageCount >= promo.usageLimit) {
          throw new Error("This promo code has reached its usage limit.");
        }
      }

      let waitlisted = false;
      if (ticket?.capacity !== null && ticket?.capacity !== undefined) {
        const sold = await transaction.registration.aggregate({
          where: {
            eventId: published.event.id,
            ticketTypeId: ticket.id,
            status: {
              in: [RegistrationStatus.PENDING, RegistrationStatus.CONFIRMED],
            },
            deletedAt: null,
          },
          _sum: { quantity: true },
        });
        if ((sold._sum.quantity ?? 0) + parsed.quantity > ticket.capacity) {
          waitlisted = true;
        }
      }

      if (parsed.sessionIds.length > 0) {
        const selectedSessions = published.event.sessions.filter((session) =>
          parsed.sessionIds.includes(session.id),
        );
        for (let index = 0; index < selectedSessions.length; index += 1) {
          for (
            let other = index + 1;
            other < selectedSessions.length;
            other += 1
          ) {
            const first = selectedSessions[index];
            const second = selectedSessions[other];
            if (
              first.startsAt < second.endsAt &&
              second.startsAt < first.endsAt
            ) {
              throw new Error("The selected sessions overlap.");
            }
          }
        }
        for (const sessionId of parsed.sessionIds) {
          const session = published.event.sessions.find(
            (item) => item.id === sessionId,
          );
          if (!session)
            throw new Error("One or more selected sessions are unavailable.");
          if (session.capacity !== null) {
            const booked = await transaction.sessionBooking.count({
              where: { sessionId, registration: { deletedAt: null } },
            });
            if (booked + parsed.quantity > session.capacity) {
              throw new Error(`The session "${session.title}" is full.`);
            }
          }
          if (session.endsAt <= session.startsAt) {
            throw new Error("A selected session has invalid times.");
          }
        }
      }

      let registration = parsed.resumeToken
        ? await transaction.registration.findUnique({
            where: { resumeToken: parsed.resumeToken, deletedAt: null },
          })
        : null;

      if (registration && registration.eventId !== published.event.id) {
        throw new Error("This saved response belongs to another event.");
      }

      const resumeToken = registration?.resumeToken ?? randomUUID();
      const unitPrice = ticket ? Number(ticket.price) : 0;
      let discount = 0;
      if (promo) {
        discount =
          promo.discountType === "PERCENT"
            ? unitPrice * parsed.quantity * (Number(promo.discountValue) / 100)
            : Number(promo.discountValue) * parsed.quantity;
      }
      const totalAmount = Math.max(0, unitPrice * parsed.quantity - discount);
      const status = waitlisted
        ? RegistrationStatus.WAITLISTED
        : RegistrationStatus.PENDING;

      if (registration) {
        registration = await transaction.registration.update({
          where: { id: registration.id },
          data: {
            status,
            formVersionId: published.form.versionId,
            ticketTypeId: ticket?.id,
            promoCodeId: promo?.id,
            quantity: parsed.quantity,
            totalAmount,
            currency: ticket?.currency ?? "USD",
          },
        });
      } else {
        registration = await transaction.registration.create({
          data: {
            eventId: published.event.id,
            formVersionId: published.form.versionId,
            status,
            resumeToken,
            ticketTypeId: ticket?.id,
            promoCodeId: promo?.id,
            quantity: parsed.quantity,
            totalAmount,
            currency: ticket?.currency ?? "USD",
          },
        });
      }

      await transaction.answer.deleteMany({
        where: { registrationId: registration.id },
      });
      const answerRows = Object.entries(answers)
        .filter(([, value]) => value !== undefined && value !== "")
        .map(([questionKey, value]) => ({
          registrationId: registration!.id,
          questionKey,
          fieldId: questionKey,
          value: toJson(value),
        }));
      if (answerRows.length > 0) {
        await transaction.answer.createMany({ data: answerRows });
      }

      const emailAnswer = String(
        answers.email ?? parsed.answers.email ?? "",
      ).trim();
      const nameAnswer = String(
        answers.name ??
          parsed.answers.name ??
          answers.full_name ??
          parsed.answers.full_name ??
          "",
      ).trim();
      const nameParts = nameAnswer.split(/\s+/).filter(Boolean);
      const existingAttendee = await transaction.attendee.findFirst({
        where: { registrationId: registration.id, deletedAt: null },
      });
      const attendee = existingAttendee
        ? await transaction.attendee.update({
            where: { id: existingAttendee.id },
            data: {
              firstName: nameParts[0] || null,
              lastName: nameParts.slice(1).join(" ") || null,
              email: emailAnswer || null,
            },
          })
        : await transaction.attendee.create({
            data: {
              registrationId: registration.id,
              firstName: nameParts[0] || null,
              lastName: nameParts.slice(1).join(" ") || null,
              email: emailAnswer || null,
            },
          });

      if (waitlisted) {
        const email = String(
          answers.email ?? parsed.answers.email ?? "",
        ).trim();
        await transaction.waitlistEntry.create({
          data: {
            eventId: published.event.id,
            ticketTypeId: ticket?.id,
            email: email || "unknown@eventforge.local",
            quantity: parsed.quantity,
            status: WaitlistStatus.WAITING,
          },
        });
        await enqueueSpreadsheetJobs(
          transaction,
          published.form.id,
          registration.id,
        );
        return {
          registrationId: registration.id,
          resumeToken,
          waitlisted: true,
        };
      }

      if (parsed.sessionIds.length > 0) {
        await transaction.sessionBooking.createMany({
          data: parsed.sessionIds.map((sessionId) => ({
            sessionId,
            registrationId: registration!.id,
            attendeeId: attendee.id,
          })),
        });
      }

      if (promo) {
        await transaction.promoCode.update({
          where: { id: promo.id },
          data: { usageCount: { increment: parsed.quantity } },
        });
      }

      let paymentStatus: "PENDING" | "SUCCEEDED" = "SUCCEEDED";
      let checkoutUrl: string | null = null;
      let providerPaymentId: string | null = null;
      let providerName = "none";

      if (totalAmount > 0) {
        const provider =
          parsed.paymentProvider === "paystack"
            ? new PaystackPaymentProvider()
            : parsed.paymentProvider === "stripe"
              ? new StripePaymentProvider()
              : null;
        if (!provider) {
          throw new Error("Choose a payment provider to complete checkout.");
        }
        const intent = await provider.create({
          amountMinor: Math.round(totalAmount * 100),
          currency: ticket?.currency ?? "USD",
          description: `${published.event.title} - ${ticket?.name ?? "Registration"}`,
          callbackUrl: `${env.AUTH_URL.replace(/\/$/, "")}/e/${encodeURIComponent(parsed.slug)}`,
        });
        paymentStatus = intent.status;
        checkoutUrl = intent.checkoutUrl;
        providerPaymentId = intent.providerPaymentId;
        providerName = intent.provider;
      } else {
        const intent = await new NonePaymentProvider().create({
          amountMinor: 0,
          currency: ticket?.currency ?? "USD",
          description: published.event.title,
          callbackUrl: `${env.AUTH_URL.replace(/\/$/, "")}/e/${encodeURIComponent(parsed.slug)}`,
        });
        paymentStatus = intent.status;
        providerName = intent.provider;
      }

      await transaction.payment.create({
        data: {
          registrationId: registration.id,
          provider: providerName,
          providerPaymentId,
          status:
            paymentStatus === "SUCCEEDED"
              ? PaymentStatus.SUCCEEDED
              : PaymentStatus.PENDING,
          amount: totalAmount,
          currency: ticket?.currency ?? "USD",
        },
      });

      if (paymentStatus === "SUCCEEDED") {
        await transaction.registration.update({
          where: { id: registration.id },
          data: { status: RegistrationStatus.CONFIRMED },
        });
      }

      await enqueueSpreadsheetJobs(
        transaction,
        published.form.id,
        registration.id,
      );
      return {
        registrationId: registration.id,
        resumeToken,
        checkoutUrl,
        waitlisted: false,
        status: paymentStatus,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function savePublicFormProgress(input: unknown) {
  const parsed = submissionSchema.parse(input);
  if (parsed.honeypot?.trim())
    throw new Error("Your submission could not be accepted.");

  const published = await getPublishedForm(parsed.slug);
  if (!published) throw new Error("This form is not currently published.");

  const email = String(parsed.answers.email ?? "").trim();
  if (!z.string().email().safeParse(email).success) {
    throw new Error("Enter a valid email address to send a resume link.");
  }

  const resumeToken = parsed.resumeToken ?? randomUUID();
  if (parsed.resumeToken) {
    const existing = await prisma.registration.findUnique({
      where: { resumeToken: parsed.resumeToken, deletedAt: null },
      select: { eventId: true },
    });
    if (existing && existing.eventId !== published.event.id) {
      throw new Error("This saved response belongs to another event.");
    }
  }
  const registration = await prisma.registration.upsert({
    where: { resumeToken },
    update: {
      status: RegistrationStatus.PENDING,
      formVersionId: published.form.versionId,
    },
    create: {
      eventId: published.event.id,
      formVersionId: published.form.versionId,
      status: RegistrationStatus.PENDING,
      resumeToken,
    },
  });

  await prisma.$transaction(async (transaction) => {
    await transaction.answer.deleteMany({
      where: { registrationId: registration.id },
    });
    const answerRows = Object.entries(parsed.answers)
      .filter(
        ([, value]) => value !== undefined && value !== "" && value !== null,
      )
      .map(([questionKey, value]) => ({
        registrationId: registration.id,
        questionKey,
        fieldId: questionKey,
        value: toJson(value),
      }));
    if (answerRows.length > 0) {
      await transaction.answer.createMany({ data: answerRows });
    }
  });

  const resumeUrl = `${env.AUTH_URL.replace(/\/$/, "")}/e/${encodeURIComponent(parsed.slug)}?resume=${encodeURIComponent(resumeToken)}`;
  if (env.RESEND_API_KEY) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [email],
        subject: `Continue: ${published.form.title}`,
        html: `<p>Continue your response for ${published.event.title}.</p><p><a href="${resumeUrl}">Resume your form</a></p>`,
      }),
    });
    if (!response.ok) {
      throw new Error("The resume email could not be sent.");
    }
  }

  return { resumeToken, resumeUrl };
}

export async function cancelRegistration(registrationId: string) {
  return prisma.$transaction(
    async (transaction) => {
      const registration = await transaction.registration.findUnique({
        where: { id: registrationId, deletedAt: null },
        select: {
          id: true,
          eventId: true,
          ticketTypeId: true,
          quantity: true,
          status: true,
        },
      });
      if (!registration) throw new Error("Registration not found.");

      await transaction.registration.update({
        where: { id: registration.id },
        data: { status: RegistrationStatus.CANCELLED },
      });
      await transaction.sessionBooking.deleteMany({
        where: { registrationId: registration.id },
      });

      if (registration.ticketTypeId) {
        const next = await transaction.waitlistEntry.findFirst({
          where: {
            eventId: registration.eventId,
            ticketTypeId: registration.ticketTypeId,
            status: WaitlistStatus.WAITING,
            quantity: { lte: registration.quantity },
          },
          orderBy: { createdAt: "asc" },
        });
        if (next) {
          await transaction.waitlistEntry.update({
            where: { id: next.id },
            data: {
              status: WaitlistStatus.OFFERED,
              offeredAt: new Date(),
              expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            },
          });
        }
      }
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function refundRegistration(registrationId: string) {
  return prisma.$transaction(
    async (transaction) => {
      const registration = await transaction.registration.findUnique({
        where: { id: registrationId, deletedAt: null },
        select: {
          id: true,
          totalAmount: true,
          currency: true,
          payments: {
            where: { status: PaymentStatus.SUCCEEDED },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              id: true,
              provider: true,
              providerPaymentId: true,
              amount: true,
            },
          },
        },
      });
      if (!registration) throw new Error("Registration not found.");
      const payment = registration.payments[0];
      if (!payment?.providerPaymentId)
        throw new Error("No refundable payment found.");

      const provider =
        payment.provider === "stripe"
          ? new StripePaymentProvider()
          : payment.provider === "paystack"
            ? new PaystackPaymentProvider()
            : null;
      if (!provider)
        throw new Error("Refunds are unavailable for this payment.");

      const refunded = await provider.refund(
        payment.providerPaymentId,
        Math.round(Number(payment.amount) * 100),
      );
      if (!refunded)
        throw new Error("The payment provider could not process the refund.");

      await transaction.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.REFUNDED,
          refundedAmount: payment.amount,
        },
      });
      await transaction.registration.update({
        where: { id: registration.id },
        data: { status: RegistrationStatus.REFUNDED },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
