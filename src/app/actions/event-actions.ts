"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deleteEvent } from "@/server/event-service";

export type DeleteEventActionResult = {
  error?: string;
  data?: { id: string };
};

export async function deleteEventAction(
  input: unknown,
): Promise<DeleteEventActionResult> {
  try {
    const parsed = z.object({ eventId: z.string().cuid() }).parse(input);
    const result = await deleteEvent(parsed);
    for (const path of [
      "/dashboard",
      "/forms",
      "/attendees",
      "/check-in",
      "/communications",
      "/analytics",
    ]) {
      revalidatePath(path);
    }
    return { data: result };
  } catch (error) {
    return {
      error:
        error instanceof z.ZodError
          ? (error.issues[0]?.message ??
            "Check the event details and try again.")
          : error instanceof Error
            ? error.message
            : "The event could not be deleted.",
    };
  }
}
