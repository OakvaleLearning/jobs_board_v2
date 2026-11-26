/**
 * Legacy Paystack webhook path, kept so a dashboard still pointing here keeps
 * working. The handler lives at /api/v1/webhooks/paystack (PRD §5.1).
 */
export { POST } from "@/app/api/v1/webhooks/paystack/route";
