import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  requireOrganizationPermission: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    event: {
      findMany: mocks.findMany,
      findFirst: mocks.findFirst,
      update: mocks.update,
    },
  },
}));
vi.mock("@/server/organization-service", () => ({
  requireOrganizationPermission: mocks.requireOrganizationPermission,
}));

import { deleteEvent, listEventsForOrganization } from "@/server/event-service";

const eventId = "c12345678901234567890123";
const organizationId = "c23456789012345678901234";

describe("event service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findMany.mockResolvedValue([]);
    mocks.findFirst.mockResolvedValue({ id: eventId, organizationId });
    mocks.update.mockResolvedValue({ id: eventId });
    mocks.requireOrganizationPermission.mockResolvedValue({});
  });

  it("only lists active events for an organization", async () => {
    await listEventsForOrganization(organizationId);

    expect(mocks.requireOrganizationPermission).toHaveBeenCalledWith(
      organizationId,
      "events:read",
    );
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId, deletedAt: null },
      }),
    );
  });

  it("soft-deletes an event after checking write permission", async () => {
    await expect(deleteEvent({ eventId })).resolves.toEqual({ id: eventId });

    expect(mocks.requireOrganizationPermission).toHaveBeenCalledWith(
      organizationId,
      "events:write",
    );
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: eventId },
      data: { deletedAt: expect.any(Date) },
    });
  });

  it("does not delete an event when write permission is denied", async () => {
    mocks.requireOrganizationPermission.mockRejectedValue(
      new Error("You do not have permission to perform this action."),
    );

    await expect(deleteEvent({ eventId })).rejects.toThrow(
      "You do not have permission",
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
