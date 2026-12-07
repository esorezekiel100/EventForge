import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { SpreadsheetProvider } from "@prisma/client";
import { z } from "zod";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { requireOrganizationPermission } from "@/server/organization-service";

const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive.file",
].join(" ");
const MICROSOFT_SCOPES = [
  "openid",
  "email",
  "profile",
  "offline_access",
  "User.Read",
  "Files.ReadWrite",
].join(" ");

const oauthStateSchema = z.object({
  provider: z.nativeEnum(SpreadsheetProvider),
  organizationId: z.string().cuid(),
  userId: z.string().cuid(),
  formId: z.string().cuid().optional(),
  expiresAt: z.number().int(),
  nonce: z.string().min(20),
});

export type SpreadsheetOAuthState = z.infer<typeof oauthStateSchema>;

export function spreadsheetProviderFromRoute(
  routeProvider: string,
): SpreadsheetProvider | null {
  if (routeProvider === "google") return SpreadsheetProvider.GOOGLE_SHEETS;
  if (routeProvider === "microsoft") {
    return SpreadsheetProvider.MICROSOFT_EXCEL;
  }
  return null;
}

export function spreadsheetProviderRouteName(provider: SpreadsheetProvider) {
  return provider === SpreadsheetProvider.GOOGLE_SHEETS
    ? "google"
    : "microsoft";
}

export function spreadsheetProviderLabel(provider: SpreadsheetProvider) {
  return provider === SpreadsheetProvider.GOOGLE_SHEETS
    ? "Google Sheets"
    : "Microsoft Excel";
}

export function isSpreadsheetProviderConfigured(provider: SpreadsheetProvider) {
  const credentials = oauthCredentials(provider);
  return Boolean(credentials.clientId && credentials.clientSecret);
}

function oauthCredentials(provider: SpreadsheetProvider) {
  if (provider === SpreadsheetProvider.GOOGLE_SHEETS) {
    return {
      clientId: env.GOOGLE_SHEETS_CLIENT_ID,
      clientSecret: env.GOOGLE_SHEETS_CLIENT_SECRET,
    };
  }
  return {
    clientId: env.MICROSOFT_EXCEL_CLIENT_ID,
    clientSecret: env.MICROSOFT_EXCEL_CLIENT_SECRET,
  };
}

function requireOAuthCredentials(provider: SpreadsheetProvider) {
  const credentials = oauthCredentials(provider);
  if (!credentials.clientId || !credentials.clientSecret) {
    throw new Error(
      `${spreadsheetProviderLabel(provider)} sync is not configured. Add its OAuth client ID and secret to the server environment.`,
    );
  }
  return credentials as { clientId: string; clientSecret: string };
}

function callbackUri(provider: SpreadsheetProvider) {
  return `${env.AUTH_URL.replace(/\/$/, "")}/api/integrations/spreadsheets/${spreadsheetProviderRouteName(provider)}/callback`;
}

function oauthSigningSecret() {
  if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32) {
    throw new Error(
      "Set AUTH_SECRET to at least 32 characters before connecting a spreadsheet account.",
    );
  }
  return env.AUTH_SECRET;
}

function encryptionKey() {
  const secret = env.SPREADSHEET_TOKEN_ENCRYPTION_KEY;
  if (!secret || secret.length < 32) {
    throw new Error(
      "Set SPREADSHEET_TOKEN_ENCRYPTION_KEY to at least 32 characters before connecting a spreadsheet account.",
    );
  }
  return createHash("sha256").update(secret, "utf8").digest();
}

function signState(payload: string) {
  return createHmac("sha256", oauthSigningSecret())
    .update(payload)
    .digest("base64url");
}

export async function beginSpreadsheetOAuth(input: {
  provider: SpreadsheetProvider;
  organizationId: string;
  userId: string;
  formId?: string;
}) {
  await requireOrganizationPermission(input.organizationId, "events:write");
  const credentials = requireOAuthCredentials(input.provider);
  const statePayload = Buffer.from(
    JSON.stringify({
      ...input,
      expiresAt: Date.now() + 10 * 60 * 1000,
      nonce: randomBytes(18).toString("base64url"),
    }),
  ).toString("base64url");
  const state = `${statePayload}.${signState(statePayload)}`;
  const redirectUri = callbackUri(input.provider);
  const authorizationUrl = new URL(
    input.provider === SpreadsheetProvider.GOOGLE_SHEETS
      ? "https://accounts.google.com/o/oauth2/v2/auth"
      : "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
  );
  authorizationUrl.search = new URLSearchParams({
    client_id: credentials.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    response_mode: "query",
    scope:
      input.provider === SpreadsheetProvider.GOOGLE_SHEETS
        ? GOOGLE_SCOPES
        : MICROSOFT_SCOPES,
    state,
    ...(input.provider === SpreadsheetProvider.GOOGLE_SHEETS
      ? { access_type: "offline", prompt: "consent" }
      : {}),
  }).toString();

  return authorizationUrl;
}

