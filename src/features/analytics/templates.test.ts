import { describe, expect, it } from "vitest";
import { FORM_TEMPLATES } from "@/features/analytics/TemplateGallery";
import { formDefinitionSchema } from "@/features/forms/schema";

describe("form templates", () => {
  it("provides the expected starter gallery", () => {
    expect(FORM_TEMPLATES.map((template) => template.id)).toEqual([
      "conference",
      "wedding",
      "workshop",
      "webinar",
      "fundraiser",
    ]);
  });

  it("creates valid form definitions", () => {
    for (const template of FORM_TEMPLATES) {
      expect(formDefinitionSchema.safeParse(template.create("Test event")).success).toBe(true);
    }
  });
});
