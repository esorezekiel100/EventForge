-- CreateEnum
CREATE TYPE "SpreadsheetProvider" AS ENUM ('GOOGLE_SHEETS', 'MICROSOFT_EXCEL');

-- CreateEnum
CREATE TYPE "SpreadsheetSyncStatus" AS ENUM ('PENDING', 'SYNCED', 'FAILED');

-- CreateTable
CREATE TABLE "SpreadsheetConnection" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "provider" "SpreadsheetProvider" NOT NULL,
    "accountEmail" TEXT,
    "refreshTokenCiphertext" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SpreadsheetConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FormSpreadsheetLink" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "spreadsheetId" TEXT NOT NULL,
    "spreadsheetUrl" TEXT NOT NULL,
    "columnKeys" JSONB NOT NULL,
    "nextRow" INTEGER NOT NULL DEFAULT 2,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormSpreadsheetLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SpreadsheetSyncJob" (
    "id" TEXT NOT NULL,
    "formSpreadsheetLinkId" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "status" "SpreadsheetSyncStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "syncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SpreadsheetSyncJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SpreadsheetConnection_organizationId_idx" ON "SpreadsheetConnection"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "SpreadsheetConnection_organizationId_provider_key" ON "SpreadsheetConnection"("organizationId", "provider");

-- CreateIndex
CREATE INDEX "FormSpreadsheetLink_connectionId_idx" ON "FormSpreadsheetLink"("connectionId");

-- CreateIndex
CREATE UNIQUE INDEX "FormSpreadsheetLink_formId_connectionId_key" ON "FormSpreadsheetLink"("formId", "connectionId");

-- CreateIndex
CREATE INDEX "SpreadsheetSyncJob_status_createdAt_idx" ON "SpreadsheetSyncJob"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SpreadsheetSyncJob_formSpreadsheetLinkId_registrationId_key" ON "SpreadsheetSyncJob"("formSpreadsheetLinkId", "registrationId");

-- AddForeignKey
ALTER TABLE "SpreadsheetConnection" ADD CONSTRAINT "SpreadsheetConnection_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormSpreadsheetLink" ADD CONSTRAINT "FormSpreadsheetLink_formId_fkey" FOREIGN KEY ("formId") REFERENCES "Form"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FormSpreadsheetLink" ADD CONSTRAINT "FormSpreadsheetLink_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "SpreadsheetConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpreadsheetSyncJob" ADD CONSTRAINT "SpreadsheetSyncJob_formSpreadsheetLinkId_fkey" FOREIGN KEY ("formSpreadsheetLinkId") REFERENCES "FormSpreadsheetLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpreadsheetSyncJob" ADD CONSTRAINT "SpreadsheetSyncJob_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "Registration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
