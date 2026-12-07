import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { env } from "@/lib/env";
import { requireOrganizationPermission } from "@/server/organization-service";
import {
  createInitialFormDefinition,
  formDefinitionSchema,
  type FormDefinition,
  type FormFieldType,
} from "@/features/forms/schema";

export async function generateFormSchema(input: unknown) {
  const parsed = z.object({
    organizationId: z.string().cuid(),
    title: z.string().trim().min(2).max(120),
    prompt: z.string().trim().min(10).max(2000),
  }).parse(input);
  await requireOrganizationPermission(parsed.organizationId, "events:write");
  if (!env.OPENAI_API_KEY) throw new Error("AI form generation is not configured.");

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'Return only JSON matching {"title":"...", "steps":["..."], "fields":[{"type":"short_text|long_text|email|phone|number|dropdown|radio|checkbox|multi_select|date|time|file_upload|rating|signature|section_header|ticket_selector|session_picker","label":"...","description":"...","required":true,"options":["..."],"step":0}]}. Keep between 3 and 12 useful fields.',
        },
        { role: "user", content: `Event title: ${parsed.title}\nRequest: ${parsed.prompt}` },
      ],
    }),
  });
  if (!response.ok) throw new Error("The AI form service could not generate a form.");
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("The AI form service returned no form.");

  const generated = JSON.parse(content) as {
    title?: string;
    steps?: string[];
    fields?: Array<{
      type: FormFieldType;
      label: string;
      description?: string;
      required?: boolean;
      options?: string[];
      step?: number;
    }>;
  };
  const base = createInitialFormDefinition(parsed.title);
  const schema: FormDefinition = formDefinitionSchema.parse({
    ...base,
    title: parsed.title,
    steps: generated.steps?.length ? generated.steps.slice(0, 20) : base.steps,
    fields: (generated.fields ?? []).slice(0, 100).map((field, index) => ({
      id: `ai_${index}_${randomUUID().slice(0, 8)}`,
      type: field.type,
      label: field.label,
      description: field.description ?? "",
      placeholder: "",
      required: Boolean(field.required),
      options: field.options ?? [],
      step: Math.min(field.step ?? 0, (generated.steps?.length ?? 1) - 1),
    })),
  });
  return schema;
}
