import "server-only";

import type { Prisma } from "@prisma/client";

export async function enqueueSpreadsheetJobs(
  transaction: Prisma.TransactionClient,
  formId: string,
  registrationId: string,
) {
  const links = await transaction.formSpreadsheetLink.findMany({
    where: { formId },
    select: { id: true, nextRow: true },
  });

  for (const link of links) {
    const existing = await transaction.spreadsheetSyncJob.findUnique({
      where: {
        formSpreadsheetLinkId_registrationId: {
          formSpreadsheetLinkId: link.id,
          registrationId,
        },
      },
      select: { id: true },
    });

    if (existing) {
      await transaction.spreadsheetSyncJob.update({
        where: { id: existing.id },
        data: {
          status: "PENDING",
          lastError: null,
          syncedAt: null,
        },
      });
      continue;
    }

    await transaction.spreadsheetSyncJob.create({
      data: {
        formSpreadsheetLinkId: link.id,
        registrationId,
        rowNumber: link.nextRow,
      },
    });
    await transaction.formSpreadsheetLink.update({
      where: { id: link.id },
      data: { nextRow: { increment: 1 } },
    });
  }
}
