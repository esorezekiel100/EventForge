"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteFormAction } from "@/app/actions/form-actions";

export function DeleteFormButton({
  formId,
  formTitle,
}: {
  formId: string;
  formTitle: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function removeForm() {
    if (
      !window.confirm(
        `Delete "${formTitle}"? The form will be hidden, but its registration data will be preserved.`,
      )
    ) {
      return;
    }

    setPending(true);
    setError("");
    try {
      const result = await deleteFormAction({ formId });
      if (result.error || !result.data) {
        setError(result.error ?? "The form could not be deleted.");
        return;
      }
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The form could not be deleted.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() => void removeForm()}
        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
      >
        {pending ? "Deleting..." : "Delete"}
      </button>
    </div>
  );
}
