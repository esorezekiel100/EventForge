import { describe, expect, it } from "vitest";
import { envSchema } from "@/lib/env";

describe("environment configuration", () => {
  it("rejects incomplete Google OAuth configuration", () => {
    const result = envSchema.safeParse({
      NODE_ENV: "test",
      AUTH_GOOGLE_ID: "google-client-id",
    });

    expect(result.success).toBe(false);
  });

  it("requires complete spreadsheet OAuth credentials and token encryption", () => {
    const incompleteCredentials = envSchema.safeParse({
      NODE_ENV: "test",
      GOOGLE_SHEETS_CLIENT_ID: "google-sheets-client-id",
    });
    expect(incompleteCredentials.success).toBe(false);

    const missingEncryptionKey = envSchema.safeParse({
      NODE_ENV: "test",
      MICROSOFT_EXCEL_CLIENT_ID: "microsoft-excel-client-id",
      MICROSOFT_EXCEL_CLIENT_SECRET: "microsoft-excel-client-secret",
    });
    expect(missingEncryptionKey.success).toBe(false);

    const configured = envSchema.safeParse({
      NODE_ENV: "test",
      GOOGLE_SHEETS_CLIENT_ID: "google-sheets-client-id",
      GOOGLE_SHEETS_CLIENT_SECRET: "google-sheets-client-secret",
      SPREADSHEET_TOKEN_ENCRYPTION_KEY:
        "a-test-encryption-secret-at-least-32-characters",
    });
    expect(configured.success).toBe(true);
  });

  it("rejects weak demo seed passwords", () => {
    const result = envSchema.safeParse({
      NODE_ENV: "test",
      SEED_USER_PASSWORD: "short",
    });

    expect(result.success).toBe(false);
  });

  it("requires non-local production endpoints and a strong auth secret", () => {
    const missingProductionValues = envSchema.safeParse({
      NODE_ENV: "production",
      AUTH_SECRET: "short",
    });

    expect(missingProductionValues.success).toBe(false);

    const configuredProduction = envSchema.safeParse({
      NODE_ENV: "production",
      AUTH_SECRET: "a-secure-production-secret-with-more-than-32-characters",
      DATABASE_URL: "postgresql://app:secret@db.example.com:5432/eventforge",
      REDIS_URL: "redis://cache.example.com:6379",
      AUTH_URL: "https://events.example.com",
    });

    expect(configuredProduction.success).toBe(true);

    const insecureProduction = envSchema.safeParse({
      NODE_ENV: "production",
      AUTH_SECRET: "a-secure-production-secret-with-more-than-32-characters",
      DATABASE_URL: "postgresql://app:secret@db.example.com:5432/eventforge",
      REDIS_URL: "http://cache.example.com",
      AUTH_URL: "http://events.example.com",
    });

    expect(insecureProduction.success).toBe(false);
  });
});
