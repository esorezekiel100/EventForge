import { describe, expect, it } from "vitest";
import { hasPermission } from "@/lib/authorization";

describe("organization permissions", () => {
  it("allows owners to manage teams but restricts viewers to read access", () => {
    expect(hasPermission("OWNER", "team:manage")).toBe(true);
    expect(hasPermission("VIEWER", "events:read")).toBe(true);
    expect(hasPermission("VIEWER", "events:write")).toBe(false);
    expect(hasPermission("VIEWER", "team:manage")).toBe(false);
  });

  it("limits check-in members to event reading and check-in", () => {
    expect(hasPermission("CHECKIN", "checkin:write")).toBe(true);
    expect(hasPermission("CHECKIN", "events:read")).toBe(true);
    expect(hasPermission("CHECKIN", "events:write")).toBe(false);
  });
});
