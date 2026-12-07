"use server";

import { z } from "zod";
import {
  checkInAttendee,
  resendAttendeeTicket,
  undoCheckIn,
} from "@/server/attendee-service";

export type AttendeeActionResult = { error?: string; success?: string };

export async function checkInAttendeeAction(input: unknown): Promise<AttendeeActionResult> {
  try {
    await checkInAttendee(input);
    return { success: "Attendee checked in." };
  } catch (error) {
    return { error: error instanceof z.ZodError ? "Check the attendee details." : error instanceof Error ? error.message : "Unable to check in." };
  }
}

export async function undoCheckInAction(input: unknown): Promise<AttendeeActionResult> {
  try {
    await undoCheckIn(input);
    return { success: "Check-in removed." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to remove check-in." };
  }
}

export async function resendAttendeeTicketAction(input: unknown): Promise<AttendeeActionResult> {
  try {
    const result = await resendAttendeeTicket(input);
    return { success: `Ticket ready to resend to ${result.email}.` };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to resend ticket." };
  }
}
