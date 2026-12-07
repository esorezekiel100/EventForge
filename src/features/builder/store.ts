import { createStore, type StoreApi } from "zustand/vanilla";
import {
  type FormDefinition,
  type FormFieldDefinition,
  type FormFieldType,
  type FormTheme,
  formDefinitionSchema,
} from "@/features/forms/schema";

export type PreviewDevice = "desktop" | "tablet" | "mobile";
export type EditorPanel = "field" | "theme";

const defaultLabels: Record<FormFieldType, string> = {
  short_text: "Short answer",
  long_text: "Long answer",
  email: "Email address",
  phone: "Phone number",
  number: "Number",
  dropdown: "Choose an option",
  radio: "Select one",
  checkbox: "Select all that apply",
  multi_select: "Choose options",
  date: "Date",
  time: "Time",
  file_upload: "Upload a file",
  rating: "How would you rate this?",
  signature: "Signature",
  section_header: "Section heading",
  ticket_selector: "Choose your ticket",
  session_picker: "Choose a session",
};

const choiceTypes: FormFieldType[] = [
  "dropdown",
  "radio",
  "checkbox",
  "multi_select",
  "ticket_selector",
  "session_picker",
];

export function createField(
  type: FormFieldType,
  step = 0,
): FormFieldDefinition {
  return {
    id: crypto.randomUUID(),
    type,
    label: defaultLabels[type],
    description: "",
    placeholder: "",
    required: false,
    options: choiceTypes.includes(type) ? ["Option 1", "Option 2"] : [],
    step,
  };
}

export type EditorState = {
  schema: FormDefinition;
  past: FormDefinition[];
  future: FormDefinition[];
  selectedFieldId: string | null;
  selectedPanel: EditorPanel;
  previewDevice: PreviewDevice;
  activeStep: number;
  selectField: (id: string | null) => void;
  selectPanel: (panel: EditorPanel) => void;
  setPreviewDevice: (device: PreviewDevice) => void;
  setActiveStep: (step: number) => void;
  setTitle: (title: string) => void;
  addField: (type: FormFieldType, beforeId?: string) => void;
  updateField: (id: string, patch: Partial<FormFieldDefinition>) => void;
  duplicateField: (id: string) => void;
  deleteField: (id: string) => void;
  moveField: (activeId: string, overId: string) => void;
  moveFieldToStep: (id: string, step: number) => void;
  updateTheme: (patch: Partial<FormTheme>) => void;
  addStep: () => void;
  updateStep: (index: number, label: string) => void;
  undo: () => void;
  redo: () => void;
};

export type FormEditorStore = StoreApi<EditorState>;

function recordChange(
  set: (partial: Partial<EditorState>) => void,
  get: () => EditorState,
  update: (schema: FormDefinition) => FormDefinition,
) {
  const { schema, past } = get();
  const next = update(schema);
  if (JSON.stringify(schema) === JSON.stringify(next)) return;
  set({
    schema: next,
    past: [...past, schema].slice(-50),
    future: [],
  });
}

export function createFormEditorStore(initialSchema: FormDefinition): FormEditorStore {
  const schema = formDefinitionSchema.parse(initialSchema);

  return createStore<EditorState>((set, get) => ({
    schema,
    past: [],
    future: [],
    selectedFieldId: null,
    selectedPanel: "field",
    previewDevice: "desktop",
    activeStep: 0,
    selectField: (id) => set({ selectedFieldId: id, selectedPanel: "field" }),
    selectPanel: (panel) => set({ selectedPanel: panel }),
    setPreviewDevice: (device) => set({ previewDevice: device }),
    setActiveStep: (step) => {
      if (step >= 0 && step < get().schema.steps.length) set({ activeStep: step });
    },
    setTitle: (title) =>
      recordChange(set, get, (current) => ({ ...current, title })),
    addField: (type, beforeId) =>
      recordChange(set, get, (current) => {
        const field = createField(type, get().activeStep);
        const insertionIndex = beforeId
          ? current.fields.findIndex((item) => item.id === beforeId)
          : -1;
        const fields = [...current.fields];
        fields.splice(insertionIndex < 0 ? fields.length : insertionIndex, 0, field);
        set({ selectedFieldId: field.id, selectedPanel: "field" });
        return { ...current, fields };
      }),
    updateField: (id, patch) =>
      recordChange(set, get, (current) => ({
        ...current,
        fields: current.fields.map((field) =>
          field.id === id ? { ...field, ...patch, id: field.id } : field,
        ),
      })),
    duplicateField: (id) =>
      recordChange(set, get, (current) => {
        const index = current.fields.findIndex((field) => field.id === id);
        if (index < 0) return current;
        const original = current.fields[index];
        const copy: FormFieldDefinition = {
          ...original,
          id: crypto.randomUUID(),
          label: `${original.label} (copy)`,
          options: [...original.options],
          condition: original.condition ? { ...original.condition } : undefined,
        };
        const fields = [...current.fields];
        fields.splice(index + 1, 0, copy);
        set({ selectedFieldId: copy.id, selectedPanel: "field" });
        return { ...current, fields };
      }),
    deleteField: (id) => {
      recordChange(set, get, (current) => ({
        ...current,
        fields: current.fields
          .filter((field) => field.id !== id)
          .map((field) =>
            field.condition?.sourceFieldId === id
              ? { ...field, condition: undefined }
              : field,
          ),
      }));
      if (get().selectedFieldId === id) set({ selectedFieldId: null });
    },
    moveField: (activeId, overId) =>
      recordChange(set, get, (current) => {
        const from = current.fields.findIndex((field) => field.id === activeId);
        const to = current.fields.findIndex((field) => field.id === overId);
        if (from < 0 || to < 0 || from === to) return current;
        const fields = [...current.fields];
        const [moved] = fields.splice(from, 1);
        fields.splice(to, 0, moved);
        return { ...current, fields };
      }),
    moveFieldToStep: (id, step) =>
      recordChange(set, get, (current) => {
        if (step < 0 || step >= current.steps.length) return current;
        return {
          ...current,
          fields: current.fields.map((field) =>
            field.id === id ? { ...field, step } : field,
          ),
        };
      }),
    updateTheme: (patch) =>
      recordChange(set, get, (current) => ({
        ...current,
        theme: { ...current.theme, ...patch },
      })),
    addStep: () =>
      recordChange(set, get, (current) => {
        if (current.steps.length >= 20) return current;
        const steps = [...current.steps, `Step ${current.steps.length + 1}`];
        set({ activeStep: steps.length - 1 });
        return { ...current, steps };
      }),
    updateStep: (index, label) =>
      recordChange(set, get, (current) => ({
        ...current,
        steps: current.steps.map((step, stepIndex) =>
          stepIndex === index ? label : step,
        ),
      })),
    undo: () => {
      const { past, schema, future } = get();
      const previous = past.at(-1);
      if (!previous) return;
      set({
        schema: previous,
        past: past.slice(0, -1),
        future: [schema, ...future],
      });
    },
    redo: () => {
      const { past, schema, future } = get();
      const next = future[0];
      if (!next) return;
      set({
        schema: next,
        past: [...past, schema],
        future: future.slice(1),
      });
    },
  }));
}
