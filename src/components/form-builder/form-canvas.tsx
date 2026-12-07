"use client";

import { Plus, Sparkles } from "lucide-react";
import { useDroppable } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { SortableField } from "@/components/form-builder/sortable-field";
import { useEditorState } from "@/components/form-builder/editor-context";

export function FormCanvas({ disabled }: { disabled: boolean }) {
  const schema = useEditorState((state) => state.schema);
  const activeStep = useEditorState((state) => state.activeStep);
  const setTitle = useEditorState((state) => state.setTitle);
  const setActiveStep = useEditorState((state) => state.setActiveStep);
  const updateStep = useEditorState((state) => state.updateStep);
  const addStep = useEditorState((state) => state.addStep);
  const selectField = useEditorState((state) => state.selectField);
  const duplicateField = useEditorState((state) => state.duplicateField);
  const deleteField = useEditorState((state) => state.deleteField);
  const selectedFieldId = useEditorState((state) => state.selectedFieldId);
  const addField = useEditorState((state) => state.addField);
  const { isOver, setNodeRef } = useDroppable({ id: "form-canvas" });
  const visibleFields = schema.fields
    .map((field, index) => ({ field, index }))
    .filter(({ field }) => field.step === activeStep);

  return (
    <section className="min-w-0 bg-[var(--background)] p-4 sm:p-6 lg:overflow-y-auto">
      <div className="mx-auto max-w-3xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              Form canvas
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Click any field to edit it.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addStep}
              disabled={disabled || schema.steps.length >= 20}
              className="inline-flex items-center gap-1.5 rounded-lg border bg-[var(--surface)] px-3 py-2 text-xs font-semibold transition hover:border-[var(--accent)] disabled:opacity-50"
            >
              <Plus size={14} aria-hidden="true" />
              Add step
            </button>
          </div>
        </div>

        <div className="mb-5 flex items-center gap-2 overflow-x-auto border-b">
          {schema.steps.map((step, index) => (
            <div
              key={`${index}-${step}`}
              className={`group flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 ${
                activeStep === index
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-transparent text-[var(--muted)]"
              }`}
            >
              <span className="text-[10px] font-bold">{index + 1}</span>
              <input
                aria-label={`Step ${index + 1} name`}
                disabled={disabled}
                value={step}
                onChange={(event) => updateStep(index, event.target.value)}
                onClick={() => setActiveStep(index)}
                className="w-24 bg-transparent text-xs font-semibold outline-none disabled:cursor-not-allowed"
              />
              <button
                type="button"
                aria-label={`Show step ${index + 1}`}
                onClick={() => setActiveStep(index)}
                className="absolute size-0 overflow-hidden"
              >
                Select step
              </button>
            </div>
          ))}
        </div>

        <div
          className={`overflow-hidden rounded-2xl border bg-[var(--surface)] shadow-sm transition ${
            isOver ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/20" : ""
          }`}
        >
          <div className="h-1.5" style={{ backgroundColor: schema.theme.primaryColor }} />
          <div className="border-b p-5 sm:p-7">
            {schema.theme.logoUrl && (
              <div
                role="img"
                aria-label="Form logo"
                className="mb-4 h-10 w-32 bg-contain bg-left bg-no-repeat"
                style={{ backgroundImage: `url("${schema.theme.logoUrl}")` }}
              />
            )}
            <input
              aria-label="Form title"
              disabled={disabled}
              value={schema.title}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full bg-transparent text-2xl font-bold tracking-tight outline-none placeholder:text-[var(--muted)] disabled:cursor-not-allowed"
            />
            <p className="mt-2 text-sm text-[var(--muted)]">
              A clear welcome helps attendees know they are in the right place.
            </p>
            {schema.steps.length > 1 && (
              <div className="mt-5">
                <div className="mb-2 flex justify-between text-[10px] font-semibold text-[var(--muted)]">
                  <span>{schema.steps[activeStep]}</span>
                  <span>
                    Step {activeStep + 1} of {schema.steps.length}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--background)]">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${((activeStep + 1) / schema.steps.length) * 100}%`,
                      backgroundColor: schema.theme.primaryColor,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          <div
            ref={setNodeRef}
            className="min-h-72 space-y-3 p-4 sm:p-7"
          >
            {visibleFields.length === 0 ? (
              <div className="flex min-h-60 flex-col items-center justify-center rounded-xl border border-dashed px-4 text-center">
                <span className="flex size-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Sparkles size={19} aria-hidden="true" />
                </span>
                <h2 className="mt-4 text-sm font-semibold">
                  Start with a question
                </h2>
                <p className="mt-1 max-w-xs text-xs leading-5 text-[var(--muted)]">
                  Drag a field from the palette, or add a quick email field.
                </p>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => addField("email")}
                    className="mt-4 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-white"
                  >
                    Add email field
                  </button>
                )}
              </div>
            ) : (
              <SortableContext
                items={visibleFields.map(({ field }) => field.id)}
                strategy={verticalListSortingStrategy}
              >
                {visibleFields.map(({ field }) => (
                  <SortableField
                    key={field.id}
                    field={field}
                    stepLabel={schema.steps[field.step] ?? "Registration"}
                    selected={field.id === selectedFieldId}
                    disabled={disabled}
                    onSelect={() => selectField(field.id)}
                    onDuplicate={() => duplicateField(field.id)}
                    onDelete={() => deleteField(field.id)}
                  />
                ))}
              </SortableContext>
            )}
            {visibleFields.length > 0 && !disabled && (
              <button
                type="button"
                onClick={() => addField("short_text")}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed py-3 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Plus size={15} aria-hidden="true" />
                Add another field
              </button>
            )}
          </div>
          <div className="border-t px-5 py-3 text-center text-[10px] text-[var(--muted)]">
            Powered by EventForge
          </div>
        </div>
      </div>
    </section>
  );
}
