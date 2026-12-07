"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  submitPublicFormAction,
  savePublicFormProgressAction,
} from "@/app/actions/public-form-actions";
import {
  createFormResponseSchema,
  evaluateCondition,
  type FormDefinition,
  type FormFieldDefinition,
  type FormTheme,
} from "@/features/forms/schema";

type PublicFormProps = {
  slug: string;
  eventTitle: string;
  eventDescription: string | null;
  formTitle: string;
  schema: FormDefinition;
  initialAnswers?: Record<string, unknown>;
  ticketTypes: Array<{
    id: string;
    name: string;
    description: string | null;
    price: { toString(): string };
    currency: string;
    capacity: number | null;
  }>;
  sessions: Array<{
    id: string;
    title: string;
    startsAt: Date;
    endsAt: Date;
    capacity: number | null;
  }>;
};

const fontFamilies: Record<FormTheme["fontFamily"], string> = {
  system: "Arial, Helvetica, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Courier New', monospace",
};

export function PublicForm({
  slug,
  eventTitle,
  eventDescription,
  formTitle,
  schema,
  initialAnswers = {},
  ticketTypes,
  sessions,
}: PublicFormProps) {
  const searchParams = useSearchParams();
  const resumeToken = searchParams.get("resume") ?? undefined;
  const [answers, setAnswers] =
    useState<Record<string, unknown>>(initialAnswers);
  const [step, setStep] = useState(0);
  const [honeypot, setHoneypot] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState(false);
  const [savedResumeUrl, setSavedResumeUrl] = useState("");
  const [ticketTypeId, setTicketTypeId] = useState(ticketTypes[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [promoCode, setPromoCode] = useState("");
  const [sessionIds, setSessionIds] = useState<string[]>([]);
  const [paymentProvider, setPaymentProvider] = useState<"stripe" | "paystack">("stripe");

  function updateAnswer(fieldId: string, value: unknown) {
    setAnswers((current) => ({ ...current, [fieldId]: value }));
  }

  async function saveProgress() {
    setPending(true);
    setError("");
    setSuccess("");
    try {
      const result = await savePublicFormProgressAction({
        slug,
        resumeToken,
        honeypot,
        answers,
      });
      if (result.error) throw new Error(result.error);
      setSavedResumeUrl(result.resumeUrl ?? "");
      setSuccess(
        result.resumeUrl
          ? "A resume link is on its way."
          : "Progress saved. Your browser can resume this response.",
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save progress.");
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setSuccess("");
    try {
      const parsed = createFormResponseSchema(schema).safeParse(answers);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Check your answers.");
        setPending(false);
        return;
      }
      const result = await submitPublicFormAction({
        slug,
        resumeToken,
        honeypot,
        answers: parsed.data,
        ticketTypeId: ticketTypeId || undefined,
        quantity,
        promoCode: promoCode || undefined,
        sessionIds,
        paymentProvider,
      });
      if (result.error) throw new Error(result.error);
      if (result.waitlisted) {
        setSuccess("You're on the waitlist.");
      } else if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
      } else {
        setSuccess("Registration complete.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Submission failed.");
    } finally {
      setPending(false);
    }
  }

  if (success === "Registration complete.") {
    return (
      <main
        className="mx-auto flex min-h-screen max-w-2xl items-center px-4 py-12"
        style={{ fontFamily: fontFamilies[schema.theme.fontFamily] }}
      >
        <section
          className="w-full rounded-2xl border p-8 text-center shadow-sm"
          style={{ backgroundColor: schema.theme.backgroundColor }}
        >
          <h1 className="text-3xl font-bold">You&apos;re registered</h1>
          <p className="mt-3 text-sm text-slate-600">
            Your response for {eventTitle} was received.
          </p>
        </section>
      </main>
    );
  }

  const visibleFields = schema.fields.filter(
    (field) =>
      field.step === step &&
      evaluateCondition(field, answers).visible,
  );

  return (
    <main
      className="min-h-screen px-4 py-8 sm:px-6 sm:py-12"
      style={{ fontFamily: fontFamilies[schema.theme.fontFamily] }}
    >
      <form
        onSubmit={submit}
        className="mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border shadow-sm"
        style={{ backgroundColor: schema.theme.backgroundColor }}
      >
        <div
          className="h-2"
          style={{ backgroundColor: schema.theme.primaryColor }}
        />
        {schema.theme.coverImageUrl && (
          <div
            role="img"
            aria-label="Form cover"
            className="h-40 bg-cover bg-center"
            style={{ backgroundImage: `url("${schema.theme.coverImageUrl}")` }}
          />
        )}
        <div className="space-y-6 p-5 sm:p-8">
          <div>
            {schema.theme.logoUrl && (
              <div
                role="img"
                aria-label="Logo"
                className="mb-5 h-10 w-36 bg-contain bg-left bg-no-repeat"
                style={{ backgroundImage: `url("${schema.theme.logoUrl}")` }}
              />
            )}
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {eventTitle}
            </p>
            <h1 className="mt-2 text-3xl font-bold">{formTitle || schema.title}</h1>
            {eventDescription && (
              <p className="mt-3 text-sm leading-6 text-slate-600">
                {eventDescription}
              </p>
            )}
          </div>

          {schema.steps.length > 1 && (
            <div>
              <div className="mb-2 flex justify-between text-xs font-semibold text-slate-500">
                <span>{schema.steps[step]}</span>
                <span>Step {step + 1} of {schema.steps.length}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${((step + 1) / schema.steps.length) * 100}%`,
                    backgroundColor: schema.theme.primaryColor,
                  }}
                />
              </div>
            </div>
          )}

          <div aria-hidden="true" className="absolute left-[-9999px]">
            <label>
              Leave this field empty
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(event) => setHoneypot(event.target.value)}
              />
            </label>
          </div>

          {visibleFields.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-slate-500">
              There are no questions on this step.
            </p>
          ) : (
            visibleFields.map((field) => {
              const required =
                evaluateCondition(field, answers).required;
              return (
                <PublicField
                  key={field.id}
                  field={{ ...field, required }}
                  value={answers[field.id]}
                  primaryColor={schema.theme.primaryColor}
                  onChange={(value) => updateAnswer(field.id, value)}
                  ticketTypes={ticketTypes}
                  sessions={sessions}
                />
              );
            })
          )}

          {ticketTypes.length > 0 && (
            <section className="space-y-3 rounded-xl border p-4">
              <h2 className="text-sm font-bold">Tickets</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {ticketTypes.map((ticket) => (
                  <label
                    key={ticket.id}
                    className={`rounded-lg border p-3 text-sm ${
                      ticketTypeId === ticket.id
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                        : ""
                    }`}
                  >
                    <span className="flex items-start gap-2">
                      <input
                        type="radio"
                        name="ticket-type"
                        checked={ticketTypeId === ticket.id}
                        onChange={() => setTicketTypeId(ticket.id)}
                        style={{ accentColor: schema.theme.primaryColor }}
                      />
                      <span>
                        <span className="block font-semibold">{ticket.name}</span>
                        {ticket.description && (
                          <span className="mt-1 block text-xs text-slate-500">
                            {ticket.description}
                          </span>
                        )}
                        <span className="mt-1 block text-xs font-bold">
                          {ticket.currency} {ticket.price.toString()}
                        </span>
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs font-semibold">
                  Quantity
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={quantity}
                    onChange={(event) =>
                      setQuantity(Math.max(1, Math.min(20, Number(event.target.value))))
                    }
                    className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold">
                  Promo code
                  <input
                    value={promoCode}
                    onChange={(event) => setPromoCode(event.target.value)}
                    placeholder="Optional"
                    className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold">
                  Payment
                  <select
                    value={paymentProvider}
                    onChange={(event) =>
                      setPaymentProvider(event.target.value as "stripe" | "paystack")
                    }
                    className="mt-1 w-full rounded-lg border px-3 py-2 text-sm"
                  >
                    <option value="stripe">Stripe</option>
                    <option value="paystack">Paystack</option>
                  </select>
                </label>
              </div>
            </section>
          )}

          {sessions.length > 0 && (
            <section className="space-y-2 rounded-xl border p-4">
              <h2 className="text-sm font-bold">Workshop sessions</h2>
              {sessions.map((session) => (
                <label key={session.id} className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={sessionIds.includes(session.id)}
                    onChange={(event) =>
                      setSessionIds((current) =>
                        event.target.checked
                          ? [...current, session.id]
                          : current.filter((id) => id !== session.id),
                      )
                    }
                    style={{ accentColor: schema.theme.primaryColor }}
                  />
                  <span>
                    <span className="font-semibold">{session.title}</span>
                    <span className="ml-2 text-xs text-slate-500">
                      {new Date(session.startsAt).toLocaleString()}
                    </span>
                  </span>
                </label>
              ))}
            </section>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
              {success}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
            <button
              type="button"
              disabled={step === 0 || pending}
              onClick={() => setStep((current) => Math.max(0, current - 1))}
              className="rounded-lg border px-4 py-2.5 text-sm font-semibold disabled:invisible"
            >
              Back
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => void saveProgress()}
              className="rounded-lg border px-4 py-2.5 text-sm font-semibold"
            >
              {pending ? "Saving..." : "Save & finish later"}
            </button>
            {step < schema.steps.length - 1 ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => setStep((current) => current + 1)}
                className="rounded-lg px-4 py-2.5 text-sm font-semibold text-white"
                style={{ backgroundColor: schema.theme.primaryColor }}
              >
                Continue
              </button>
            ) : (
              <button
                type="submit"
                disabled={pending}
                className="rounded-lg px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: schema.theme.primaryColor }}
              >
                {pending ? "Submitting..." : "Submit"}
              </button>
            )}
          </div>
          {savedResumeUrl && (
            <a
              href={savedResumeUrl}
              className="block text-center text-xs font-semibold text-slate-600 underline"
            >
              Open resume link
            </a>
          )}
        </div>
      </form>
    </main>
  );
}

function PublicField({
  field,
  value,
  primaryColor,
  onChange,
  ticketTypes,
  sessions,
}: {
  field: FormFieldDefinition;
  value: unknown;
  primaryColor: string;
  onChange: (value: unknown) => void;
  ticketTypes: PublicFormProps["ticketTypes"];
  sessions: PublicFormProps["sessions"];
}) {
  if (field.type === "section_header") {
    return (
      <section className="border-b pb-2">
        <h2 className="text-xl font-bold">{field.label}</h2>
        {field.description && <p className="mt-1 text-sm text-slate-600">{field.description}</p>}
      </section>
    );
  }

  const base =
    "mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2";

  return (
    <label className="block text-sm font-semibold">
      <span>
        {field.label}
        {field.required && <span className="ml-1 text-red-600">*</span>}
      </span>
      {field.description && (
        <span className="mt-1 block text-xs font-normal text-slate-500">
          {field.description}
        </span>
      )}
      {field.type === "long_text" ? (
        <textarea
          required={field.required}
          rows={4}
          placeholder={field.placeholder}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          className={`${base} resize-y`}
        />
      ) : ["dropdown", "ticket_selector", "session_picker"].includes(field.type) ? (
        <select
          required={field.required}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          className={base}
        >
          <option value="">Select an option</option>
          {field.type === "ticket_selector"
            ? ticketTypes.map((ticket) => (
                <option key={ticket.id} value={ticket.name}>
                  {ticket.name} — {ticket.currency} {ticket.price.toString()}
                </option>
              ))
            : field.type === "session_picker"
              ? sessions.map((session) => (
                  <option key={session.id} value={session.title}>
                    {session.title}
                  </option>
                ))
              : field.options.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
        </select>
      ) : ["radio", "checkbox", "multi_select"].includes(field.type) ? (
        <span className="mt-2 block space-y-2">
          {field.options.map((option) => {
            const selected = Array.isArray(value)
              ? value.includes(option)
              : value === option;
            return (
              <span key={option} className="flex items-center gap-2 text-sm font-normal">
                <input
                  type={field.type === "radio" ? "radio" : "checkbox"}
                  name={field.type === "radio" ? field.id : undefined}
                  required={field.required && field.type === "radio"}
                  checked={selected}
                  onChange={(event) => {
                    if (field.type === "radio") onChange(option);
                    else {
                      const current = Array.isArray(value) ? value : [];
                      onChange(
                        event.target.checked
                          ? [...current, option]
                          : current.filter((item) => item !== option),
                      );
                    }
                  }}
                  style={{ accentColor: primaryColor }}
                />
                {option}
              </span>
            );
          })}
        </span>
      ) : field.type === "rating" ? (
        <span className="mt-2 flex gap-2">
          {Array.from({ length: 5 }, (_, index) => index + 1).map((rating) => (
            <button
              type="button"
              key={rating}
              onClick={() => onChange(rating)}
              aria-label={`${rating} out of 5`}
              className="text-2xl"
              style={{ color: Number(value) >= rating ? primaryColor : "#cbd5e1" }}
            >
              ★
            </button>
          ))}
        </span>
      ) : field.type === "file_upload" ? (
        <input
          required={field.required}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) {
              onChange("");
              return;
            }
            if (file.size > 10 * 1024 * 1024) {
              event.target.value = "";
              onChange("");
              return;
            }
            onChange(file.name);
          }}
          className={base}
        />
      ) : field.type === "signature" ? (
        <input
          required={field.required}
          type="text"
          placeholder="Type your signature"
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(event.target.value)}
          className={`${base} italic`}
        />
      ) : (
        <input
          required={field.required}
          type={( {
            email: "email",
            phone: "tel",
            number: "number",
            date: "date",
            time: "time",
          } as Partial<Record<string, string>> )[field.type] ?? "text"}
          placeholder={field.placeholder}
          value={typeof value === "string" || typeof value === "number" ? value : ""}
          onChange={(event) =>
            onChange(
              field.type === "number" && event.target.value !== ""
                ? Number(event.target.value)
                : event.target.value,
            )
          }
          className={base}
        />
      )}
    </label>
  );
}
