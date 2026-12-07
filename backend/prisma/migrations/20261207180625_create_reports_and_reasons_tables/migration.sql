-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('PENDING', 'REVIEWED', 'DISMISSED', 'ACTION_TAKEN');

-- CreateEnum
CREATE TYPE "ReportReasonCode" AS ENUM ('HARASSMENT', 'HATE_SPEECH', 'OFFENSIVE_LANGUAGE', 'SPAM_OR_DISRUPTION', 'INAPPROPRIATE_CONTENT', 'OTHER');

-- CreateTable
CREATE TABLE "tb_report_reasons" (
    "id" SERIAL NOT NULL,
    "code" "ReportReasonCode" NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_report_reasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_reports" (
    "id" SERIAL NOT NULL,
    "reportedUserId" INTEGER NOT NULL,
    "reporterUserId" INTEGER NOT NULL,
    "reasonId" INTEGER NOT NULL,
    "roomId" TEXT,
    "roomName" TEXT,
    "description" TEXT,
    "recentMessages" JSONB NOT NULL,
    "voiceRecordingUrl" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tb_report_reasons_code_key" ON "tb_report_reasons"("code");

-- CreateIndex
CREATE INDEX "tb_reports_reportedUserId_idx" ON "tb_reports"("reportedUserId");

-- CreateIndex
CREATE INDEX "tb_reports_reporterUserId_idx" ON "tb_reports"("reporterUserId");

-- CreateIndex
CREATE INDEX "tb_reports_reasonId_idx" ON "tb_reports"("reasonId");

-- CreateIndex
CREATE INDEX "tb_reports_createdAt_idx" ON "tb_reports"("createdAt");

-- AddForeignKey
ALTER TABLE "tb_reports" ADD CONSTRAINT "tb_reports_reportedUserId_fkey" FOREIGN KEY ("reportedUserId") REFERENCES "tb_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_reports" ADD CONSTRAINT "tb_reports_reporterUserId_fkey" FOREIGN KEY ("reporterUserId") REFERENCES "tb_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_reports" ADD CONSTRAINT "tb_reports_reasonId_fkey" FOREIGN KEY ("reasonId") REFERENCES "tb_report_reasons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
