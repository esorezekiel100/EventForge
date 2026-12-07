"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import {
  savePublicFormProgress,
  submitPublicForm,
  getPublishedForm,
} from "@/server/public-form-service";
import { triggerOutgoingWebhooks } from "@/server/communication-service";
import { env } from "@/lib/env";
import { syncSpreadsheetJobsForRegistration } from "@/server/spreadsheet-service";

type PublicFormResult = {
  error?: string;
  resumeToken?: string;
  resumeUrl?: string;
  registrationId?: string;
  checkoutUrl?: string;
  waitlisted?: boolean;
  status?: "PENDING" | "SUCCEEDED";
};

const rateLimit = new Map<string, { count: number; resetAt: number }>();

async function checkRateLimit(slug: string) {
  const headerStore = await headers();
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headerStore.get("x-real-ip") ??
    "unknown";
  const key = `${ip}:${slug}`;
  const now = Date.now();
  const current = rateLimit.get(key);
  if (!current || current.resetAt <= now) {
    rateLimit.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (current.count >= 20) return false;
  current.count += 1;
  return true;
}

function message(error: unknown) {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? "Check your answers and try again.";
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

export async function submitPublicFormAction(
  input: unknown,
): Promise<PublicFormResult> {
  try {
    const slug =
      typeof input === "object" && input !== null && "slug" in input
        ? String((input as { slug?: unknown }).slug ?? "")
        : "";
    if (!(await checkRateLimit(slug))) {
      return { error: "Too many attempts. Please wait before trying again." };
    }
    const result = await submitPublicForm(input);
    after(async () => {
      try {
        const sync = await syncSpreadsheetJobsForRegistration(
          result.registrationId,
        );
        if (sync.failed > 0) {
          console.error(
            `Spreadsheet sync failed for ${sync.failed} registration response(s).`,
          );
        }
      } catch (error) {
        console.error("Could not process spreadsheet sync jobs.", error);
      }
    });
    if (result.waitlisted) {
      const published = await getPublishedForm(slug);
      if (published) {
        await triggerOutgoingWebhooks(
          published.event.organizationId,
          "waitlist.offered",
          {
            eventId: published.event.id,
            registrationId: result.registrationId,
          },
        );
      }
    } else {
      const published = await getPublishedForm(slug);
      if (published) {
        await triggerOutgoingWebhooks(
          published.event.organizationId,
          "registration.confirmed",
          {
            eventId: published.event.id,
            registrationId: result.registrationId,
          },
        );
        const answers =
          typeof input === "object" && input !== null && "answers" in input
            ? (input as { answers?: Record<string, unknown> }).answers
            : undefined;
        const email = String(answers?.email ?? "").trim();
        if (env.RESEND_API_KEY && email) {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${env.RESEND_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: env.EMAIL_FROM,
              to: [email],
              subject: `You're registered for ${published.event.title}`,
              html: `<p>Your registration for ${published.event.title} is confirmed.</p><p>Use the event check-in ticket delivered here to manage attendance.</p>`,
            }),
          });
        }
      }
    }
    return {
      ...result,
      checkoutUrl: result.checkoutUrl ?? undefined,
    };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function savePublicFormProgressAction(
  input: unknown,
): Promise<PublicFormResult> {
  try {
    const slug =
      typeof input === "object" && input !== null && "slug" in input
        ? String((input as { slug?: unknown }).slug ?? "")
        : "";
    if (!(await checkRateLimit(slug))) {
      return { error: "Too many attempts. Please wait before trying again." };
    }
    return await savePublicFormProgress(input);
  } catch (error) {
    return { error: message(error) };
  }
}
