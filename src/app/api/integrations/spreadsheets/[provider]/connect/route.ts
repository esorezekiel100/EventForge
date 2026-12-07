import { auth } from "@/auth";
import { env } from "@/lib/env";
import {
  beginSpreadsheetOAuth,
  spreadsheetProviderFromRoute,
} from "@/server/spreadsheet-oauth";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const connectQuerySchema = z.object({
  organization: z.string().cuid(),
  formId: z.string().cuid().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider: routeProvider } = await params;
  const provider = spreadsheetProviderFromRoute(routeProvider);
  if (!provider) {
    return NextResponse.json(
      { error: "Unknown spreadsheet provider." },
      { status: 404 },
    );
  }

  const target = new URL("/forms", env.AUTH_URL);
  const query = connectQuerySchema.safeParse({
    organization: request.nextUrl.searchParams.get("organization"),
    formId: request.nextUrl.searchParams.get("formId") ?? undefined,
  });
  if (!query.success) {
    return NextResponse.json(
      { error: "Invalid spreadsheet connection request." },
      { status: 400 },
    );
  }
  target.searchParams.set("organization", query.data.organization);

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(new URL("/sign-in", env.AUTH_URL));
  }

  try {
    const authorizationUrl = await beginSpreadsheetOAuth({
      provider,
      organizationId: query.data.organization,
      userId: session.user.id,
      formId: query.data.formId,
    });
    return NextResponse.redirect(authorizationUrl);
  } catch (error) {
    target.searchParams.set(
      "spreadsheetError",
      error instanceof Error && error.message.includes("not configured")
        ? "provider_not_configured"
        : "connection_failed",
    );
    return NextResponse.redirect(target);
  }
}
