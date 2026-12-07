"use server";

import { generateFormSchema } from "@/server/ai-form-service";

export async function generateFormSchemaAction(input: unknown) {
  try {
    return { data: await generateFormSchema(input) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to generate a form." };
  }
}
