"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Eye,
  LoaderCircle,
  Redo2,
  Undo2,
  Upload,
} from "lucide-react";
import { useEditorState } from "@/components/form-builder/editor-context";

export type SaveState = "saved" | "saving" | "error";

export function BuilderToolbar({
  title,
  formStatus,
  publishedVersion,
  draftVersion,
  saveState,
  canEdit,
  publishPending,
  onPreview,
  onPublish,
}: {
  title: string;
  formStatus: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  publishedVersion: number | null;
  draftVersion: number;
  saveState: SaveState;
  canEdit: boolean;
  publishPending: boolean;
  onPreview: () => void;
  onPublish: () => void;
}) {
  const schemaTitle = useEditorState((state) => state.schema.title);
  const pastCount = useEditorState((state) => state.past.length);
  const futureCount = useEditorState((state) => state.future.length);
  const undo = useEditorState((state) => state.undo);
  const redo = useEditorState((state) => state.redo);

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-[var(--surface)] px-4 py-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href="/forms"
          aria-label="Back to forms"
          className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)]"
        >
          <ArrowLeft size={17} aria-hidden="true" />
        </Link>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="max-w-56 truncate text-sm font-bold sm:max-w-xs">
              {schemaTitle || title}
            </h1>
            <span
              className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                formStatus === "PUBLISHED"
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                  : formStatus === "ARCHIVED"
                    ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
              }`}
            >
              {formStatus === "PUBLISHED"
                ? "Published"
                : formStatus === "ARCHIVED"
                  ? "Archived"
                  : "Draft"}
            </span>
          </div>
          <p
            role="status"
            className={`mt-0.5 flex items-center gap-1 text-[10px] ${
              saveState === "error" ? "text-red-600" : "text-[var(--muted)]"
            }`}
          >
            {saveState === "saving" ? (
              <LoaderCircle size={11} className="animate-spin" aria-hidden="true" />
            ) : saveState === "saved" ? (
              <Check size={11} className="text-emerald-600" aria-hidden="true" />
            ) : null}
            {saveState === "saving"
              ? "Saving changes…"
              : saveState === "error"
                ? "Autosave failed"
                : `Saved · draft v${draftVersion}${
                    publishedVersion ? ` · published v${publishedVersion}` : ""
                  }`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <div className="mr-1 hidden items-center border-r pr-2 sm:flex">
          <ToolbarButton
            label="Undo"
            onClick={undo}
            disabled={!canEdit || pastCount === 0}
          >
            <Undo2 size={16} aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Redo"
            onClick={redo}
            disabled={!canEdit || futureCount === 0}
          >
            <Redo2 size={16} aria-hidden="true" />
          </ToolbarButton>
        </div>
        <button
          type="button"
          onClick={onPreview}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition hover:bg-[var(--background)]"
        >
          <Eye size={15} aria-hidden="true" />
          <span className="hidden sm:inline">Preview</span>
        </button>
        <button
          type="button"
          onClick={onPublish}
          disabled={!canEdit || publishPending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4"
        >
          {publishPending ? (
            <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <Upload size={14} aria-hidden="true" />
          )}
          {formStatus === "PUBLISHED" ? "Publish update" : "Publish"}
        </button>
      </div>
      {!canEdit && (
        <p className="w-full text-xs text-amber-700">
          You have view-only access to this form.
        </p>
      )}
    </header>
  );
}

function ToolbarButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded-lg p-2 text-[var(--muted)] hover:bg-[var(--background)] hover:text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}
