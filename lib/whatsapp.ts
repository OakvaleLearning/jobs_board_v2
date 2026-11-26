/**
 * WhatsApp trigger for the Digital Care Log (US-4.1 AC2).
 *
 * Caregivers are often on a phone with patchy data and live in WhatsApp, so
 * besides the in-app notification they get a WhatsApp message carrying a
 * one-tap link to the mobile care-log form. Sent through Twilio's WhatsApp API.
 *
 * Env: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM (e.g.
 * "whatsapp:+14155238886"). Without them, messages are logged and skipped.
 *
 * Note: WhatsApp only allows free-form messages inside a 24-hour window after
 * the recipient last messaged you. Outside it, Meta requires a pre-approved
 * template — set TWILIO_WHATSAPP_TEMPLATE_SID to a Content template whose
 * variables are {{1}} = name, {{2}} = message, {{3}} = link.
 */

const SID = process.env.TWILIO_ACCOUNT_SID || "";
const TOKEN = process.env.TWILIO_AUTH_TOKEN || "";
const FROM = process.env.TWILIO_WHATSAPP_FROM || "";
const TEMPLATE = process.env.TWILIO_WHATSAPP_TEMPLATE_SID || "";

export function whatsappConfigured(): boolean {
  return Boolean(SID && TOKEN && FROM);
}

/**
 * Normalises a phone number to E.164, assuming Nigeria for local formats
 * (0803… → +234803…). Returns null when it can't be a valid number.
 */
export function toE164(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;
  if (digits.startsWith("+")) return /^\+\d{8,15}$/.test(digits) ? digits : null;
  if (digits.startsWith("0") && digits.length === 11) return `+234${digits.slice(1)}`;
  if (digits.startsWith("234") && digits.length === 13) return `+${digits}`;
  return null;
}

function appUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return `${base}${path}`;
}

/** Sends a WhatsApp message with a link. Never throws — it's a best-effort nudge. */
export async function sendWhatsApp(opts: {
  phone: string | null | undefined;
  name: string;
  message: string;
  link: string;
}): Promise<boolean> {
  const to = toE164(opts.phone);
  if (!to) return false;

  const url = appUrl(opts.link);
  if (!whatsappConfigured()) {
    console.info(`[whatsapp:dev] to ${to}: ${opts.message} ${url}`);
    return false;
  }

  const form = new URLSearchParams({ From: FROM, To: `whatsapp:${to}` });
  if (TEMPLATE) {
    form.set("ContentSid", TEMPLATE);
    form.set("ContentVariables", JSON.stringify({ 1: opts.name, 2: opts.message, 3: url }));
  } else {
    form.set("Body", `Hi ${opts.name}, ${opts.message}\n\n${url}`);
  }

  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${SID}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${SID}:${TOKEN}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
    });
    if (!res.ok) console.error("[whatsapp] send failed", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("[whatsapp] send failed", e);
    return false;
  }
}
