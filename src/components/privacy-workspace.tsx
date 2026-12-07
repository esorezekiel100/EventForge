"use client";

import { useState } from "react";
import { deletePersonalDataAction, exportPersonalDataAction } from "@/app/actions/privacy-actions";

export function PrivacyWorkspace() {
  const [message, setMessage] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function exportData() {
    const result = await exportPersonalDataAction();
    if (result.error) {
      setMessage(result.error);
      return;
    }
    const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "eventforge-personal-data.json";
    link.click();
    URL.revokeObjectURL(url);
    setMessage("Your personal data export has been downloaded.");
  }

  async function deleteData() {
    const result = await deletePersonalDataAction();
    if (result.error) setMessage(result.error);
    else window.location.assign("/sign-in");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-sm font-semibold text-[var(--accent)]">Privacy</p>
        <h1 className="mt-2 text-3xl font-bold">Your data</h1>
      </div>
      {message && <p role="status" className="rounded-lg border px-3 py-2 text-sm">{message}</p>}
      <section className="rounded-2xl border bg-[var(--surface)] p-5">
        <h2 className="font-semibold">Export</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">Download a JSON copy of the personal data stored for your account.</p>
        <button type="button" onClick={() => void exportData()} className="mt-4 rounded-lg border px-4 py-2.5 text-sm font-semibold">Download my data</button>
      </section>
      <section className="rounded-2xl border border-red-200 p-5">
        <h2 className="font-semibold text-red-700">Delete account data</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">This is permanent and removes organization memberships, sign-in sessions, and personal attendee details.</p>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={confirmDelete} onChange={(event) => setConfirmDelete(event.target.checked)} />
          I understand this cannot be undone
        </label>
        <button type="button" disabled={!confirmDelete} onClick={() => void deleteData()} className="mt-4 rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">Delete my data</button>
      </section>
    </div>
  );
}
