"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Mail, Printer, Undo2, UserCheck } from "lucide-react";
import {
  checkInAttendeeAction,
  resendAttendeeTicketAction,
  undoCheckInAction,
} from "@/app/actions/attendee-actions";

type Registration = {
  id: string;
  status: string;
  quantity: number;
  createdAt: Date;
  event: { id: string; title: string; slug: string };
  ticketType: { id: string; name: string } | null;
  attendees: Array<{
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    checkIns: Array<{ id: string; checkedInAt: Date; method: string }>;
  }>;
};

export function AttendeeTable({
  organizationId,
  events,
  registrations,
  canCheckIn,
  canManageAttendees,
  initialEvent,
  initialStatus,
  initialSearch,
}: {
  organizationId: string;
  events: Array<{ id: string; title: string }>;
  registrations: Registration[];
  canCheckIn: boolean;
  canManageAttendees: boolean;
  initialEvent: string;
  initialStatus: string;
  initialSearch: string;
}) {
  const router = useRouter();
  const [eventId, setEventId] = useState(initialEvent);
  const [status, setStatus] = useState(initialStatus);
  const [search, setSearch] = useState(initialSearch);
  const [message, setMessage] = useState("");

  function applyFilters() {
    const params = new URLSearchParams({ organization: organizationId });
    if (eventId) params.set("event", eventId);
    if (status) params.set("status", status);
    if (search) params.set("search", search);
    router.push(`/attendees?${params.toString()}`);
  }

  async function checkIn(attendeeId: string, eventIdForAttendee: string) {
    const result = await checkInAttendeeAction({
      organizationId,
      attendeeId,
      eventId: eventIdForAttendee,
      method: "MANUAL",
    });
    setMessage(result.error ?? result.success ?? "");
    router.refresh();
  }

  async function undo(attendeeId: string, eventIdForAttendee: string) {
    const result = await undoCheckInAction({
      organizationId,
      attendeeId,
      eventId: eventIdForAttendee,
    });
    setMessage(result.error ?? result.success ?? "");
    router.refresh();
  }

  async function resend(attendeeId: string) {
    const result = await resendAttendeeTicketAction({ organizationId, attendeeId });
    setMessage(result.error ?? result.success ?? "");
  }

  return (
    <section className="space-y-4">
      <div className="grid gap-3 rounded-2xl border bg-[var(--surface)] p-4 md:grid-cols-[1fr_1fr_1fr_auto]">
        <select value={eventId} onChange={(event) => setEventId(event.target.value)} className="rounded-lg border bg-[var(--background)] px-3 py-2 text-sm">
          <option value="">All events</option>
          {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
        </select>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border bg-[var(--background)] px-3 py-2 text-sm">
          <option value="">All statuses</option>
          {["PENDING", "CONFIRMED", "CANCELLED", "REFUNDED", "WAITLISTED"].map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => event.key === "Enter" && applyFilters()} placeholder="Name or email" className="rounded-lg border bg-[var(--background)] px-3 py-2 text-sm" />
        <button type="button" onClick={applyFilters} className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white">Filter</button>
      </div>
      {message && <p role="status" className="rounded-lg border px-3 py-2 text-sm">{message}</p>}

      {registrations.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-12 text-center text-sm text-[var(--muted)]">No attendees match these filters.</div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-[var(--surface)]">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b text-xs uppercase text-[var(--muted)]">
              <tr>
                <th className="px-4 py-3">Attendee</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Ticket</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Check-in</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {registrations.flatMap((registration) =>
                (registration.attendees.length ? registration.attendees : [{ id: registration.id, firstName: null, lastName: null, email: null, checkIns: [] }]).map((attendee) => {
                  const checkedIn = attendee.checkIns.length > 0;
                  const name = [attendee.firstName, attendee.lastName].filter(Boolean).join(" ") || "Unnamed attendee";
                  return (
                    <tr key={attendee.id} className="border-b last:border-0">
                      <td className="px-4 py-3"><p className="font-semibold">{name}</p><p className="text-xs text-[var(--muted)]">{attendee.email ?? "No email"}</p></td>
                      <td className="px-4 py-3">{registration.event.title}</td>
                      <td className="px-4 py-3">{registration.ticketType?.name ?? "Registration"} × {registration.quantity}</td>
                      <td className="px-4 py-3"><span className="rounded-full bg-[var(--background)] px-2 py-1 text-xs">{registration.status}</span></td>
                      <td className="px-4 py-3">{checkedIn ? <span className="text-emerald-700">Checked in</span> : "Not checked in"}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {canManageAttendees && attendee.email && (
                            <button type="button" onClick={() => void resend(attendee.id)} title="Resend ticket" className="rounded-lg p-2 hover:bg-[var(--background)]"><Mail size={15} /></button>
                          )}
                          {canCheckIn && (checkedIn ? (
                            <button type="button" onClick={() => void undo(attendee.id, registration.event.id)} title="Undo check-in" className="rounded-lg p-2 hover:bg-[var(--background)]"><Undo2 size={15} /></button>
                          ) : (
                            <button type="button" onClick={() => void checkIn(attendee.id, registration.event.id)} title="Check in" className="rounded-lg p-2 text-[var(--accent)] hover:bg-[var(--accent-soft)]"><UserCheck size={15} /></button>
                          ))}
                          {attendee.id !== registration.id && (
                            <>
                              <a href={`/api/attendees/${attendee.id}/ticket`} title="Open ticket" className="rounded-lg p-2 hover:bg-[var(--background)]"><Download size={15} /></a>
                              <a href={`/api/attendees/${attendee.id}/badge`} title="Print name badge" target="_blank" rel="noreferrer" className="rounded-lg p-2 hover:bg-[var(--background)]"><Printer size={15} /></a>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
