"use server";

import {
  createApiKey,
  revokeApiKey,
  saveEmailTemplate,
  saveWebhook,
  sendBulkEmail,
  sendEventReminders,
} from "@/server/communication-service";

export type CommunicationActionResult = {
  error?: string;
  success?: string;
  key?: string;
};

function message(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export async function saveEmailTemplateAction(
  input: unknown,
): Promise<CommunicationActionResult> {
  try {
    await saveEmailTemplate(input);
    return { success: "Email template saved." };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function sendBulkEmailAction(
  input: unknown,
): Promise<CommunicationActionResult> {
  try {
    const result = await sendBulkEmail(input);
    if (result.failed > 0) {
      return {
        error: `Sent ${result.sent} email${result.sent === 1 ? "" : "s"}; ${result.failed} failed. Check your email provider configuration.`,
      };
    }
    return {
      success: result.sent
        ? `Sent ${result.sent} email${result.sent === 1 ? "" : "s"}.`
        : "No attendees with email addresses were found.",
    };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function saveWebhookAction(
  input: unknown,
): Promise<CommunicationActionResult> {
  try {
    await saveWebhook(input);
    return { success: "Webhook added." };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function createApiKeyAction(
  input: unknown,
): Promise<CommunicationActionResult & { key?: string }> {
  try {
    const result = await createApiKey(input);
    return {
      success: "API key created. Copy it now; it will not be shown again.",
      key: result.key,
    };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function revokeApiKeyAction(
  input: unknown,
): Promise<CommunicationActionResult> {
  try {
    await revokeApiKey(input);
    return { success: "API key revoked." };
  } catch (error) {
    return { error: message(error) };
  }
}

export async function sendEventRemindersAction(
  input: unknown,
): Promise<CommunicationActionResult> {
  try {
    const result = await sendEventReminders(input);
    if (result.failed > 0) {
      return {
        error: `Sent ${result.sent} reminder${result.sent === 1 ? "" : "s"}; ${result.failed} failed. Check your email provider configuration.`,
      };
    }
    return {
      success: result.sent
        ? `Sent ${result.sent} reminder${result.sent === 1 ? "" : "s"}.`
        : "No confirmed attendees with email addresses were found.",
    };
  } catch (error) {
    return { error: message(error) };
  }
}