export function verifySpreadsheetOAuthState(
  encodedState: string,
  provider: SpreadsheetProvider,
) {
  const [payload, signature, extra] = encodedState.split(".");
  if (!payload || !signature || extra) {
    throw new Error("The spreadsheet connection request is invalid.");
  }
  const expected = Buffer.from(signState(payload), "base64url");
  const received = Buffer.from(signature, "base64url");
  if (
    expected.length !== received.length ||
    !timingSafeEqual(expected, received)
  ) {
    throw new Error("The spreadsheet connection request is invalid.");
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw new Error("The spreadsheet connection request is invalid.");
  }
  const state = oauthStateSchema.parse(decoded);
  if (state.provider !== provider || state.expiresAt <= Date.now()) {
    throw new Error("The spreadsheet connection request expired.");
  }
  return state;
}

function encryptRefreshToken(refreshToken: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(refreshToken, "utf8"),
    cipher.final(),
  ]);
  return [
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

function decryptRefreshToken(ciphertext: string) {
  const [ivValue, tagValue, encryptedValue, extra] = ciphertext.split(".");
  if (!ivValue || !tagValue || !encryptedValue || extra) {
    throw new Error("The saved spreadsheet connection is invalid.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(ivValue, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

type OAuthToken = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
};

async function exchangeToken(
  provider: SpreadsheetProvider,
  body: URLSearchParams,
) {
  const credentials = requireOAuthCredentials(provider);
  const tokenUrl =
    provider === SpreadsheetProvider.GOOGLE_SHEETS
      ? "https://oauth2.googleapis.com/token"
      : "https://login.microsoftonline.com/common/oauth2/v2.0/token";
  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      ...Object.fromEntries(body),
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
    }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      `${spreadsheetProviderLabel(provider)} authorization failed (${response.status}).`,
    );
  }
  const result = (await response.json()) as OAuthToken;
  if (!result.access_token) {
    throw new Error(
      `${spreadsheetProviderLabel(provider)} did not return an access token.`,
    );
  }
  return result;
}

async function getAccountEmail(
  provider: SpreadsheetProvider,
  accessToken: string,
) {
  const url =
    provider === SpreadsheetProvider.GOOGLE_SHEETS
      ? "https://www.googleapis.com/oauth2/v2/userinfo"
      : "https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName";
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(
      `Could not read the ${spreadsheetProviderLabel(provider)} account profile (${response.status}).`,
    );
  }
  const profile = (await response.json()) as {
    email?: string;
    mail?: string;
    userPrincipalName?: string;
  };
  return profile.email ?? profile.mail ?? profile.userPrincipalName ?? null;
}

export async function completeSpreadsheetOAuth(input: {
  provider: SpreadsheetProvider;
  code: string;
  state: SpreadsheetOAuthState;
  userId: string;
}) {
  if (input.state.userId !== input.userId) {
    throw new Error("The spreadsheet connection belongs to another user.");
  }
  await requireOrganizationPermission(
    input.state.organizationId,
    "events:write",
  );

  const tokens = await exchangeToken(
    input.provider,
    new URLSearchParams({
      code: input.code,
      grant_type: "authorization_code",
      redirect_uri: callbackUri(input.provider),
      ...(input.provider === SpreadsheetProvider.MICROSOFT_EXCEL
        ? { scope: MICROSOFT_SCOPES }
        : {}),
    }),
  );
  const previous = await prisma.spreadsheetConnection.findUnique({
    where: {
      organizationId_provider: {
        organizationId: input.state.organizationId,
        provider: input.provider,
      },
    },
    select: { id: true, refreshTokenCiphertext: true },
  });
  const refreshToken =
    tokens.refresh_token ??
    (previous
      ? decryptRefreshToken(previous.refreshTokenCiphertext)
      : undefined);
  if (!refreshToken) {
    throw new Error(
      `${spreadsheetProviderLabel(input.provider)} did not grant offline access. Reconnect and approve access.`,
    );
  }
  const accountEmail = await getAccountEmail(
    input.provider,
    tokens.access_token!,
  );
  const refreshTokenCiphertext = encryptRefreshToken(refreshToken);
  await prisma.spreadsheetConnection.upsert({
    where: {
      organizationId_provider: {
        organizationId: input.state.organizationId,
        provider: input.provider,
      },
    },
    create: {
      organizationId: input.state.organizationId,
      provider: input.provider,
      accountEmail,
      refreshTokenCiphertext,
    },
    update: { accountEmail, refreshTokenCiphertext },
  });

  return {
    organizationId: input.state.organizationId,
    formId: input.state.formId,
  };
}

export async function getSpreadsheetAccessToken(connection: {
  id: string;
  provider: SpreadsheetProvider;
  refreshTokenCiphertext: string;
}) {
  const refreshToken = decryptRefreshToken(connection.refreshTokenCiphertext);
  const tokens = await exchangeToken(
    connection.provider,
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      ...(connection.provider === SpreadsheetProvider.MICROSOFT_EXCEL
        ? { scope: MICROSOFT_SCOPES }
        : {}),
    }),
  );
  if (tokens.refresh_token) {
    await prisma.spreadsheetConnection.update({
      where: { id: connection.id },
      data: {
        refreshTokenCiphertext: encryptRefreshToken(tokens.refresh_token),
      },
    });
  }
  return tokens.access_token!;
}
