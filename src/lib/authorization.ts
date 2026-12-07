import type { MembershipRole } from "@prisma/client";

export type OrganizationPermission =
  | "organization:manage"
  | "team:manage"
  | "events:write"
  | "events:read"
  | "checkin:write";

const permissions: Record<MembershipRole, readonly OrganizationPermission[]> = {
  OWNER: [
    "organization:manage",
    "team:manage",
    "events:write",
    "events:read",
    "checkin:write",
  ],
  EDITOR: ["events:write", "events:read", "checkin:write"],
  VIEWER: ["events:read"],
  CHECKIN: ["events:read", "checkin:write"],
};

export function hasPermission(
  role: MembershipRole,
  permission: OrganizationPermission,
): boolean {
  return permissions[role].includes(permission);
}
