import "server-only";

import ExcelJS from "exceljs";
import {
  Prisma,
  SpreadsheetProvider,
  SpreadsheetSyncStatus,
} from "@prisma/client";
import { z } from "zod";
import { formDefinitionSchema } from "@/features/forms/schema";
import { preventSpreadsheetFormula } from "@/lib/security";
import { prisma } from "@/lib/prisma";
import { requireOrganizationPermission } from "@/server/organization-service";
import {
  getSpreadsheetAccessToken,
  isSpreadsheetProviderConfigured,
  spreadsheetProviderLabel,
} from "@/server/spreadsheet-oauth";

const linkInputSchema = z.object({
  formId: z.string().cuid(),
  provider: z.nativeEnum(SpreadsheetProvider),
});

function columnName(columnNumber: number) {
  let number = columnNumber;
  let name = "";
  while (number > 0) {
    const remainder = (number - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    number = Math.floor((number - 1) / 26);
  }
  return name;
}

function spreadsheetTitle(title: string) {
  return title
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

function headersForForm(fields: Array<{ id: string; label: string }>) {
  return [
    "Registration ID",
    "Submitted at",
    "Status",
    ...fields.map((field) => field.label),
    "Additional answers (JSON)",
  ];
}

async function providerRequest<T>(
  url: string,
  init: RequestInit,
  operation: string,
): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  if (!response.ok) {
    const reconnect =
      response.status === 401 ? " Reconnect the spreadsheet account." : "";
    throw new Error(`${operation} failed (${response.status}).${reconnect}`);
  }
  return (await response.json()) as T;
}

async function createGoogleSpreadsheet(
  accessToken: string,
  title: string,
  headers: string[],
) {
  const spreadsheet = await providerRequest<{
    spreadsheetId?: string;
    spreadsheetUrl?: string;
  }>(
    "https://sheets.googleapis.com/v4/spreadsheets",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        properties: { title },
        sheets: [{ properties: { title: "Responses" } }],
      }),
    },
    "Creating the Google spreadsheet",
  );
  if (!spreadsheet.spreadsheetId || !spreadsheet.spreadsheetUrl) {
    throw new Error("Google Sheets did not return a spreadsheet URL.");
  }

  const range = encodeURIComponent(
    `'Responses'!A1:${columnName(headers.length)}1`,
  );
  await providerRequest(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheet.spreadsheetId)}/values/${range}?valueInputOption=RAW`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values: [headers] }),
    },
    "Adding Google Sheets response headers",
  );
  return {
    spreadsheetId: spreadsheet.spreadsheetId,
    spreadsheetUrl: spreadsheet.spreadsheetUrl,
  };
}

async function createExcelSpreadsheet(
  accessToken: string,
  title: string,
  headers: string[],
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "EventForge";
  const worksheet = workbook.addWorksheet("Responses");
  worksheet.addRow(headers).font = { bold: true };
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
  worksheet.autoFilter = `A1:${columnName(headers.length)}1`;
  const content = new Uint8Array(await workbook.xlsx.writeBuffer());
  const fileName = `${title || "EventForge responses"}.xlsx`;
  const file = await providerRequest<{ id?: string; webUrl?: string }>(
    `https://graph.microsoft.com/v1.0/me/drive/root:/${encodeURIComponent(fileName)}:/content`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
      body: new Blob([content]),
    },
    "Creating the Excel response workbook",
  );
  if (!file.id || !file.webUrl) {
    throw new Error("Microsoft Excel did not return a workbook URL.");
  }
  return { spreadsheetId: file.id, spreadsheetUrl: file.webUrl };
}

