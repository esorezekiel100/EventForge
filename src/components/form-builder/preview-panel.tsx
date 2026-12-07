"use client";

import {
  ArrowLeft,
  ArrowRight,
  Monitor,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import { useState } from "react";
import { useEditorState } from "@/components/form-builder/editor-context";
import type {
  FormFieldDefinition,
  FormFieldType,
  FormTheme,
} from "@/features/forms/schema";
import type { PreviewDevice } from "@/features/builder/store";

const fontFamilies: Record<FormTheme["fontFamily"], string> = {
  system: "Arial, Helvetica, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Courier New', monospace",
};

const deviceWidths: Record<PreviewDevice, string> = {
  desktop: "max-w-3xl",
  tablet: "max-w-2xl",
  mobile: "max-w-sm",
};

export function PreviewPanel({ onClose }: { onClose: () => void }) {
  const schema = useEditorState((state) => state.schema);
  const device = useEditorState((state) => state.previewDevice);
  const setDevice = useEditorState((state) => state.setPreviewDevice);
  const [step, setStep] = useState(0);
  const visibleFields = schema.fields.filter((field) => field.step === step);

  function moveStep(direction: number) {
    setStep((current) =>
      Math.max(0, Math.min(schema.steps.length - 1, current + direction)),
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="form-preview-title"
      className="fixed inset-0 z-50 flex flex-col bg-[var(--background)]"
    >
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b bg-[var(--surface)] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--background)]"
            aria-label="Close preview"
          >
            <X size={18} aria-hidden="true" />
          </button>
          <div>
            <h2 id="form-preview-title" className="text-sm font-bold">
              Live preview
            </h2>
            <p className="text-[10px] text-[var(--muted)]">
              See how your form appears to attendees.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-[var(--background)] p-1">
          <DeviceButton
            label="Desktop"
            selected={device === "desktop"}
            onClick={() => setDevice("desktop")}
          >
            <Monitor size={15} aria-hidden="true" />
          </DeviceButton>
          <DeviceButton
            label="Tablet"
            selected={device === "tablet"}
            onClick={() => setDevice("tablet")}
          >
            <Tablet size={15} aria-hidden="true" />
          </DeviceButton>
          <DeviceButton
            label="Mobile"
            selected={device === "mobile"}
            onClick={() => setDevice("mobile")}
          >
            <Smartphone size={15} aria-hidden="true" />
          </DeviceButton>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8">
        <div
          className={`mx-auto w-full transition-all ${deviceWidths[device]}`}
          style={{
            fontFamily: fontFamilies[schema.theme.fontFamily],
          }}
        >
          <div
            className="overflow-hidden rounded-2xl border shadow-sm"
            style={{ backgroundColor: schema.theme.backgroundColor }}
          >
            {schema.theme.coverImageUrl ? (
              <div
                role="img"
                aria-label="Form cover image"
                className="h-36 bg-cover bg-center sm:h-48"
                style={{
                  backgroundImage: `url("${schema.theme.coverImageUrl}")`,
                }}
              />
            ) : (
              <div
                className="h-2"
                style={{ backgroundColor: schema.theme.primaryColor }}
              />
            )}
            <div className="space-y-5 p-5 sm:p-9">
              {schema.theme.logoUrl && (
                <div
                  role="img"
                  aria-label="Form logo"
                  className="h-10 w-36 bg-contain bg-left bg-no-repeat"
                  style={{
                    backgroundImage: `url("${schema.theme.logoUrl}")`,
                  }}
                />
              )}
              <div>
                <h1 className="text-2xl font-bold tracking-tight">
                  {schema.title || "Untitled form"}
                </h1>
                {schema.steps.length > 1 && (
                  <div className="mt-4">
                    <div className="mb-2 flex justify-between text-xs text-slate-500">
                      <span>{schema.steps[step]}</span>
                      <span>
                        Step {step + 1} of {schema.steps.length}
                      </span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${((step + 1) / schema.steps.length) * 100}%`,
                          backgroundColor: schema.theme.primaryColor,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {visibleFields.length === 0 ? (
                <p className="rounded-xl border border-dashed p-6 text-center text-sm text-slate-500">
                  Add a field to preview it here.
                </p>
              ) : (
                visibleFields.map((field) => (
                  <PreviewField
                    key={field.id}
                    field={field}
                    primaryColor={schema.theme.primaryColor}
                  />
                ))
              )}

              <div className="flex justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={step === 0}
                  onClick={() => moveStep(-1)}
                  className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:invisible"
                >
                  <ArrowLeft size={15} aria-hidden="true" /> Back
                </button>
                <button
                  type="button"
                  onClick={() =>
                    step < schema.steps.length - 1 ? moveStep(1) : onClose()
                  }
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white"
                  style={{ backgroundColor: schema.theme.primaryColor }}
                >
                  {step < schema.steps.length - 1 ? "Continue" : "Submit"}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
              <p className="text-center text-[10px] text-slate-400">
                Powered by EventForge
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DeviceButton({
  label,
  selected,
  onClick,
  children,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={`${label} preview`}
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-lg p-2 ${
        selected
          ? "bg-[var(--surface)] text-[var(--accent)] shadow-sm"
          : "text-[var(--muted)] hover:text-[var(--foreground)]"
      }`}
    >
      {children}
    </button>
  );
}

function PreviewField({
  field,
  primaryColor,
}: {
  field: FormFieldDefinition;
  primaryColor: string;
}) {
  if (field.type === "section_header") {
    return (
      <div className="border-b border-slate-200 pb-2 pt-2">
        <h2 className="text-lg font-bold text-slate-900">{field.label}</h2>
        {field.description && (
          <p className="mt-1 text-sm text-slate-600">{field.description}</p>
        )}
      </div>
    );
  }

  return (
    <label className="block space-y-2 text-sm font-semibold text-slate-900">
      <span>
        {field.label}
        {field.required && <span className="ml-1 text-red-600">*</span>}
      </span>
      {field.description && (
        <span className="block text-xs font-normal text-slate-500">
          {field.description}
        </span>
      )}
      <FieldControl field={field} primaryColor={primaryColor} />
    </label>
  );
}

function FieldControl({
  field,
  primaryColor,
}: {
  field: FormFieldDefinition;
  primaryColor: string;
}) {
  const base =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 placeholder:text-slate-400 focus:border-[var(--preview-accent)] focus:outline-none";
  const style = { "--preview-accent": primaryColor } as React.CSSProperties;

  if (field.type === "long_text") {
    return (
      <textarea
        rows={3}
        placeholder={field.placeholder}
        disabled
        className={`${base} resize-y`}
        style={style}
      />
    );
  }
  if (field.type === "dropdown" || field.type === "ticket_selector" || field.type === "session_picker") {
    return (
      <select disabled className={base} style={style} defaultValue="">
        <option value="">{field.placeholder || "Select an option"}</option>
        {field.options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    );
  }
  if (field.type === "radio" || field.type === "checkbox" || field.type === "multi_select") {
    return (
      <span className="block space-y-2 pt-1">
        {field.options.map((option) => (
          <span key={option} className="flex items-center gap-2 font-normal">
            <input
              type={field.type === "radio" ? "radio" : "checkbox"}
              disabled
              style={{ accentColor: primaryColor }}
            />
            {option}
          </span>
        ))}
      </span>
    );
  }
  if (field.type === "rating") {
    return (
      <span className="flex gap-2 pt-1 text-xl text-amber-400" aria-label="Rating">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} aria-hidden="true">★</span>
        ))}
      </span>
    );
  }
  if (field.type === "signature") {
    return (
      <span className="flex h-16 items-end border-b-2 border-dashed border-slate-300 text-xs font-normal text-slate-400">
        Sign here
      </span>
    );
  }
  if (field.type === "file_upload") {
    return (
      <span className="flex min-h-20 items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs font-normal text-slate-500">
        Choose a file or drop it here
      </span>
    );
  }

  const inputType: Partial<Record<FormFieldType, string>> = {
    email: "email",
    phone: "tel",
    number: "number",
    date: "date",
    time: "time",
  };
  return (
    <input
      type={inputType[field.type] ?? "text"}
      placeholder={field.placeholder}
      disabled
      className={base}
      style={style}
    />
  );
}
