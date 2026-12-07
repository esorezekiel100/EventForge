import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, FileText, Plus } from "lucide-react";
import { auth } from "@/auth";
import { CreateFormForm } from "@/components/create-form-form";
import { DeleteFormButton } from "@/components/delete-form-button";
import { FormSpreadsheetControls } from "@/components/form-spreadsheet-controls";
import { QueryProvider } from "@/components/query-provider";
import { hasPermission } from "@/lib/authorization";
import { listForms } from "@/server/form-service";
import { listOrganizationsForUser } from "@/server/organization-service";
import { listSpreadsheetFormSettings } from "@/server/spreadsheet-service";

export const metadata: Metadata = { title: "Forms" };

export default async function FormsPage({
  searchParams,
}: {
  searchParams: Promise<{
    organization?: string;
    spreadsheet?: string;
    spreadsheetError?: string;
  }>;
}) {
  const session = await auth();
  if (!session?.user?.id) return null;

  const params = await searchParams;
  const memberships = await listOrganizationsForUser(session.user.id);
  const currentMembership =
    memberships.find(
      ({ organization }) => organization.id === params.organization,
    ) ?? memberships[0];

  if (!currentMembership) {
    return (
      <section className="rounded-2xl border bg-[var(--surface)] p-8 text-center">
        <h1 className="text-xl font-bold">Start with an organization</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Create an organization from your overview before building a form.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white"
        >
          Go to overview <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </section>
    );
  }

  const forms = await listForms(currentMembership.organization.id);
  const spreadsheetSettings = await listSpreadsheetFormSettings(
    currentMembership.organization.id,
    forms.map((form) => form.id),
  );
  const canCreate = hasPermission(currentMembership.role, "events:write");

  return (
    <div className="space-y-7">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--accent)]">
            {currentMembership.organization.name.toUpperCase()}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            Registration forms
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Build a polished registration experience for every event.
          </p>
        </div>
        <span className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)]">
          {forms.length} {forms.length === 1 ? "form" : "forms"}
        </span>
      </section>

      {params.spreadsheet && (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
        >
          Spreadsheet provider connected and the form response sheet is ready.
        </p>
      )}
      {params.spreadsheetError && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
        >
          {params.spreadsheetError === "provider_not_configured"
            ? "Spreadsheet sync is not configured. Add the provider OAuth credentials to the server environment."
            : params.spreadsheetError === "consent_denied"
              ? "Spreadsheet access was not approved."
              : params.spreadsheetError === "invalid_state"
                ? "The spreadsheet connection request expired. Please try again."
                : "The spreadsheet connection could not be completed. Please try again."}
        </p>
      )}

      {memberships.length > 1 && (
        <nav aria-label="Select organization" className="flex flex-wrap gap-2">
          {memberships.map(({ organization }) => (
            <Link
              key={organization.id}
              href={`/forms?organization=${organization.id}`}
              aria-current={
                organization.id === currentMembership.organization.id
                  ? "page"
                  : undefined
              }
              className={`rounded-full border px-3 py-1.5 text-sm ${
                organization.id === currentMembership.organization.id
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              {organization.name}
            </Link>
          ))}
        </nav>
      )}

      {canCreate && (
        <section className="rounded-2xl border bg-[var(--surface)] p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Plus size={19} aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-semibold">Start a new form</h2>
              <p className="mt-0.5 text-sm text-[var(--muted)]">
                Your event workspace will be created alongside it.
              </p>
            </div>
          </div>
          <QueryProvider>
            <CreateFormForm
              organizationId={currentMembership.organization.id}
            />
          </QueryProvider>
        </section>
      )}

      {forms.length === 0 ? (
        <section className="rounded-2xl border border-dashed bg-[var(--surface)] px-6 py-14 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <FileText size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-semibold">
            Your first form is one step away
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--muted)]">
            Create a form above and start collecting the details you need from
            attendees.
          </p>
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {forms.map((form) => (
            <article
              key={form.id}
              className="rounded-2xl border bg-[var(--surface)] p-5 transition hover:border-[var(--accent)] hover:shadow-sm"
            >
              <Link href={`/forms/${form.id}/edit`} className="group block">
                <div className="flex items-start justify-between gap-4">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <FileText size={19} aria-hidden="true" />
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      form.status === "PUBLISHED"
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                    }`}
                  >
                    {form.status === "PUBLISHED" ? "Published" : "Draft"}
                  </span>
                </div>
                <h2 className="mt-5 truncate font-semibold group-hover:text-[var(--accent)]">
                  {form.title}
                </h2>
                <p className="mt-1 truncate text-sm text-[var(--muted)]">
                  {form.event.title}
                </p>
                <div className="mt-5 flex items-center justify-between border-t pt-4 text-xs text-[var(--muted)]">
                  <span>
                    {form.publishedVersion
                      ? `Published v${form.publishedVersion.version}`
                      : "Not published"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    Edit form{" "}
                    <ArrowUpRight
                      size={14}
                      className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
              <div className="mt-3 flex justify-end border-t pt-3">
                <DeleteFormButton formId={form.id} formTitle={form.title} />
              </div>
              {canCreate && (
                <FormSpreadsheetControls
                  organizationId={currentMembership.organization.id}
                  formId={form.id}
                  providers={spreadsheetSettings.connections}
                  links={spreadsheetSettings.links.filter(
                    (link) => link.formId === form.id,
                  )}
                />
              )}
            </article>
          ))}
        </section>
      )}

      {!canCreate && (
        <p className="text-sm text-[var(--muted)]">
          Your role allows you to view forms. Ask an owner or editor to create
          or edit one.
        </p>
      )}
    </div>
  );
}
