"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  createApiKeyAction,
  revokeApiKeyAction,
  saveEmailTemplateAction,
  saveWebhookAction,
  sendBulkEmailAction,
  sendEventRemindersAction,
} from "@/app/actions/communication-actions";

type Template = {
  id: string;
  name: string;
  subject: string;
  body: string;
  eventId: string | null;
};
type Webhook = {
  id: string;
  name: string;
  url: string;
  events: string[];
  enabled: boolean;
};
type ApiKey = {
  id: string;
  name: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
};

export function CommunicationsWorkspace({
  organizationId,
  templates,
  webhooks,
  apiKeys,
  events,
}: {
  organizationId: string;
  templates: Template[];
  webhooks: Webhook[];
  apiKeys: ApiKey[];
  events: Array<{ id: string; title: string }>;
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{
    message: string;
    error: boolean;
  } | null>(null);
  const [createdKey, setCreatedKey] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [templateSubject, setTemplateSubject] = useState("");
  const [templateBody, setTemplateBody] = useState("");
  const [templateEvent, setTemplateEvent] = useState("");
  const [sendTemplate, setSendTemplate] = useState("");
  const [sendEvent, setSendEvent] = useState("");
  const [webhookName, setWebhookName] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookEvents, setWebhookEvents] = useState("registration.confirmed");
  const [apiKeyName, setApiKeyName] = useState("");

  function showResult(result: { error?: string; success?: string }) {
    const message = result.error ?? result.success ?? "";
    setFeedback(message ? { message, error: Boolean(result.error) } : null);
  }

  async function saveTemplate() {
    const result = await saveEmailTemplateAction({
      organizationId,
      name: templateName,
      subject: templateSubject,
      body: templateBody,
      eventId: templateEvent || undefined,
    });
    showResult(result);
    if (!result.error) router.refresh();
  }

  async function sendBulk() {
    const result = await sendBulkEmailAction({
      organizationId,
      eventId: sendEvent,
      templateId: sendTemplate,
    });
    showResult(result);
  }

  async function sendReminders() {
    if (!sendEvent) return;
    const result = await sendEventRemindersAction({
      organizationId,
      eventId: sendEvent,
    });
    showResult(result);
  }

  async function saveWebhook() {
    const result = await saveWebhookAction({
      organizationId,
      name: webhookName,
      url: webhookUrl,
      events: webhookEvents
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    });
    showResult(result);
    if (!result.error) router.refresh();
  }

  async function createKey() {
    const result = await createApiKeyAction({
      organizationId,
      name: apiKeyName,
    });
    showResult(result);
    setCreatedKey(result.key ?? "");
    if (!result.error) router.refresh();
  }

  async function revokeKey(apiKeyId: string) {
    const result = await revokeApiKeyAction({ organizationId, apiKeyId });
    showResult(result);
    if (!result.error) router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[var(--accent)]">
          Communication
        </p>
        <h1 className="mt-2 text-3xl font-bold">Automations & integrations</h1>
      </div>
      {feedback && (
        <p
          role={feedback.error ? "alert" : "status"}
          className={`rounded-lg border px-3 py-2 text-sm ${feedback.error ? "border-red-300 text-red-700" : ""}`}
        >
          {feedback.message}
        </p>
      )}
      {createdKey && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm dark:bg-amber-950">
          <p className="font-semibold">Copy this key now</p>
          <code className="mt-2 block break-all">{createdKey}</code>
        </div>
      )}

      <section className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border bg-[var(--surface)] p-5">
          <h2 className="font-semibold">Email template</h2>
          <p className="text-xs text-[var(--muted)]">
            Variables: {"{{name}}"}, {"{{event}}"}, {"{{ticket}}"}
          </p>
          <input
            value={templateName}
            onChange={(event) => setTemplateName(event.target.value)}
            placeholder="Template name"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <input
            value={templateSubject}
            onChange={(event) => setTemplateSubject(event.target.value)}
            placeholder="Subject"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <select
            value={templateEvent}
            onChange={(event) => setTemplateEvent(event.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">Organization-wide</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
          <textarea
            value={templateBody}
            onChange={(event) => setTemplateBody(event.target.value)}
            rows={8}
            placeholder="Hello {{name}},..."
            className="w-full resize-y rounded-lg border px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => void saveTemplate()}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white"
          >
            Save template
          </button>
        </div>

        <div className="space-y-4 rounded-2xl border bg-[var(--surface)] p-5">
          <h2 className="font-semibold">Send a bulk email</h2>
          <select
            value={sendEvent}
            onChange={(event) => setSendEvent(event.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">Choose event</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title}
              </option>
            ))}
          </select>
          <select
            value={sendTemplate}
            onChange={(event) => setSendTemplate(event.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">Choose template</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!sendEvent || !sendTemplate}
            onClick={() => void sendBulk()}
            className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-40"
          >
            Send to attendees
          </button>
          <button
            type="button"
            disabled={!sendEvent}
            onClick={() => void sendReminders()}
            className="ml-2 rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-40"
          >
            Send reminders
          </button>

          <h2 className="border-t pt-4 font-semibold">Saved templates</h2>
          {templates.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No templates yet.</p>
          ) : (
            <ul className="space-y-2">
              {templates.map((template) => (
                <li key={template.id} className="rounded-lg border p-3">
                  <p className="text-sm font-semibold">{template.name}</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {template.subject}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border bg-[var(--surface)] p-5">
          <h2 className="font-semibold">Outgoing webhook</h2>
          <input
            value={webhookName}
            onChange={(event) => setWebhookName(event.target.value)}
            placeholder="Webhook name"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <input
            value={webhookUrl}
            onChange={(event) => setWebhookUrl(event.target.value)}
            placeholder="https://..."
            type="url"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <input
            value={webhookEvents}
            onChange={(event) => setWebhookEvents(event.target.value)}
            placeholder="registration.confirmed,waitlist.offered"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => void saveWebhook()}
            className="rounded-lg border px-4 py-2 text-sm font-semibold"
          >
            Add webhook
          </button>
          <ul className="space-y-2">
            {webhooks.map((webhook) => (
              <li key={webhook.id} className="rounded-lg border p-3">
                <p className="text-sm font-semibold">{webhook.name}</p>
                <p className="truncate text-xs text-[var(--muted)]">
                  {webhook.url}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3 rounded-2xl border bg-[var(--surface)] p-5">
          <h2 className="font-semibold">API keys</h2>
          <div className="flex gap-2">
            <input
              value={apiKeyName}
              onChange={(event) => setApiKeyName(event.target.value)}
              placeholder="Integration name"
              className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={!apiKeyName}
              onClick={() => void createKey()}
              className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-40"
            >
              Create
            </button>
          </div>
          <ul className="space-y-2">
            {apiKeys.map((key) => (
              <li
                key={key.id}
                className="flex items-center justify-between gap-3 rounded-lg border p-3"
              >
                <div>
                  <p className="text-sm font-semibold">{key.name}</p>
                  <p className="text-xs text-[var(--muted)]">
                    Created {new Date(key.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void revokeKey(key.id)}
                  className="text-xs font-semibold text-red-600"
                >
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
