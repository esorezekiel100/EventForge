"use client";

import {
  AlignLeft,
  AtSign,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  FileUp,
  Hash,
  Heading2,
  ListChecks,
  Phone,
  PenLine,
  Star,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import { useDraggable } from "@dnd-kit/core";
import type { FormFieldType } from "@/features/forms/schema";
import { useEditorState } from "@/components/form-builder/editor-context";

const fieldGroups: {
  label: string;
  fields: { type: FormFieldType; label: string; icon: LucideIcon }[];
}[] = [
  {
    label: "Contact",
    fields: [
      { type: "short_text", label: "Short text", icon: AlignLeft },
      { type: "long_text", label: "Long text", icon: AlignLeft },
      { type: "email", label: "Email", icon: AtSign },
      { type: "phone", label: "Phone", icon: Phone },
      { type: "number", label: "Number", icon: Hash },
    ],
  },
  {
    label: "Choices",
    fields: [
      { type: "dropdown", label: "Dropdown", icon: ChevronDown },
      { type: "radio", label: "Radio buttons", icon: Check },
      { type: "checkbox", label: "Checkboxes", icon: Check },
      { type: "multi_select", label: "Multi-select", icon: ListChecks },
    ],
  },
  {
    label: "Date & uploads",
    fields: [
      { type: "date", label: "Date", icon: CalendarDays },
      { type: "time", label: "Time", icon: Clock3 },
      { type: "file_upload", label: "File upload", icon: FileUp },
      { type: "rating", label: "Rating", icon: Star },
      { type: "signature", label: "Signature", icon: PenLine },
      { type: "section_header", label: "Section header", icon: Heading2 },
    ],
  },
  {
    label: "Event",
    fields: [
      { type: "ticket_selector", label: "Ticket selector", icon: Ticket },
      { type: "session_picker", label: "Session picker", icon: CalendarDays },
    ],
  },
];

export function FieldPalette({ disabled }: { disabled: boolean }) {
  const addField = useEditorState((state) => state.addField);

  return (
    <aside className="border-b bg-[var(--surface)] p-4 lg:overflow-y-auto lg:border-b-0 lg:border-r">
      <div className="mb-4">
        <h2 className="text-sm font-bold">Add a field</h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          Drag to the canvas or click to add.
        </p>
      </div>
      <div className="space-y-5">
        {fieldGroups.map((group) => (
          <section key={group.label}>
            <h3 className="mb-2 px-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
              {group.label}
            </h3>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {group.fields.map((field) => (
                <PaletteField
                  key={field.type}
                  {...field}
                  disabled={disabled}
                  onAdd={() => addField(field.type)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </aside>
  );
}

function PaletteField({
  type,
  label,
  icon: Icon,
  disabled,
  onAdd,
}: {
  type: FormFieldType;
  label: string;
  icon: LucideIcon;
  disabled: boolean;
  onAdd: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette:${type}`,
    data: { fieldType: type },
    disabled,
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      disabled={disabled}
      onClick={onAdd}
      className={`flex min-h-10 items-center gap-2.5 rounded-lg border bg-[var(--surface)] px-2.5 text-left text-xs font-medium transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] disabled:cursor-not-allowed disabled:opacity-50 ${
        isDragging ? "opacity-40" : ""
      }`}
    >
      <Icon size={15} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