export async function createFormSpreadsheetLink(input: unknown) {
  const parsed = linkInputSchema.parse(input);
  const form = await prisma.form.findFirst({
    where: {
      id: parsed.formId,
      deletedAt: null,
      event: { deletedAt: null },
    },
    select: {
      id: true,
      title: true,
      event: { select: { organizationId: true } },
      versions: {
        where: { publishedAt: null },
        orderBy: { version: "desc" },
        take: 1,
        select: { schema: true },
      },
    },
  });
  if (!form) throw new Error("Form not found.");
  await requireOrganizationPermission(
    form.event.organizationId,
    "events:write",
  );

  const connection = await prisma.spreadsheetConnection.findUnique({
    where: {
      organizationId_provider: {
        organizationId: form.event.organizationId,
        provider: parsed.provider,
      },
    },
  });
  if (!connection) {
    throw new Error(
      `Connect ${spreadsheetProviderLabel(parsed.provider)} before creating a response sheet.`,
    );
  }

  const existing = await prisma.formSpreadsheetLink.findUnique({
    where: {
      formId_connectionId: {
        formId: form.id,
        connectionId: connection.id,
      },
    },
    select: { id: true, spreadsheetUrl: true },
  });
  if (existing) return existing;

  const draft = form.versions[0];
  if (!draft) throw new Error("This form does not have an editable draft.");
  const schema = formDefinitionSchema.parse(draft.schema);
  const fields = schema.fields
    .filter((field) => field.type !== "section_header")
    .map(({ id, label }) => ({ id, label }));
  const headers = headersForForm(fields);
  const accessToken = await getSpreadsheetAccessToken(connection);
  const title = spreadsheetTitle(`${form.title} responses`);
  const spreadsheet =
    parsed.provider === SpreadsheetProvider.GOOGLE_SHEETS
      ? await createGoogleSpreadsheet(accessToken, title, headers)
      : await createExcelSpreadsheet(accessToken, title, headers);

  return prisma.formSpreadsheetLink.create({
    data: {
      formId: form.id,
      connectionId: connection.id,
      spreadsheetId: spreadsheet.spreadsheetId,
      spreadsheetUrl: spreadsheet.spreadsheetUrl,
      columnKeys: fields.map(({ id }) => id) as Prisma.InputJsonValue,
    },
    select: { id: true, spreadsheetUrl: true },
  });
}

export async function listSpreadsheetFormSettings(
  organizationId: string,
  formIds: string[],
) {
  await requireOrganizationPermission(organizationId, "events:read");
  const [connections, links] = await Promise.all([
    prisma.spreadsheetConnection.findMany({
      where: { organizationId },
      select: { provider: true, accountEmail: true },
    }),
    formIds.length === 0
      ? Promise.resolve([])
      : prisma.formSpreadsheetLink.findMany({
          where: {
            formId: { in: formIds },
            form: {
              event: { organizationId, deletedAt: null },
            },
          },
          include: {
            connection: { select: { provider: true } },
            _count: {
              select: {
                jobs: { where: { status: SpreadsheetSyncStatus.FAILED } },
              },
            },
          },
        }),
  ]);
  return {
    connections: [
      SpreadsheetProvider.GOOGLE_SHEETS,
      SpreadsheetProvider.MICROSOFT_EXCEL,
    ].map((provider) => ({
      provider,
      connected: connections.some((item) => item.provider === provider),
      configured: isSpreadsheetProviderConfigured(provider),
      accountEmail:
        connections.find((item) => item.provider === provider)?.accountEmail ??
        null,
    })),
    links: links.map((link) => ({
      formId: link.formId,
      provider: link.connection.provider,
      spreadsheetUrl: link.spreadsheetUrl,
      failedCount: link._count.jobs,
    })),
  };
}

function safeCell(value: Prisma.JsonValue | undefined) {
  if (value === undefined || value === null) return "";
  if (typeof value === "number" || typeof value === "boolean") return value;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return preventSpreadsheetFormula(text);
}

