import { describe, expect, it } from "vitest";
import { createFormEditorStore } from "@/features/builder/store";
import { createInitialFormDefinition } from "@/features/forms/schema";

describe("form editor state", () => {
  it("supports adding, duplicating, deleting, and restoring fields", () => {
    const store = createFormEditorStore(createInitialFormDefinition("RSVP"));
    store.getState().addField("email");
    const original = store.getState().schema.fields[0];
    store.getState().duplicateField(original.id);
    expect(store.getState().schema.fields).toHaveLength(2);
    store.getState().undo();
    expect(store.getState().schema.fields).toHaveLength(1);
    store.getState().redo();
    expect(store.getState().schema.fields).toHaveLength(2);
    store.getState().deleteField(original.id);
    expect(store.getState().schema.fields).toHaveLength(1);
  });

  it("keeps a field's conditional rule valid when its source is removed", () => {
    const store = createFormEditorStore(createInitialFormDefinition("RSVP"));
    store.getState().addField("dropdown");
    const source = store.getState().schema.fields[0];
    store.getState().addField("short_text");
    const target = store.getState().schema.fields[1];
    store.getState().updateField(target.id, {
      condition: {
        sourceFieldId: source.id,
        operator: "equals",
        value: "Yes",
        effect: "show",
      },
    });
    store.getState().deleteField(source.id);
    expect(store.getState().schema.fields[0].condition).toBeUndefined();
  });

  it("reorders fields and supports multi-step forms", () => {
    const store = createFormEditorStore(createInitialFormDefinition("RSVP"));
    store.getState().addField("email");
    store.getState().addField("phone");
    const [email, phone] = store.getState().schema.fields;
    store.getState().moveField(email.id, phone.id);
    store.getState().addStep();
    expect(store.getState().schema.fields[0].id).toBe(phone.id);
    expect(store.getState().schema.steps).toHaveLength(2);
    expect(store.getState().activeStep).toBe(1);
  });

  it("moves a field between form steps", () => {
    const store = createFormEditorStore(createInitialFormDefinition("RSVP"));
    store.getState().addField("email");
    store.getState().addStep();
    const field = store.getState().schema.fields[0];
    store.getState().moveFieldToStep(field.id, 1);
    expect(store.getState().schema.fields[0].step).toBe(1);
  });
});
