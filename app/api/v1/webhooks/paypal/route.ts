import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { notifyAdmins } from "@/lib/notifications";
import { verifyWebhook } from "@/lib/paypal";
import { settleInvoice } from "@/lib/fulfilment";

/**
 * PayPal webhook (PRD §5.1, FX rail).
 *
 *   CHECKOUT.ORDER.APPROVED     capture server-side, so closing the tab after
 *                               approving still settles the invoice
 *   PAYMENT.CAPTURE.COMPLETED   settle the matching invoice
 *   PAYMENT.CAPTURE.REFUNDED / REVERSED, CUSTOMER.DISPUTE.CREATED
 *                               alert the Oakvale team
 */

type PayPalEvent = {
  event_type?: string;
  resource?: {
    id?: string;
    custom_id?: string;
    supplementary_data?: { related_ids?: { order_id?: string } };
  };
};

export async function POST(req: Request) {
  let event: PayPalEvent;
  try {
    event = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }
  if (!(await verifyWebhook(req.headers, event))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const resource = event.resource ?? {};

  switch (event.event_type) {
    case "CHECKOUT.ORDER.APPROVED":
    case "PAYMENT.CAPTURE.COMPLETED": {
      const orderId =
        event.event_type === "CHECKOUT.ORDER.APPROVED"
          ? resource.id
          : resource.supplementary_data?.related_ids?.order_id;
      const invoice = await prisma.invoice.findFirst({
        where: {
          provider: "PAYPAL",
          OR: [
            ...(orderId ? [{ providerCheckoutId: orderId }] : []),
            ...(resource.custom_id ? [{ providerRef: resource.custom_id }] : []),
          ],
        },
      });
      if (invoice) await settleInvoice(invoice);
      break;
    }
    case "PAYMENT.CAPTURE.REFUNDED":
    case "PAYMENT.CAPTURE.REVERSED":
    case "CUSTOMER.DISPUTE.CREATED":
      await notifyAdmins({
        type: "paypal.risk",
        title: `PayPal: ${event.event_type.toLowerCase().replace(/[._]/g, " ")}`,
        body: `Reference ${resource.custom_id ?? resource.id ?? "unknown"} — review in the PayPal dashboard.`,
        link: "/admin/employers",
        email: true,
      });
      break;
  }

  return NextResponse.json({ received: true });
}
