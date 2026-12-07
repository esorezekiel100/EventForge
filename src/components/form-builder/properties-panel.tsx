"use client";

import { Settings2, Sparkles } from "lucide-react";
import { useEditorState } from "@/components/form-builder/editor-context";
import type { FormFieldDefinition } from "@/features/forms/schema";

export function PropertiesPanel({ disabled }: { disabled: boolean }) {
  const panel = useEditorState((state) => state.selectedPanel);
  const selectPanel = useEditorState((state) => state.selectPanel);
  const selectedFieldId = useEditorState((state) => state.selectedFieldId);
  const field = useEditorState(
    (state) =>
      state.schema.fields.find((item) => item.id === selectedFieldId) ?? null,
  );

  return (
    <aside className="border-t bg-[var(--surface)] p-4 xl:overflow-y-auto xl:border-l xl:border-t-0">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-bold">Customize</h2>
        <Settings2 size={16} className="text-[var(--muted)]" aria-hidden="true" />
      </div>
      <div className="mb-4 grid grid-cols-2 rounded-xl bg-[var(--background)] p-1">
        <button
          type="button"
          onClick={() => selectPanel("field")}
          className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
            panel === "field"
              ? "bg-[var(--surface)] text-[var(--foreground)] shadow-sm"
              : "text-[var(--muted)]"
          }`}
        >
          Field
        </button>
        <button
          type="button"
          onClick={() => selectPanel("theme")}
          className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
            panel === "theme"
              ? "bg-[var(--surface)] text-[var(--foreground)] shadow-sm"
              : "text-[var(--muted)]"
          }`}
        >
          Theme
        </button>
      </div>

      {panel === "theme" ? (
        <ThemeProperties disabled={disabled} />
      ) : field ? (
        <FieldProperties key={field.id} field={field} disabled={disabled} />
      ) : (
        <div className="rounded-xl border border-dashed px-4 py-8 text-center">
          <Sparkles
            size={18}
            className="mx-auto text-[var(--accent)]"
            aria-hidden="true"
          />
          <p className="mt-3 text-xs font-semibold">Nothing selected</p>
          <p className="mt-1 text-[11px] leading-5 text-[var(--muted)]">
            Select a field on the canvas to edit its settings.
          </p>
        </div>
      )}
    </aside>
  );
}

