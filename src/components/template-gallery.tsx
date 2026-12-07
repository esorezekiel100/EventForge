"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Image from "next/image";
import { Bot } from "lucide-react";
import { FORM_TEMPLATES } from "@/features/analytics/TemplateGallery";
import { createFormWithSchemaAction } from "@/app/actions/form-actions";
import { generateFormSchemaAction } from "@/app/actions/ai-form-actions";

export function TemplateGallery({
  organizationId,
}: {
  organizationId: string;
}) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [generating, setGenerating] = useState(false);

  async function createTemplate(templateId: string) {
    const template = FORM_TEMPLATES.find((item) => item.id === templateId);
    if (!template) return;
    const formTitle = title.trim() || template.name;
    const result = await createFormWithSchemaAction({
      organizationId,
      title: formTitle,
      schema: template.create(formTitle),
    });
    if (result.error) setMessage(result.error);
    else if (result.data) router.push(`/forms/${result.data.id}/edit`);
  }

  async function generate() {
    if (!title.trim() || prompt.trim().length < 10) {
      setMessage(
        "Add an event title and a description of at least 10 characters.",
      );
      return;
    }
    setGenerating(true);
    setMessage("");
    try {
      const result = await generateFormSchemaAction({
        organizationId,
        title: title.trim(),
        prompt,
      });
      if (result.error || !result.data) {
        setMessage(result.error ?? "The AI did not return a form draft.");
        return;
      }
      const created = await createFormWithSchemaAction({
        organizationId,
        title: title.trim(),
        schema: result.data,
      });
      if (created.error || !created.data) {
        setMessage(created.error ?? "The generated form could not be saved.");
        return;
      }
      router.push(`/forms/${created.data.id}/edit`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to generate a form.",
      );
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-7">
      <section className="rounded-2xl border bg-[var(--surface)] p-5">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Bot size={18} />
          </span>
          <div>
            <h2 className="font-semibold">Generate with AI</h2>
            <p className="text-sm text-[var(--muted)]">
              Describe the form you need. EventForge creates a draft and opens
              it in the editor so you can change every field before publishing.
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Event title"
            className="rounded-lg border px-3 py-2.5 text-sm"
          />
          <input
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="e.g. A two-day developer conference with dietary needs..."
            className="rounded-lg border px-3 py-2.5 text-sm"
          />
          <button
            type="button"
            disabled={generating}
            onClick={() => void generate()}
            className="rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {generating ? "Generating..." : "Generate draft and edit"}
          </button>
        </div>
      </section>
      {message && (
        <p role="status" className="rounded-lg border px-3 py-2 text-sm">
          {message}
        </p>
      )}
      <section>
        <h2 className="mb-4 text-lg font-bold">Template gallery</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {FORM_TEMPLATES.map((template) => (
            <article
              key={template.id}
              className="group overflow-hidden rounded-2xl border bg-[var(--surface)] p-5 transition hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-sm"
            >
              <Image
                src={`/templates/${template.id}.svg`}
                alt={`${template.name} event template illustration`}
                width={600}
                height={360}
                unoptimized
                className="mb-4 aspect-[5/3] w-full rounded-xl object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <span className="rounded-full bg-[var(--background)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--muted)]">
                {template.category}
              </span>
              <h3 className="mt-4 font-semibold">{template.name}</h3>
              <p className="mt-2 min-h-10 text-sm leading-5 text-[var(--muted)]">
                {template.description}
              </p>
              <button
                type="button"
                onClick={() => void createTemplate(template.id)}
                className="mt-5 w-full rounded-lg border px-3 py-2 text-sm font-semibold hover:border-[var(--accent)]"
              >
                Use template
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
