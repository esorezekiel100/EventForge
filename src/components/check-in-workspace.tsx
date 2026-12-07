"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Search, Undo2, UserCheck } from "lucide-react";
import {
  checkInAttendeeAction,
  undoCheckInAction,
} from "@/app/actions/attendee-actions";

type Registration = {
  id: string;
  status: string;
  event: { id: string; title: string };
  attendees: Array<{
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    checkIns: Array<{ id: string }>;
  }>;
};

export function CheckInWorkspace({
  organizationId,
  events,
  eventId,
  registrations,
  canCheckIn,
}: {
  organizationId: string;
  events: Array<{ id: string; title: string }>;
  eventId?: string;
  registrations: Registration[];
  canCheckIn: boolean;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [selectedEvent, setSelectedEvent] = useState(eventId ?? "");
  const [query, setQuery] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [message, setMessage] = useState("");
  const [offlineQueue, setOfflineQueue] = useState<string[]>([]);
  const [loadedQueueKey, setLoadedQueueKey] = useState("");
  const [isOnline, setIsOnline] = useState(true);
  const cameraActiveRef = useRef(false);
  const queueKey = `eventforge-checkin-queue:${organizationId}:${selectedEvent}`;

  useEffect(() => {
    let stored = localStorage.getItem(queueKey);
    const legacyQueueKey = "eventforge-checkin-queue";
    if (!stored && selectedEvent) {
      stored = localStorage.getItem(legacyQueueKey);
      if (stored) {
        localStorage.setItem(queueKey, stored);
        localStorage.removeItem(legacyQueueKey);
      }
    }
    if (!stored) {
      setOfflineQueue([]);
      setLoadedQueueKey(queueKey);
      return;
    }
    try {
      const parsed: unknown = JSON.parse(stored);
      if (
        !Array.isArray(parsed) ||
        !parsed.every((item) => typeof item === "string")
      ) {
        throw new Error("Invalid queue");
      }
      setOfflineQueue([...new Set(parsed)]);
    } catch {
      localStorage.removeItem(queueKey);
      setOfflineQueue([]);
      setMessage("Saved offline check-ins could not be read and were cleared.");
    }
    setLoadedQueueKey(queueKey);
  }, [queueKey, selectedEvent]);

  useEffect(() => {
    if (loadedQueueKey !== queueKey) return;
    if (offlineQueue.length === 0) localStorage.removeItem(queueKey);
    else localStorage.setItem(queueKey, JSON.stringify(offlineQueue));
  }, [loadedQueueKey, offlineQueue, queueKey]);

  const stopCamera = useCallback(() => {
    cameraActiveRef.current = false;
    const stream = videoRef.current?.srcObject;
    if (stream instanceof MediaStream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        setMessage("Offline support could not be enabled in this browser.");
      });
    }
  }, []);

  useEffect(() => {
    const updateOnlineState = () => setIsOnline(navigator.onLine);
    updateOnlineState();
    window.addEventListener("online", updateOnlineState);
    window.addEventListener("offline", updateOnlineState);
    return () => {
      window.removeEventListener("online", updateOnlineState);
      window.removeEventListener("offline", updateOnlineState);
    };
  }, []);

  useEffect(() => {
    setSelectedEvent(eventId ?? "");
    stopCamera();
  }, [eventId, stopCamera]);

  useEffect(
    () => () => {
      cameraActiveRef.current = false;
      const stream = videoRef.current?.srcObject;
      if (stream instanceof MediaStream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    },
    [],
  );

  async function checkIn(attendeeId: string) {
    if (!selectedEvent) return false;
    if (!navigator.onLine) {
      setOfflineQueue((current) => [...new Set([...current, attendeeId])]);
      setMessage("Offline: check-in queued.");
      return true;
    }
    const result = await checkInAttendeeAction({
      organizationId,
      attendeeId,
      eventId: selectedEvent,
      method: "MANUAL",
    });
    setMessage(result.error ?? result.success ?? "");
    if (!result.error) router.refresh();
    return !result.error;
  }

  async function undo(attendeeId: string) {
    if (!selectedEvent) return;
    const result = await undoCheckInAction({
      organizationId,
      attendeeId,
      eventId: selectedEvent,
    });
    setMessage(result.error ?? result.success ?? "");
    router.refresh();
  }

  async function toggleCamera() {
    if (cameraActiveRef.current) {
      stopCamera();
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMessage("Camera access is not available in this browser.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (!videoRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      cameraActiveRef.current = true;
      setCameraOn(true);
      setMessage("Camera ready. Point it at an EventForge ticket QR code.");

      const barcodeApi = (
        window as typeof window & {
          BarcodeDetector?: new (options: { formats: string[] }) => {
            detect(
              source: HTMLVideoElement,
            ): Promise<Array<{ rawValue: string }>>;
          };
        }
      ).BarcodeDetector;
      if (!barcodeApi) {
        setMessage(
          "This browser cannot scan QR codes. Use manual check-in instead.",
        );
        return;
      }
      const detector = new barcodeApi({ formats: ["qr_code"] });
      const detectLoop = async () => {
        if (!cameraActiveRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes[0]?.rawValue) {
            let payload: { eventId?: string; attendeeId?: string } | undefined;
            try {
              payload = JSON.parse(codes[0].rawValue) as {
                eventId?: string;
                attendeeId?: string;
              };
            } catch {
              setMessage("The scanned code is not an EventForge ticket.");
            }
            if (payload?.eventId && payload.eventId !== selectedEvent) {
              setMessage("This ticket is for a different event.");
            } else if (
              payload?.attendeeId &&
              (await checkIn(payload.attendeeId))
            ) {
              stopCamera();
              return;
            }
          }
        } catch {
          setMessage("The camera could not read this QR code.");
        }
        if (cameraActiveRef.current) {
          requestAnimationFrame(() => void detectLoop());
        }
      };
      requestAnimationFrame(() => void detectLoop());
    } catch {
      setMessage("Camera access was unavailable.");
      stopCamera();
    }
  }

  async function syncQueue() {
    if (!selectedEvent || offlineQueue.length === 0) return;
    if (!isOnline) {
      setMessage(
        "You are still offline. Check-ins will sync when your connection returns.",
      );
      return;
    }
    const failed: string[] = [];
    let synced = 0;
    for (const attendeeId of offlineQueue) {
      const result = await checkInAttendeeAction({
        organizationId,
        attendeeId,
        eventId: selectedEvent,
        method: "QR",
      });
      if (result.error) failed.push(attendeeId);
      else synced += 1;
    }
    setOfflineQueue(failed);
    setMessage(
      failed.length
        ? `Synced ${synced} check-in(s); ${failed.length} remain queued because they could not be checked in.`
        : `Synced ${synced} offline check-in(s).`,
    );
    if (synced > 0) router.refresh();
  }

  const attendees = registrations.flatMap((registration) =>
    registration.attendees.map((attendee) => ({
      ...attendee,
      registrationStatus: registration.status,
    })),
  );
  const filtered = attendees.filter((attendee) => {
    const term = query.toLowerCase();
    return (
      !term ||
      attendee.firstName?.toLowerCase().includes(term) ||
      attendee.lastName?.toLowerCase().includes(term) ||
      attendee.email?.toLowerCase().includes(term)
    );
  });

  if (events.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-bold">
          Create an event to start check-in
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
          Events created with a registration form will appear here with attendee
          check-in tools.
        </p>
        <Link
          href={`/forms?organization=${organizationId}`}
          className="mt-5 inline-flex rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white"
        >
          Create a form
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-[var(--accent)]">Check-in</p>
        <h1 className="mt-2 text-3xl font-bold">Welcome desk</h1>
      </div>
      <div
        className={`grid gap-3 ${canCheckIn ? "md:grid-cols-[1fr_auto_auto]" : ""}`}
      >
        <select
          value={selectedEvent}
          onChange={(event) => {
            setSelectedEvent(event.target.value);
            router.push(
              `/check-in?organization=${organizationId}&event=${event.target.value}`,
            );
          }}
          className="rounded-xl border bg-[var(--surface)] px-3 py-3 text-sm"
        >
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.title}
            </option>
          ))}
        </select>
        {canCheckIn ? (
          <>
            <button
              type="button"
              onClick={() => void toggleCamera()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold"
            >
              <Camera size={16} /> {cameraOn ? "Stop camera" : "Scan QR"}
            </button>
            <button
              type="button"
              onClick={() => void syncQueue()}
              disabled={offlineQueue.length === 0 || !isOnline}
              className="rounded-xl border px-4 py-3 text-sm font-semibold disabled:opacity-40"
            >
              Sync {offlineQueue.length || ""}
            </button>
          </>
        ) : (
          <p className="text-sm text-[var(--muted)]">
            Your role allows you to view attendees, but not check them in.
          </p>
        )}
      </div>
      {cameraOn && (
        <video
          ref={videoRef}
          muted
          playsInline
          className="mx-auto aspect-video w-full max-w-xl rounded-2xl bg-black object-cover"
        />
      )}
      <label className="flex items-center gap-2 rounded-xl border bg-[var(--surface)] px-3">
        <Search size={16} className="text-[var(--muted)]" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search attendee name or email"
          className="w-full bg-transparent py-3 text-sm outline-none"
        />
      </label>
      {message && (
        <p role="status" className="rounded-lg border px-3 py-2 text-sm">
          {message}
        </p>
      )}
      {offlineQueue.length > 0 && (
        <p className="text-xs text-amber-700">
          {offlineQueue.length} offline check-in(s) queued.
        </p>
      )}
      <div className="space-y-2">
        {filtered.map((attendee) => {
          const checkedIn = attendee.checkIns.length > 0;
          const name =
            [attendee.firstName, attendee.lastName].filter(Boolean).join(" ") ||
            attendee.email ||
            "Unnamed attendee";
          return (
            <article
              key={attendee.id}
              className="flex items-center justify-between gap-3 rounded-xl border bg-[var(--surface)] p-4"
            >
              <div>
                <p className="font-semibold">{name}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {attendee.email ?? "No email"} · {attendee.registrationStatus}
                </p>
              </div>
              {canCheckIn && checkedIn ? (
                <button
                  type="button"
                  onClick={() => void undo(attendee.id)}
                  className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold"
                >
                  <Undo2 size={14} /> Undo
                </button>
              ) : canCheckIn ? (
                <button
                  type="button"
                  onClick={() => void checkIn(attendee.id)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-white"
                >
                  <UserCheck size={14} /> Check in
                </button>
              ) : null}
            </article>
          );
        })}
        {filtered.length === 0 && (
          <div className="rounded-xl border border-dashed p-10 text-center text-sm text-[var(--muted)]">
            No matching attendees.
          </div>
        )}
      </div>
    </div>
  );
}
