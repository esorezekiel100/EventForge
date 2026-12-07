"use server";

import { deletePersonalData, exportPersonalData } from "@/server/privacy-service";

export async function exportPersonalDataAction() {
  try {
    return { data: await exportPersonalData() };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to export data." };
  }
}

export async function deletePersonalDataAction() {
  try {
    await deletePersonalData();
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unable to delete data." };
  }
}
