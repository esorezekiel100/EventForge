import { z } from "zod";

export const FORM_FIELD_TYPES = [
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "dropdown",
  "radio",
  "checkbox",
  "multi_select",
  "date",
  "time",
  "file_upload",
  "rating",
  "signature",
  "section_header",
  "ticket_selector",
  "session_picker",
] as const;

export const formFieldTypeSchema = z.enum(FORM_FIELD_TYPES);
export type FormFieldType = z.infer<typeof formFieldTypeSchema>;

export const conditionalRuleSchema = z.object({
  sourceFieldId: z.string().min(1),
  operator: z.enum(["equals", "not_equals", "contains", "is_answered"]),
  value: z.string().max(200).default(""),
  effect: z.enum(["show", "hide", "require"]),
});

export const formFieldSchema = z.object({
  id: z.string().min(1).max(100),
  type: formFieldTypeSchema,
  label: z.string().trim().min(1).max(120),
  description: z.string().max(500).default(""),
  placeholder: z.string().max(160).default(""),
  required: z.boolean().default(false),
  options: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
  step: z.number().int().min(0).max(19).default(0),
  condition: conditionalRuleSchema.optional(),
});

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex color.");

export const formThemeSchema = z.object({
  primaryColor: hexColorSchema.default("#6d4aff"),
  backgroundColor: hexColorSchema.default("#ffffff"),
  fontFamily: z.enum(["system", "serif", "mono"]).default("system"),
  logoUrl: z.string().url().or(z.literal("")).default(""),
  coverImageUrl: z.string().url().or(z.literal("")).default(""),
});

export const formDefinitionSchema = z
  .object({
    schemaVersion: z.literal(1),
    title: z.string().trim().min(2).max(120),
    fields: z.array(formFieldSchema).max(100),
    steps: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
    theme: formThemeSchema,
  })
  .superRefine((form, context) => {
    const fieldIds = new Set(form.fields.map((field) => field.id));
    const uniqueIds = new Set<string>();

    form.fields.forEach((field, index) => {
      if (uniqueIds.has(field.id)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fields", index, "id"],
          message: "Field IDs must be unique.",
        });
      }
      uniqueIds.add(field.id);

      if (field.step >= form.steps.length) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fields", index, "step"],
          message: "The field must belong to an existing form step.",
        });
      }

      if (
        field.condition &&
        (!fieldIds.has(field.condition.sourceFieldId) ||
          field.condition.sourceFieldId === field.id)
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fields", index, "condition", "sourceFieldId"],
          message: "Choose a different field as the condition source.",
        });
      }
    });
  });

export type FormFieldDefinition = z.infer<typeof formFieldSchema>;
export type FormTheme = z.infer<typeof formThemeSchema>;
export type FormDefinition = z.infer<typeof formDefinitionSchema>;

export function createInitialFormDefinition(title: string): FormDefinition {
  return formDefinitionSchema.parse({
    schemaVersion: 1,
    title,
    fields: [],
    steps: ["Registration"],
    theme: {
      primaryColor: "#6d4aff",
      backgroundColor: "#ffffff",
      fontFamily: "system",
      logoUrl: "",
      coverImageUrl: "",
    },
  });
}

function answerSchema(field: FormFieldDefinition) {
  let base: z.ZodType;

  switch (field.type) {
    case "checkbox":
    case "multi_select":
      base = z.array(z.string().max(120));
      break;
    case "number":
      base = z.union([z.number(), z.string().trim().transform(Number)]).pipe(
        z.number().finite(),
      );
      break;
    case "rating":
      base = z.union([z.number(), z.string().trim().transform(Number)]).pipe(
        z.number().int().min(1).max(5),
      );
      break;
    default:
      base = z.string().max(5000);
  }

  return field.required ? base : z.union([base, z.literal("")]).optional();
}

export function evaluateCondition(
  field: FormFieldDefinition,
  answers: Record<string, unknown>,
) {
  if (!field.condition) return { visible: true, required: field.required };

  const source = answers[field.condition.sourceFieldId];
  const sourceAnswer =
    Array.isArray(source) ? source.join(",") : String(source ?? "");
  let matches = false;

  switch (field.condition.operator) {
    case "equals":
      matches = sourceAnswer === field.condition.value;
      break;
    case "not_equals":
      matches = sourceAnswer !== field.condition.value;
      break;
    case "contains":
      matches = sourceAnswer
        .toLowerCase()
        .includes(field.condition.value.toLowerCase());
      break;
    case "is_answered":
      matches =
        sourceAnswer.length > 0 &&
        (!Array.isArray(source) || source.length > 0);
      break;
  }

  const visible =
    field.condition.effect === "hide" ? !matches : matches || field.condition.effect !== "show";
  const required =
    field.condition.effect === "require" && matches
      ? true
      : field.required;
  return { visible, required };
}

export function createFormResponseSchema(form: FormDefinition) {
  const shape: Record<string, z.ZodType> = {};

  form.fields
    .filter((field) => field.type !== "section_header")
    .forEach((field) => {
      shape[field.id] = answerSchema(field);
    });

  return z.object(shape).superRefine((answers, context) => {
    form.fields.forEach((field) => {
      if (field.type === "section_header") return;
      const rule = evaluateCondition(field, answers);
      if (!rule.visible) return;

      const value = answers[field.id];
      const empty =
        value === undefined ||
        value === "" ||
        (Array.isArray(value) && value.length === 0);
      if (rule.required && empty) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field.id],
          message: `${field.label} is required.`,
        });
      }
    });
  });
}
