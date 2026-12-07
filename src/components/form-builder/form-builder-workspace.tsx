"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  type DragEndEvent,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BuilderToolbar,
  type SaveState,
} from "@/components/form-builder/builder-toolbar";
import {
  EditorStoreProvider,
  useEditorState,
} from "@/components/form-builder/editor-context";
import { FieldPalette } from "@/components/form-builder/field-palette";
import { FormCanvas } from "@/components/form-builder/form-canvas";
import { PreviewPanel } from "@/components/form-builder/preview-panel";
import { PropertiesPanel } from "@/components/form-builder/properties-panel";
import {
  createFormEditorStore,
  type FormEditorStore,
} from "@/features/builder/store";
import {
  formFieldTypeSchema,
  type FormDefinition,
} from "@/features/forms/schema";
import {
  publishFormAction,
  saveFormDraftAction,
} from "@/app/actions/form-actions";

type FormRecord = {
  id: string;
  title: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  canEdit: boolean;
  draftVersion: number;
  publishedVersion: number | null;
  schema: FormDefinition;
};

export function FormBuilderWorkspace({ form }: { form: FormRecord }) {
  const [store] = useState<FormEditorStore>(() =>
    createFormEditorStore(form.schema),
  );

  return (
    <EditorStoreProvider store={store}>
      <BuilderWorkspace form={form} />
    </EditorStoreProvider>
  );
}

function BuilderWorkspace({ form }: { form: FormRecord }) {
  const schema = useEditorState((state) => state.schema);
  const addField = useEditorState((state) => state.addField);
  const moveField = useEditorState((state) => state.moveField);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const saveMutation = useMutation({ mutationFn: saveFormDraftAction });
  const saveDraft = saveMutation.mutateAsync;
  const publishMutation = useMutation({ mutationFn: publishFormAction });
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [formStatus, setFormStatus] = useState(form.status);
  const [draftVersion, setDraftVersion] = useState(form.draftVersion);
  const [publishedVersion, setPublishedVersion] = useState(
    form.publishedVersion,
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [message, setMessage] = useState("");
  const latestSchema = useRef(schema);
  const lastSaved = useRef(JSON.stringify(form.schema));
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  latestSchema.current = schema;

  const enqueueSave = useCallback(
    (snapshot: FormDefinition) => {
      const task = saveQueue.current
        .catch(() => undefined)
        .then(async () => {
          const result = await saveDraft({
            formId: form.id,
            schema: snapshot,
          });
          if (result.error || !result.data) {
            throw new Error(result.error ?? "Unable to save this draft.");
          }
          const snapshotSignature = JSON.stringify(snapshot);
          lastSaved.current = snapshotSignature;
          if (JSON.stringify(latestSchema.current) === snapshotSignature) {
            setSaveState("saved");
          }
        });
      saveQueue.current = task.then(
        () => undefined,
        () => undefined,
      );
      return task;
    },
    [form.id, saveDraft],
  );

  useEffect(() => {
    if (!form.canEdit) return;
    const snapshot = schema;
    const signature = JSON.stringify(snapshot);
    if (signature === lastSaved.current) return;

    setSaveState("saving");
    setMessage("");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void enqueueSave(snapshot).catch((error: unknown) => {
        setSaveState("error");
        setMessage(
          error instanceof Error ? error.message : "Autosave failed.",
        );
      });
    }, 750);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [enqueueSave, form.canEdit, schema]);

  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    },
    [],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const paletteType = formFieldTypeSchema.safeParse(
        active.data.current?.fieldType,
      );
      if (paletteType.success) {
        addField(
          paletteType.data,
          over.id === "form-canvas" ? undefined : String(over.id),
        );
        return;
      }

      moveField(String(active.id), String(over.id));
    },
    [addField, moveField],
  );

  async function handlePublish() {
    if (!form.canEdit) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setMessage("");
    setSaveState("saving");

    try {
      await enqueueSave(latestSchema.current);
      const result = await publishMutation.mutateAsync({ formId: form.id });
      if (result.error || !result.data) {
        throw new Error(result.error ?? "Unable to publish this form.");
      }
      setFormStatus("PUBLISHED");
      setPublishedVersion(result.data.publishedVersion);
      setDraftVersion(result.data.draftVersion);
      setSaveState("saved");
      setMessage(
        `Version ${result.data.publishedVersion} is published. Further edits are saved as a new draft.`,
      );
    } catch (error) {
      setSaveState("error");
      setMessage(
        error instanceof Error ? error.message : "Unable to publish this form.",
      );
    }
  }

  return (
    <div className="-mx-5 -my-8 min-h-[calc(100vh-72px)] bg-[var(--background)] sm:-mx-8 sm:-my-10">
      <BuilderToolbar
        title={form.title}
        formStatus={formStatus}
        publishedVersion={publishedVersion}
        draftVersion={draftVersion}
        saveState={saveState}
        canEdit={form.canEdit}
        publishPending={publishMutation.isPending}
        onPreview={() => setPreviewOpen(true)}
        onPublish={() => void handlePublish()}
      />
      {message && (
        <p
          role={saveState === "error" ? "alert" : "status"}
          className={`border-b px-5 py-2 text-xs ${
            saveState === "error"
              ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
              : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
          }`}
        >
          {message}
        </p>
      )}
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="grid min-h-[calc(100vh-150px)] grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[230px_minmax(0,1fr)_300px]">
          <FieldPalette disabled={!form.canEdit} />
          <FormCanvas disabled={!form.canEdit} />
          <PropertiesPanel disabled={!form.canEdit} />
        </div>
      </DndContext>
      {previewOpen && <PreviewPanel onClose={() => setPreviewOpen(false)} />}
    </div>
  );
}
