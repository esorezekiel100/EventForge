"use server";

import { revalidatePath } from "next/cache";
import { SpreadsheetProvider } from "@prisma/client";
import { z } from "zod";
import { formDefinitionSchema } from "@/features/forms/schema";
import {
  createForm,
  publishForm,
  saveFormDraft,
  createFormWithSchema,
  deleteForm,
} from "@/server/form-service";
import {
  createFormSpreadsheetLink,
  retrySpreadsheetLink,
} from "@/server/spreadsheet-service";

export type FormActionResult<T = undefined> = {
  error?: string;
  data?: T;
};

function errorMessage(error: unknown) {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? "Check the form details and try again.";
  }
  return error instanceof Error ? error.message : "Something went wrong.";
}

export async function createFormAction(
  input: unknown,
): Promise<FormActionResult<{ id: string }>> {
  try {
    const result = await createForm(input);
    revalidatePath("/forms");
    return { data: result };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function createFormWithSchemaAction(
  input: unknown,
): Promise<FormActionResult<{ id: string }>> {
  try {
    const result = await createFormWithSchema(input);
    revalidatePath("/forms");
    return { data: result };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function saveFormDraftAction(
  input: unknown,
): Promise<FormActionResult<{ version: number }>> {
  const requestSchema = z.object({
    formId: z.string().cuid(),
    schema: formDefinitionSchema,
  });

  try {
    const parsed = requestSchema.parse(input);
    const result = await saveFormDraft(parsed);
    revalidatePath(`/forms/${parsed.formId}/edit`);
    return { data: { version: result.version } };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function publishFormAction(
  input: unknown,
): Promise<
  FormActionResult<{ publishedVersion: number; draftVersion: number }>
> {
  const requestSchema = z.object({ formId: z.string().cuid() });

  try {
    const parsed = requestSchema.parse(input);
    const result = await publishForm(parsed.formId);
    revalidatePath("/forms");
    revalidatePath(`/forms/${parsed.formId}/edit`);
    return { data: result };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function deleteFormAction(
  input: unknown,
): Promise<FormActionResult<{ id: string }>> {
  try {
    const parsed = z.object({ formId: z.string().cuid() }).parse(input);
    const result = await deleteForm(parsed.formId);
    revalidatePath("/forms");
    revalidatePath(`/forms/${parsed.formId}/edit`);
    revalidatePath("/dashboard");
    return { data: result };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function createFormSpreadsheetAction(
  input: unknown,
): Promise<FormActionResult<{ id: string; spreadsheetUrl: string }>> {
  try {
    const parsed = z
      .object({
        formId: z.string().cuid(),
        provider: z.nativeEnum(SpreadsheetProvider),
      })
      .parse(input);
    const result = await createFormSpreadsheetLink(parsed);
    revalidatePath("/forms");
    return { data: result };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function retryFormSpreadsheetAction(
  input: unknown,
): Promise<FormActionResult<{ synced: number; failed: number }>> {
  try {
    const parsed = z
      .object({
        formId: z.string().cuid(),
        provider: z.nativeEnum(SpreadsheetProvider),
      })
      .parse(input);
    const result = await retrySpreadsheetLink(parsed.formId, parsed.provider);
    revalidatePath("/forms");
    return { data: result };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}
