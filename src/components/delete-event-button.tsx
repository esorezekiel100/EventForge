"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteEventAction } from "@/app/actions/event-actions";

export function DeleteEventButton({
  eventId,
  eventTitle,
}: {
  eventId: string;
  eventTitle: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function removeEvent() {
    if (
      !window.confirm(
        `Delete "${eventTitle}"? It will be removed from Overview, and its registration data will be preserved.`,
      )
    ) {
      return;
    }

    setPending(true);
    setError("");
    try {
      const result = await deleteEventAction({ eventId });
      if (result.error || !result.data) {
        setError(result.error ?? "The event could not be deleted.");
        return;
      }
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The event could not be deleted.",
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
        onClick={() => void removeEvent()}
        className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
      >
        {pending ? "Deleting..." : "Delete event"}
      </button>
    </div>
  );
}
