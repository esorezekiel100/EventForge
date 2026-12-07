import { describe, expect, it } from "vitest";
import {
  createFormResponseSchema,
  createInitialFormDefinition,
  evaluateCondition,
} from "@/features/forms/schema";

describe("public form validation", () => {
  it("requires visible required fields and validates their types", () => {
    const form = createInitialFormDefinition("RSVP");
    form.fields = [
      {
        id: "email",
        type: "email",
        label: "Email",
        description: "",
        placeholder: "",
        required: true,
        options: [],
        step: 0,
      },
    ];

    const schema = createFormResponseSchema(form);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ email: "" }).success).toBe(false);
    expect(schema.safeParse({ email: "person@example.com" }).success).toBe(true);
  });

  it("supports conditional show and require rules", () => {
    const source = {
      id: "attending",
      type: "radio" as const,
      label: "Attending?",
      description: "",
      placeholder: "",
      required: true,
      options: ["Yes", "No"],
      step: 0,
    };
    const target = {
      id: "diet",
      type: "short_text" as const,
      label: "Dietary needs",
      description: "",
      placeholder: "",
      required: false,
      options: [],
      step: 0,
      condition: {
        sourceFieldId: "attending",
        operator: "equals" as const,
        value: "Yes",
        effect: "require" as const,
      },
    };

    expect(evaluateCondition(target, { attending: "Yes" })).toEqual({
      visible: true,
      required: true,
    });
    expect(evaluateCondition(target, { attending: "No" })).toEqual({
      visible: true,
      required: false,
    });

    const form = createInitialFormDefinition("RSVP");
    form.fields = [source, target];
    const schema = createFormResponseSchema(form);
    expect(schema.safeParse({ attending: "Yes", diet: "" }).success).toBe(false);
  });
});
