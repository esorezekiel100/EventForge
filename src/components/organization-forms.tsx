"use client";

import { useActionState } from "react";
import {
  addMemberAction,
  createOrganizationAction,
  updateMemberAction,
  type ActionState,
} from "@/app/actions/organization-actions";
import type { MembershipRole } from "@prisma/client";

const initialState: ActionState = {};

export function CreateOrganizationForm() {
  const [state, action, pending] = useActionState(
    createOrganizationAction,
    initialState,
  );
  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row">
      <label className="sr-only" htmlFor="organization-name">
        Organization name
      </label>
      <input
        id="organization-name"
        name="name"
        required
        minLength={2}
        maxLength={80}
        placeholder="e.g. Northstar Events"
        className="min-w-0 flex-1 rounded-xl border bg-[var(--surface)] px-4 py-3 text-sm outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15"
      />
      <button
        disabled={pending}
        className="rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Creating..." : "Create organization"}
      </button>
      <ActionFeedback state={state} />
    </form>
  );
}

export function AddMemberForm({ organizationId }: { organizationId: string }) {
  const [state, action, pending] = useActionState(
    addMemberAction,
    initialState,
  );
  return (
    <form
      action={action}
      className="grid gap-3 rounded-2xl border bg-[var(--surface)] p-4 sm:grid-cols-[1fr_180px_auto]"
    >
      <input type="hidden" name="organizationId" value={organizationId} />
      <label className="sr-only" htmlFor="member-email">
        Member email address
      </label>
      <input
        id="member-email"
        name="email"
        required
        type="email"
        placeholder="Email address for an existing EventForge account"
        className="min-w-0 rounded-xl border bg-[var(--background)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/15"
      />
      <label className="sr-only" htmlFor="member-role">
        Member role
      </label>
      <select
        id="member-role"
        name="role"
        defaultValue="EDITOR"
        className="rounded-xl border bg-[var(--background)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
      >
        <option value="EDITOR">Editor</option>
        <option value="VIEWER">Viewer</option>
        <option value="CHECKIN">Check-in staff</option>
      </select>
      <button
        disabled={pending}
        className="rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Adding..." : "Add member"}
      </button>
      {(state.error || state.success) && (
        <p
          role={state.error ? "alert" : "status"}
          className={`text-sm sm:col-span-3 ${state.error ? "text-red-600" : "text-emerald-700"}`}
        >
          {state.error ?? state.success}
        </p>
      )}
    </form>
  );
}

export function MemberRoleForm({
  organizationId,
  membershipId,
  role,
}: {
  organizationId: string;
  membershipId: string;
  role: MembershipRole;
}) {
  return (
    <form className="flex items-center gap-2">
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="membershipId" value={membershipId} />
      <select
        name="role"
        aria-label="Team member role"
        defaultValue={role}
        className="rounded-lg border bg-[var(--surface)] px-2.5 py-2 text-xs font-medium"
      >
        <option value="OWNER">Owner</option>
        <option value="EDITOR">Editor</option>
        <option value="VIEWER">Viewer</option>
        <option value="CHECKIN">Check-in staff</option>
      </select>
      <button
        formAction={updateMemberAction}
        className="rounded-lg border px-2.5 py-2 text-xs font-medium hover:bg-[var(--background)]"
      >
        Save
      </button>
    </form>
  );
}

function ActionFeedback({ state }: { state: ActionState }) {
  if (!state.error && !state.success) return null;
  return (
    <p
      role={state.error ? "alert" : "status"}
      className={`self-center text-sm ${state.error ? "text-red-600" : "text-emerald-700"}`}
    >
      {state.error ?? state.success}
    </p>
  );
}
