"use server";

import { revalidatePath } from "next/cache";
import {
  addOrganizationMember,
  createOrganization,
  removeOrganizationMember,
  updateOrganizationMember,
} from "@/server/organization-service";

export type ActionState = { error?: string; success?: string };

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export async function createOrganizationAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await createOrganization({ name: formData.get("name") });
    revalidatePath("/dashboard");
    revalidatePath("/team");
    return { success: "Organization created." };
  } catch (error) {
    return { error: getErrorMessage(error) };
  }
}

export async function addMemberAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    await addOrganizationMember({
      organizationId: formData.get("organizationId"),
      email: formData.get("email"),
      role: formData.get("role"),
    });
    revalidatePath("/team");
    return { success: "Team member added." };
  } catch (error) {
    return { error: getErrorMessage(error) };
  }
}

export async function updateMemberAction(formData: FormData): Promise<void> {
  await updateOrganizationMember({
    organizationId: formData.get("organizationId"),
    membershipId: formData.get("membershipId"),
    role: formData.get("role"),
  });
  revalidatePath("/team");
}

export async function removeMemberAction(formData: FormData): Promise<void> {
  const organizationId = formData.get("organizationId");
  const membershipId = formData.get("membershipId");
  if (typeof organizationId !== "string" || typeof membershipId !== "string") {
    throw new Error("Invalid team member details.");
  }
  await removeOrganizationMember(organizationId, membershipId);
  revalidatePath("/team");
}
