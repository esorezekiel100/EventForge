"use client";

import {
  Copy,
  GripVertical,
  Trash2,
} from "lucide-react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { FormFieldDefinition } from "@/features/forms/schema";

export function SortableField({
  field,
  stepLabel,
  selected,
  disabled,
  onSelect,
  onDuplicate,
  onDelete,
}: {
  field: FormFieldDefinition;
  stepLabel: string;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.id, disabled });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  const isSection = field.type === "section_header";

  return (
    <article
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      className={`group relative rounded-xl border bg-[var(--surface)] p-4 transition ${
        selected
          ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/10"
          : "hover:border-[var(--accent)]/50"
      } ${isDragging ? "z-10 opacity-50 shadow-lg" : ""}`}
    >
      <div className="absolute -left-2 top-1/2 flex -translate-y-1/2 flex-col gap-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
        <button
          type="button"
          {...attributes}
          {...listeners}
          disabled={disabled}
          aria-label={`Reorder ${field.label}`}
          className="cursor-grab rounded-md bg-[var(--surface)] p-1 text-[var(--muted)] shadow-sm disabled:cursor-not-allowed"
        >
          <GripVertical size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {isSection ? (
            <h3 className="text-lg font-bold">{field.label}</h3>
          ) : (
            <label className="text-sm font-semibold">
              {field.label}
              {field.required && (
                <span className="ml-1 text-red-500" aria-label="required">
                  *
                </span>
              )}
            </label>
          )}
          {field.description && (
            <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
              {field.description}
            </p>
          )}
          {!isSection && (
            <FieldAnswerPreview field={field} />
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--background)] px-2 py-1 text-[10px] font-medium capitalize text-[var(--muted)]">
              {field.type.replaceAll("_", " ")}
            </span>
            <span className="rounded-full bg-[var(--background)] px-2 py-1 text-[10px] font-medium text-[var(--muted)]">
              {stepLabel}
            </span>
            {field.condition && (
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--accent)]">
                Conditional
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 gap-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
          <button
            type="button"
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation();
              onDuplicate();
            }}
            aria-label={`Duplicate ${field.label}`}
            title="Duplicate field"
            className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)] disabled:opacity-40"
          >
            <Copy size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
            aria-label={`Delete ${field.label}`}
            title="Delete field"
            className="rounded-lg p-2 text-[var(--muted)] hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:hover:bg-red-950"
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

function FieldAnswerPreview({ field }: { field: FormFieldDefinition }) {
  const className =
    "mt-3 flex min-h-10 w-full items-center rounded-lg border bg-[var(--background)] px-3 text-xs text-[var(--muted)]";

  if (field.type === "rating") {
    return (
      <div className="mt-3 flex gap-1 text-amber-400" aria-label="Rating scale">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} aria-hidden="true">
            ★
          </span>
        ))}
      </div>
    );
  }
  if (field.type === "signature") {
    return (
      <div className="mt-3 flex h-12 items-end border-b-2 border-dashed text-xs text-[var(--muted)]">
        Draw your signature
      </div>
    );
  }
  if (field.type === "checkbox" || field.type === "radio") {
    return (
      <div className="mt-3 space-y-2">
        {field.options.slice(0, 3).map((option) => (
          <div key={option} className="flex items-center gap-2 text-xs">
            <span className="size-4 rounded border" aria-hidden="true" />
            {option}
          </div>
        ))}
      </div>
    );
  }
  if (field.type === "dropdown" || field.type === "multi_select") {
    return (
      <div className={className}>
        {field.placeholder || "Select an option"}
      </div>
    );
  }
  if (
    field.type === "ticket_selector" ||
    field.type === "session_picker"
  ) {
    return (
      <div className={className}>
        {field.options[0] ?? "Available options will appear here"}
      </div>
    );
  }
  if (field.type === "file_upload") {
    return (
      <div className={`${className} justify-center border-dashed`}>
        Drop a file here or browse
      </div>
    );
  }

  return (
    <div className={className}>
      {field.placeholder || "Your answer"}
    </div>
  );
}