async function writeGoogleRow(
  accessToken: string,
  spreadsheetId: string,
  rowNumber: number,
  values: Array<string | number | boolean>,
) {
  const range = encodeURIComponent(
    `'Responses'!A${rowNumber}:${columnName(values.length)}${rowNumber}`,
  );
  await providerRequest(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=RAW`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values: [values] }),
    },
    "Writing a Google Sheets response",
  );
}

async function writeExcelRow(
  accessToken: string,
  spreadsheetId: string,
  rowNumber: number,
  values: Array<string | number | boolean>,
) {
  const workbookUrl = `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(spreadsheetId)}/workbook`;
  const session = await providerRequest<{ id?: string }>(
    `${workbookUrl}/createSession`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ persistChanges: true }),
    },
    "Opening the Excel workbook",
  );
  if (!session.id)
    throw new Error("Microsoft Excel did not open the workbook.");

  const range = `A${rowNumber}:${columnName(values.length)}${rowNumber}`;
  try {
    await providerRequest(
      `${workbookUrl}/worksheets('Responses')/range(address='${range}')`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          "workbook-session-id": session.id,
        },
        body: JSON.stringify({ values: [values] }),
      },
      "Writing an Excel response",
    );
  } finally {
    const response = await fetch(`${workbookUrl}/closeSession`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "workbook-session-id": session.id,
      },
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(
        `Closing the Excel workbook session failed (${response.status}).`,
      );
    }
  }
}

async function syncSpreadsheetJob(jobId: string) {
  const job = await prisma.spreadsheetSyncJob.findUnique({
    where: { id: jobId },
    include: {
      link: { include: { connection: true } },
      registration: {
        include: {
          answers: { select: { questionKey: true, value: true } },
        },
      },
    },
  });
  if (!job || job.status === SpreadsheetSyncStatus.SYNCED) return true;

  try {
    const accessToken = await getSpreadsheetAccessToken(job.link.connection);
    const columnKeys = Array.isArray(job.link.columnKeys)
      ? job.link.columnKeys.filter(
          (key): key is string => typeof key === "string",
        )
      : [];
    const answerMap = new Map(
      job.registration.answers.map((answer) => [
        answer.questionKey,
        answer.value,
      ]),
    );
    const selectedKeys = new Set(columnKeys);
    const additionalAnswers = Object.fromEntries(
      [...answerMap.entries()].filter(([key]) => !selectedKeys.has(key)),
    );
    const values = [
      job.registration.id,
      job.registration.createdAt.toISOString(),
      job.registration.status,
      ...columnKeys.map((key) => safeCell(answerMap.get(key))),
      safeCell(JSON.stringify(additionalAnswers)),
    ];

    if (job.link.connection.provider === SpreadsheetProvider.GOOGLE_SHEETS) {
      await writeGoogleRow(
        accessToken,
        job.link.spreadsheetId,
        job.rowNumber,
        values,
      );
    } else {
      await writeExcelRow(
        accessToken,
        job.link.spreadsheetId,
        job.rowNumber,
        values,
      );
    }

    await prisma.spreadsheetSyncJob.update({
      where: { id: job.id },
      data: {
        status: SpreadsheetSyncStatus.SYNCED,
        attempts: { increment: 1 },
        lastError: null,
        syncedAt: new Date(),
      },
    });
    return true;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "The spreadsheet sync failed.";
    await prisma.spreadsheetSyncJob.update({
      where: { id: job.id },
      data: {
        status: SpreadsheetSyncStatus.FAILED,
        attempts: { increment: 1 },
        lastError: message.slice(0, 1000),
      },
    });
    return false;
  }
}

export async function syncSpreadsheetJobsForRegistration(
  registrationId: string,
) {
  const jobs = await prisma.spreadsheetSyncJob.findMany({
    where: {
      registrationId,
      status: SpreadsheetSyncStatus.PENDING,
    },
    select: { id: true },
  });
  let failed = 0;
  for (const job of jobs) {
    if (!(await syncSpreadsheetJob(job.id))) failed += 1;
  }
  return { synced: jobs.length - failed, failed };
}

export async function retrySpreadsheetLink(
  formId: string,
  provider: SpreadsheetProvider,
) {
  const form = await prisma.form.findFirst({
    where: { id: formId, deletedAt: null },
    select: { id: true, event: { select: { organizationId: true } } },
  });
  if (!form) throw new Error("Form not found.");
  await requireOrganizationPermission(
    form.event.organizationId,
    "events:write",
  );
  const connection = await prisma.spreadsheetConnection.findUnique({
    where: {
      organizationId_provider: {
        organizationId: form.event.organizationId,
        provider,
      },
    },
    select: { id: true },
  });
  if (!connection) {
    throw new Error(
      `${spreadsheetProviderLabel(provider)} is not connected to this organization.`,
    );
  }
  const link = await prisma.formSpreadsheetLink.findUnique({
    where: {
      formId_connectionId: {
        formId,
        connectionId: connection.id,
      },
    },
    select: { id: true },
  });
  if (!link) throw new Error("This form has no linked spreadsheet.");

  const failedJobs = await prisma.spreadsheetSyncJob.findMany({
    where: {
      formSpreadsheetLinkId: link.id,
      status: SpreadsheetSyncStatus.FAILED,
    },
    select: { id: true },
  });
  if (failedJobs.length === 0) return { synced: 0, failed: 0 };
  await prisma.spreadsheetSyncJob.updateMany({
    where: {
      id: { in: failedJobs.map(({ id }) => id) },
      status: SpreadsheetSyncStatus.FAILED,
    },
    data: { status: SpreadsheetSyncStatus.PENDING, lastError: null },
  });

  let failed = 0;
  for (const job of failedJobs) {
    if (!(await syncSpreadsheetJob(job.id))) failed += 1;
  }
  return { synced: failedJobs.length - failed, failed };
}
