"use client";

import { SpreadsheetProvider } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  createFormSpreadsheetAction,
  retryFormSpreadsheetAction,
} from "@/app/actions/form-actions";

type ProviderSettings = {
  provider: SpreadsheetProvider;
  connected: boolean;
  configured: boolean;
  accountEmail: string | null;
};

type FormSpreadsheetLink = {
  provider: SpreadsheetProvider;
  spreadsheetUrl: string;
  failedCount: number;
};

const providerLabels: Record<SpreadsheetProvider, string> = {
  GOOGLE_SHEETS: "Google Sheets",
  MICROSOFT_EXCEL: "Excel",
};

const providerRoutes: Record<SpreadsheetProvider, string> = {
  GOOGLE_SHEETS: "google",
  MICROSOFT_EXCEL: "microsoft",
};

export function FormSpreadsheetControls({
  organizationId,
  formId,
  providers,
  links,
}: {
  organizationId: string;
  formId: string;
  providers: ProviderSettings[];
  links: FormSpreadsheetLink[];
}) {
  const router = useRouter();
  const [pendingProvider, setPendingProvider] =
    useState<SpreadsheetProvider | null>(null);
  const [message, setMessage] = useState("");

  async function createSpreadsheet(provider: SpreadsheetProvider) {
    setPendingProvider(provider);
    setMessage("");
    try {
      const result = await createFormSpreadsheetAction({ formId, provider });
      if (result.error || !result.data) {
        setMessage(result.error ?? "The response sheet could not be created.");
        return;
      }
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The response sheet could not be created.",
      );
    } finally {
      setPendingProvider(null);
    }
  }

  async function retry(provider: SpreadsheetProvider) {
    setPendingProvider(provider);
    setMessage("");
    try {
      const result = await retryFormSpreadsheetAction({ formId, provider });
      if (result.error || !result.data) {
        setMessage(
          result.error ?? "The failed responses could not be retried.",
        );
        return;
      }
      setMessage(
        result.data.failed > 0
          ? `${result.data.failed} response(s) still need attention.`
          : `${result.data.synced} response(s) synced.`,
      );
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The failed responses could not be retried.",
      );
    } finally {
      setPendingProvider(null);
    }
  }

  return (
    <div className="mt-3 border-t pt-3">
      <p className="text-xs font-semibold text-[var(--muted)]">
        Response spreadsheets
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {providers.map((providerSettings) => {
          const provider = providerSettings.provider;
          const label = providerLabels[provider];
          const link = links.find((item) => item.provider === provider);
          const pending = pendingProvider === provider;

          if (link) {
            return (
              <div key={provider} className="flex items-center gap-2">
                <a
                  href={link.spreadsheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--accent)]"
                >
                  Open {label}
                </a>
                {link.failedCount > 0 && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void retry(provider)}
                    className="rounded-lg border border-amber-300 px-2.5 py-1.5 text-xs font-semibold text-amber-800 disabled:opacity-60 dark:text-amber-200"
                  >
                    {pending
                      ? "Retrying..."
                      : `Retry ${link.failedCount} failed`}
                  </button>
                )}
              </div>
            );
          }

          if (!providerSettings.configured) {
            return (
              <span
                key={provider}
                className="rounded-lg border px-2.5 py-1.5 text-xs text-[var(--muted)]"
                title="Configure this provider's OAuth credentials on the server."
              >
                {label} not configured
              </span>
            );
          }

          if (!providerSettings.connected) {
            const query = new URLSearchParams({
              organization: organizationId,
              formId,
            });
            return (
              <a
                key={provider}
                href={`/api/integrations/spreadsheets/${providerRoutes[provider]}/connect?${query}`}
                className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--accent)]"
              >
                Connect and create {label} sheet
              </a>
            );
          }

          return (
            <button
              key={provider}
              type="button"
              disabled={pending}
              onClick={() => void createSpreadsheet(provider)}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--accent)] disabled:opacity-60"
            >
              {pending ? "Creating..." : `Create ${label} sheet`}
            </button>
          );
        })}
      </div>
      {message && (
        <p role="status" className="mt-2 text-xs text-[var(--muted)]">
          {message}
        </p>
      )}
      {providers.some((provider) => provider.accountEmail) && (
        <p className="mt-2 text-[10px] text-[var(--muted)]">
          Connected as{" "}
          {providers
            .filter((provider) => provider.accountEmail)
            .map((provider) => provider.accountEmail)
            .join(", ")}
        </p>
      )}
    </div>
  );
}
