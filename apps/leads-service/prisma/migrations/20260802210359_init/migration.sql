-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('WEB', 'WHATSAPP', 'SOCIAL', 'MARKETPLACE', 'REFERRAL');

-- CreateEnum
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'DISQUALIFIED');

-- CreateEnum
CREATE TYPE "MarketingChannel" AS ENUM ('EMAIL', 'SMS', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "DispatchStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "AudienceSyncStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SYNCED', 'FAILED');

-- CreateTable
CREATE TABLE "leads" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "company" TEXT,
    "source" "LeadSource" NOT NULL DEFAULT 'WEB',
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "notes" TEXT,
    "consentEmail" BOOLEAN NOT NULL DEFAULT false,
    "consentEmailAt" TIMESTAMP(3),
    "consentSms" BOOLEAN NOT NULL DEFAULT false,
    "consentSmsAt" TIMESTAMP(3),
    "consentWhatsapp" BOOLEAN NOT NULL DEFAULT false,
    "consentWhatsappAt" TIMESTAMP(3),
    "consentSource" TEXT,
    "consentTextVersion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marketing_dispatches" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "channel" "MarketingChannel" NOT NULL,
    "provider" TEXT NOT NULL,
    "status" "DispatchStatus" NOT NULL DEFAULT 'DRAFT',
    "templateKey" TEXT,
    "payload" JSONB,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "providerMessageId" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_dispatches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audience_syncs" (
    "id" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "audienceName" TEXT NOT NULL,
    "segmentFilter" JSONB NOT NULL,
    "status" "AudienceSyncStatus" NOT NULL DEFAULT 'DRAFT',
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "syncedAt" TIMESTAMP(3),
    "externalAudienceId" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audience_syncs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audience_sync_members" (
    "id" TEXT NOT NULL,
    "audienceSyncId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,

    CONSTRAINT "audience_sync_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "leads_status_idx" ON "leads"("status");

-- CreateIndex
CREATE INDEX "leads_email_idx" ON "leads"("email");

-- CreateIndex
CREATE INDEX "marketing_dispatches_leadId_idx" ON "marketing_dispatches"("leadId");

-- CreateIndex
CREATE INDEX "marketing_dispatches_status_idx" ON "marketing_dispatches"("status");

-- CreateIndex
CREATE UNIQUE INDEX "audience_sync_members_audienceSyncId_leadId_key" ON "audience_sync_members"("audienceSyncId", "leadId");

-- AddForeignKey
ALTER TABLE "marketing_dispatches" ADD CONSTRAINT "marketing_dispatches_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audience_sync_members" ADD CONSTRAINT "audience_sync_members_audienceSyncId_fkey" FOREIGN KEY ("audienceSyncId") REFERENCES "audience_syncs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audience_sync_members" ADD CONSTRAINT "audience_sync_members_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
