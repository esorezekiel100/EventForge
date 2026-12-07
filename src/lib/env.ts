import { z } from "zod";

const optionalNonEmpty = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === "" ? undefined : value));

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    NEXT_PHASE: z.string().optional(),
    DATABASE_URL: z
      .string()
      .url()
      .refine(
        (value) =>
          value.startsWith("postgresql://") || value.startsWith("postgres://"),
        "DATABASE_URL must use PostgreSQL.",
      )
      .default(
        "postgresql://eventforge:eventforge@localhost:5432/eventforge?schema=public",
      ),
    REDIS_URL: z
      .string()
      .url()
      .refine(
        (value) =>
          value.startsWith("redis://") || value.startsWith("rediss://"),
        "REDIS_URL must use Redis.",
      )
      .default("redis://localhost:6379"),
    AUTH_SECRET: optionalNonEmpty,
    AUTH_URL: z.string().url().default("http://localhost:3000"),
    AUTH_GOOGLE_ID: optionalNonEmpty,
    AUTH_GOOGLE_SECRET: optionalNonEmpty,
    GOOGLE_SHEETS_CLIENT_ID: optionalNonEmpty,
    GOOGLE_SHEETS_CLIENT_SECRET: optionalNonEmpty,
    MICROSOFT_EXCEL_CLIENT_ID: optionalNonEmpty,
    MICROSOFT_EXCEL_CLIENT_SECRET: optionalNonEmpty,
    SPREADSHEET_TOKEN_ENCRYPTION_KEY: optionalNonEmpty,
    RESEND_API_KEY: optionalNonEmpty,
    EMAIL_FROM: z.string().default("EventForge <hello@eventforge.local>"),
    STRIPE_SECRET_KEY: optionalNonEmpty,
    STRIPE_WEBHOOK_SECRET: optionalNonEmpty,
    PAYSTACK_SECRET_KEY: optionalNonEmpty,
    PAYSTACK_WEBHOOK_SECRET: optionalNonEmpty,
    OPENAI_API_KEY: optionalNonEmpty,
    OPENAI_MODEL: z.string().default("gpt-4o-mini"),
    SEED_USER_EMAIL: z.string().email().default("demo@eventforge.local"),
    SEED_USER_PASSWORD: optionalNonEmpty,
  })
  .superRefine((env, context) => {
    if (
      env.NODE_ENV === "production" &&
      env.NEXT_PHASE !== "phase-production-build" &&
      (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AUTH_SECRET"],
        message:
          "Set AUTH_SECRET to a value of at least 32 characters in production.",
      });
    }

    if (
      env.NODE_ENV === "production" &&
      env.NEXT_PHASE !== "phase-production-build"
    ) {
      if (
        env.DATABASE_URL ===
        "postgresql://eventforge:eventforge@localhost:5432/eventforge?schema=public"
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["DATABASE_URL"],
          message:
            "Set DATABASE_URL to the production database connection string.",
        });
      }
      if (env.REDIS_URL === "redis://localhost:6379") {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["REDIS_URL"],
          message: "Set REDIS_URL to the production Redis connection string.",
        });
      }
      if (env.AUTH_URL === "http://localhost:3000") {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["AUTH_URL"],
          message: "Set AUTH_URL to the public application URL.",
        });
      } else if (!env.AUTH_URL.startsWith("https://")) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["AUTH_URL"],
          message: "AUTH_URL must use HTTPS in production.",
        });
      }
    }

    const googleConfigured = Boolean(
      env.AUTH_GOOGLE_ID || env.AUTH_GOOGLE_SECRET,
    );
    if (googleConfigured && !(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["AUTH_GOOGLE_SECRET"],
        message: "Set both Google OAuth credentials or leave both empty.",
      });
    }

    const googleSheetsConfigured = Boolean(
      env.GOOGLE_SHEETS_CLIENT_ID || env.GOOGLE_SHEETS_CLIENT_SECRET,
    );
    if (
      googleSheetsConfigured &&
      !(env.GOOGLE_SHEETS_CLIENT_ID && env.GOOGLE_SHEETS_CLIENT_SECRET)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["GOOGLE_SHEETS_CLIENT_SECRET"],
        message:
          "Set both Google Sheets OAuth credentials or leave both empty.",
      });
    }

    const microsoftExcelConfigured = Boolean(
      env.MICROSOFT_EXCEL_CLIENT_ID || env.MICROSOFT_EXCEL_CLIENT_SECRET,
    );
    if (
      microsoftExcelConfigured &&
      !(env.MICROSOFT_EXCEL_CLIENT_ID && env.MICROSOFT_EXCEL_CLIENT_SECRET)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["MICROSOFT_EXCEL_CLIENT_SECRET"],
        message:
          "Set both Microsoft Excel OAuth credentials or leave both empty.",
      });
    }

    if (googleSheetsConfigured || microsoftExcelConfigured) {
      if (
        !env.SPREADSHEET_TOKEN_ENCRYPTION_KEY ||
        env.SPREADSHEET_TOKEN_ENCRYPTION_KEY.length < 32
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["SPREADSHEET_TOKEN_ENCRYPTION_KEY"],
          message:
            "Set a spreadsheet token encryption key with at least 32 characters.",
        });
      }
    }

    if (env.RESEND_API_KEY && env.RESEND_API_KEY.length < 10) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["RESEND_API_KEY"],
        message: "RESEND_API_KEY must be a valid Resend API key.",
      });
    }

    if (env.SEED_USER_PASSWORD && env.SEED_USER_PASSWORD.length < 12) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["SEED_USER_PASSWORD"],
        message: "SEED_USER_PASSWORD must be at least 12 characters.",
      });
    }
  });

export const env = envSchema.parse(process.env);
