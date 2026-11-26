import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyWebhookHash } from "@/lib/flutterwave";
import { settleInvoice } from "@/lib/fulfilment";

/**
 * Flutterwave webhook (PRD §5.1, NGN rail). `charge.completed` settles the
 * matching invoice after re-verifying amount and currency with the API —
 * the payload alone is never trusted.
 */
export async function POST(req: Request) {
  if (!verifyWebhookHash(req.headers.get("verif-hash"))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { event?: string; data?: { tx_ref?: string } };
  try {
    event = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }

  if (event.event === "charge.completed" && event.data?.tx_ref) {
    const invoice = await prisma.invoice.findFirst({
      where: { provider: "FLUTTERWAVE", providerRef: event.data.tx_ref },
    });
    if (invoice) await settleInvoice(invoice);
  }

  return NextResponse.json({ received: true });
}
