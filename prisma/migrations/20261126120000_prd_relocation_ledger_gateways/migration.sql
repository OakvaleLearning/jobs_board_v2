-- CreateEnum
CREATE TYPE "CreditTransactionType" AS ENUM ('ALLOWANCE_GRANT', 'PURCHASE', 'DEDUCTION_SCHEDULED_CALL', 'REFUND');

-- CreateEnum
CREATE TYPE "RelocationSource" AS ENUM ('JOB_POST', 'MESSAGE', 'INTERVIEW_REQUEST', 'OFFER');

-- CreateEnum
CREATE TYPE "RelocationInquiryStatus" AS ENUM ('OPEN', 'CONTACTED', 'CLOSED');

-- AlterTable
ALTER TABLE "EmployerProfile" ADD COLUMN     "autoRenew" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "paystackEmailToken" TEXT,
ADD COLUMN     "paystackSubscriptionCode" TEXT,
ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "stripeSubscriptionId" TEXT;

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "providerCheckoutId" TEXT;

-- CreateTable
CREATE TABLE "interview_credits_ledger" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "type" "CreditTransactionType" NOT NULL,
    "delta" INTEGER NOT NULL,
    "remainingBalance" INTEGER NOT NULL,
    "bucket" TEXT NOT NULL,
    "candidateId" TEXT,
    "applicationId" TEXT,
    "invoiceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interview_credits_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RelocationInquiry" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "source" "RelocationSource" NOT NULL,
    "status" "RelocationInquiryStatus" NOT NULL DEFAULT 'OPEN',
    "matchedTerms" TEXT[],
    "excerpt" TEXT NOT NULL,
    "jobId" TEXT,
    "applicationId" TEXT,
    "conversationId" TEXT,
    "workerId" TEXT,
    "adminNotes" TEXT,
    "handledById" TEXT,
    "handledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RelocationInquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "interview_credits_ledger_employerId_createdAt_idx" ON "interview_credits_ledger"("employerId", "createdAt");

-- CreateIndex
CREATE INDEX "RelocationInquiry_status_createdAt_idx" ON "RelocationInquiry"("status", "createdAt");

-- CreateIndex
CREATE INDEX "RelocationInquiry_employerId_idx" ON "RelocationInquiry"("employerId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployerProfile_stripeCustomerId_key" ON "EmployerProfile"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployerProfile_stripeSubscriptionId_key" ON "EmployerProfile"("stripeSubscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployerProfile_paystackSubscriptionCode_key" ON "EmployerProfile"("paystackSubscriptionCode");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_providerCheckoutId_key" ON "Invoice"("providerCheckoutId");

-- AddForeignKey
ALTER TABLE "interview_credits_ledger" ADD CONSTRAINT "interview_credits_ledger_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RelocationInquiry" ADD CONSTRAINT "RelocationInquiry_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