function FieldProperties({
  field,
  disabled,
}: {
  field: FormFieldDefinition;
  disabled: boolean;
}) {
  const updateField = useEditorState((state) => state.updateField);
  const steps = useEditorState((state) => state.schema.steps);
  const moveFieldToStep = useEditorState((state) => state.moveFieldToStep);
  const candidates = useEditorState((state) =>
    state.schema.fields.filter(
      (item) => item.id !== field.id && item.type !== "section_header",
    ),
  );
  const supportsOptions = [
    "dropdown",
    "radio",
    "checkbox",
    "multi_select",
    "ticket_selector",
    "session_picker",
  ].includes(field.type);

  function update(patch: Partial<FormFieldDefinition>) {
    updateField(field.id, patch);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg bg-[var(--background)] px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">
        {field.type.replaceAll("_", " ")}
      </div>
      <label className="block space-y-1.5 text-xs font-semibold">
        Form step
        <select
          disabled={disabled}
          value={field.step}
          onChange={(event) =>
            moveFieldToStep(field.id, Number(event.target.value))
          }
          className="w-full rounded-lg border bg-[var(--surface)] px-3 py-2.5 text-sm font-normal"
        >
          {steps.map((step, index) => (
            <option key={`${index}-${step}`} value={index}>
              {index + 1}. {step}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5 text-xs font-semibold">
        Label
        <input
          disabled={disabled}
          value={field.label}
          onChange={(event) => update({ label: event.target.value })}
          className="w-full rounded-lg border bg-[var(--surface)] px-3 py-2.5 text-sm font-normal outline-none focus:border-[var(--accent)] disabled:opacity-60"
        />
      </label>
      <label className="block space-y-1.5 text-xs font-semibold">
        Helper text
        <textarea
          disabled={disabled}
          rows={2}
          value={field.description}
          onChange={(event) => update({ description: event.target.value })}
          placeholder="Add a little context for attendees"
          className="w-full resize-y rounded-lg border bg-[var(--surface)] px-3 py-2.5 text-sm font-normal outline-none focus:border-[var(--accent)] disabled:opacity-60"
        />
      </label>
      {![
        "section_header",
        "rating",
        "signature",
        "ticket_selector",
        "session_picker",
      ].includes(field.type) && (
        <label className="block space-y-1.5 text-xs font-semibold">
          Placeholder
          <input
            disabled={disabled}
            value={field.placeholder}
            onChange={(event) => update({ placeholder: event.target.value })}
            className="w-full rounded-lg border bg-[var(--surface)] px-3 py-2.5 text-sm font-normal outline-none focus:border-[var(--accent)] disabled:opacity-60"
          />
        </label>
      )}
      {supportsOptions && (
        <label className="block space-y-1.5 text-xs font-semibold">
          Choices
          <textarea
            disabled={disabled}
            rows={4}
            value={field.options.join("\n")}
            onChange={(event) =>
              update({
                options: event.target.value
                  .split("\n")
                  .map((option) => option.trim())
                  .filter(Boolean),
              })
            }
            className="w-full resize-y rounded-lg border bg-[var(--surface)] px-3 py-2.5 text-sm font-normal outline-none focus:border-[var(--accent)] disabled:opacity-60"
          />
          <span className="block text-[10px] font-normal text-[var(--muted)]">
            One choice per line.
          </span>
        </label>
      )}

      {field.type !== "section_header" && (
        <label className="flex items-center justify-between gap-3 rounded-lg border px-3 py-3 text-xs font-semibold">
          Required
          <input
            type="checkbox"
            disabled={disabled}
            checked={field.required}
            onChange={(event) => update({ required: event.target.checked })}
            className="size-4 accent-[var(--accent)]"
          />
        </label>
      )}

      {field.type !== "section_header" && (
        <ConditionalProperties
          field={field}
          disabled={disabled}
          hasCandidates={candidates.length > 0}
        />
      )}
    </div>
  );
}

function ConditionalProperties({
  field,
  disabled,
  hasCandidates,
}: {
  field: FormFieldDefinition;
  disabled: boolean;
  hasCandidates: boolean;
}) {
  const candidates = useEditorState((state) =>
    state.schema.fields.filter(
      (item) => item.id !== field.id && item.type !== "section_header",
    ),
  );
  const updateField = useEditorState((state) => state.updateField);
  const rule = field.condition;

  function updateRule(
    patch: Partial<NonNullable<FormFieldDefinition["condition"]>>,
  ) {
    if (!rule) return;
    updateField(field.id, { condition: { ...rule, ...patch } });
  }

  return (
    <section className="space-y-3 border-t pt-4">
      <div>
        <h3 className="text-xs font-bold">Conditional logic</h3>
        <p className="mt-1 text-[10px] leading-4 text-[var(--muted)]">
          Show, hide, or require this field based on an answer.
        </p>
      </div>
      {!rule ? (
        <button
          type="button"
          disabled={disabled || !hasCandidates}
          onClick={() => {
            const sourceFieldId = candidates[0]?.id;
            if (!sourceFieldId) return;
            updateField(field.id, {
              condition: {
                sourceFieldId,
                operator: "equals",
                value: "",
                effect: "show",
              },
            });
          }}
          className="w-full rounded-lg border border-dashed px-3 py-2.5 text-xs font-semibold text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add a condition
        </button>
      ) : (
        <div className="space-y-2.5 rounded-xl border bg-[var(--background)] p-3">
          <label className="block space-y-1 text-[10px] font-semibold">
            Answer to check
            <select
              disabled={disabled}
              value={rule.sourceFieldId}
              onChange={(event) =>
                updateRule({ sourceFieldId: event.target.value })
              }
              className="w-full rounded-lg border bg-[var(--surface)] px-2.5 py-2 text-xs font-normal"
            >
              {candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-[10px] font-semibold">
            Rule
            <select
              disabled={disabled}
              value={rule.operator}
              onChange={(event) =>
                updateRule({
                  operator: event.target.value as typeof rule.operator,
                })
              }
              className="w-full rounded-lg border bg-[var(--surface)] px-2.5 py-2 text-xs font-normal"
            >
              <option value="equals">Equals</option>
              <option value="not_equals">Does not equal</option>
              <option value="contains">Contains</option>
              <option value="is_answered">Has an answer</option>
            </select>
          </label>
          {rule.operator !== "is_answered" && (
            <label className="block space-y-1 text-[10px] font-semibold">
              Value
              <input
                disabled={disabled}
                value={rule.value}
                onChange={(event) => updateRule({ value: event.target.value })}
                className="w-full rounded-lg border bg-[var(--surface)] px-2.5 py-2 text-xs font-normal"
              />
            </label>
          )}
          <label className="block space-y-1 text-[10px] font-semibold">
            Then
            <select
              disabled={disabled}
              value={rule.effect}
              onChange={(event) =>
                updateRule({
                  effect: event.target.value as typeof rule.effect,
                })
              }
              className="w-full rounded-lg border bg-[var(--surface)] px-2.5 py-2 text-xs font-normal"
            >
              <option value="show">Show this field</option>
              <option value="hide">Hide this field</option>
              <option value="require">Make it required</option>
            </select>
          </label>
          <button
            type="button"
            disabled={disabled}
            onClick={() => updateField(field.id, { condition: undefined })}
            className="text-[10px] font-semibold text-red-600 hover:underline"
          >
            Remove condition
          </button>
        </div>
      )}
    </section>
  );
}

function ThemeProperties({ disabled }: { disabled: boolean }) {
  const theme = useEditorState((state) => state.schema.theme);
  const updateTheme = useEditorState((state) => state.updateTheme);

  return (
    <div className="space-y-5">
      <p className="text-xs leading-5 text-[var(--muted)]">
        Set the visual style for your registration form. Preview changes on the
        canvas as you edit.
      </p>
      <ColorControl
        label="Accent color"
        value={theme.primaryColor}
        disabled={disabled}
        onChange={(primaryColor) => updateTheme({ primaryColor })}
      />
      <ColorControl
        label="Form background"
        value={theme.backgroundColor}
        disabled={disabled}
        onChange={(backgroundColor) => updateTheme({ backgroundColor })}
      />
      <label className="block space-y-1.5 text-xs font-semibold">
        Font
        <select
          disabled={disabled}
          value={theme.fontFamily}
          onChange={(event) =>
            updateTheme({
              fontFamily: event.target.value as typeof theme.fontFamily,
            })
          }
          className="w-full rounded-lg border bg-[var(--surface)] px-3 py-2.5 text-sm font-normal"
        >
          <option value="system">System sans</option>
          <option value="serif">Editorial serif</option>
          <option value="mono">Modern mono</option>
        </select>
      </label>
      <UrlControl
        label="Logo URL"
        value={theme.logoUrl}
        disabled={disabled}
        onChange={(logoUrl) => updateTheme({ logoUrl })}
      />
      <UrlControl
        label="Cover image URL"
        value={theme.coverImageUrl}
        disabled={disabled}
        onChange={(coverImageUrl) => updateTheme({ coverImageUrl })}
      />
    </div>
  );
}

function ColorControl({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-xs font-semibold">
      {label}
      <span className="flex items-center gap-2 rounded-lg border bg-[var(--surface)] px-2 py-1.5">
        <input
          type="color"
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-label={label}
          className="size-6 cursor-pointer rounded border-0 bg-transparent p-0 disabled:cursor-not-allowed"
        />
        <span className="font-mono text-[10px] text-[var(--muted)]">
          {value.toUpperCase()}
        </span>
      </span>
    </label>
  );
}

function UrlControl({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block space-y-1.5 text-xs font-semibold">
      {label}
      <input
        type="url"
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="https://..."
        className="w-full rounded-lg border bg-[var(--surface)] px-3 py-2.5 text-xs font-normal outline-none focus:border-[var(--accent)] disabled:opacity-60"
      />
    </label>
  );
}
