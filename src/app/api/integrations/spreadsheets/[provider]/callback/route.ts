import { auth } from "@/auth";
import { env } from "@/lib/env";
import { NextRequest, NextResponse } from "next/server";
import {
  completeSpreadsheetOAuth,
  spreadsheetProviderFromRoute,
  spreadsheetProviderRouteName,
  verifySpreadsheetOAuthState,
} from "@/server/spreadsheet-oauth";
import { createFormSpreadsheetLink } from "@/server/spreadsheet-service";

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

  let state;
  try {
    state = verifySpreadsheetOAuthState(
      request.nextUrl.searchParams.get("state") ?? "",
      provider,
    );
  } catch {
    return NextResponse.redirect(
      new URL("/forms?spreadsheetError=invalid_state", env.AUTH_URL),
    );
  }

  const destination = new URL("/forms", env.AUTH_URL);
  destination.searchParams.set("organization", state.organizationId);
  if (request.nextUrl.searchParams.has("error")) {
    destination.searchParams.set("spreadsheetError", "consent_denied");
    return NextResponse.redirect(destination);
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    destination.searchParams.set("spreadsheetError", "missing_code");
    return NextResponse.redirect(destination);
  }

  const session = await auth();
  if (!session?.user?.id || session.user.id !== state.userId) {
    return NextResponse.redirect(new URL("/sign-in", env.AUTH_URL));
  }

  try {
    await completeSpreadsheetOAuth({
      provider,
      code,
      state,
      userId: session.user.id,
    });
    if (state.formId) {
      await createFormSpreadsheetLink({ formId: state.formId, provider });
      destination.searchParams.set(
        "spreadsheet",
        `${spreadsheetProviderRouteName(provider)}_linked`,
      );
    } else {
      destination.searchParams.set(
        "spreadsheet",
        `${spreadsheetProviderRouteName(provider)}_connected`,
      );
    }
  } catch {
    destination.searchParams.set(
      "spreadsheetError",
      state.formId ? "link_failed" : "connection_failed",
    );
  }

  return NextResponse.redirect(destination);
}
