import { prisma } from "@/lib/prisma";
import { sendEmail, emailLayout } from "@/lib/email";
import { createToken, verifyToken, tokenUserId, appUrl } from "@/lib/tokens";

const VERIFY_TTL_MINUTES = 7 * 24 * 60;

/** Emails a link that confirms the user owns their address. The link is tied to the email it was sent to. */
export async function sendVerificationEmail(user: { id: string; email: string; name: string }) {
  const token = createToken("verify", user.id, user.email, VERIFY_TTL_MINUTES);
  const link = appUrl(`/verify-email?token=${encodeURIComponent(token)}`);
  return sendEmail({
    to: user.email,
    subject: "Confirm your email for Oakvale Jobs",
    html: emailLayout(
      "Confirm your email address",
      `<p>Hi ${user.name.split(" ")[0]},</p>
       <p>Thanks for joining Oakvale Jobs. Please confirm this is your email address so we can keep your account secure and reach you about your applications.</p>
       <p style="margin:24px 0"><a href="${link}" style="background:#1F7A1F;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:700">Confirm my email</a></p>
       <p>The link works for 7 days. If you didn't create an account, you can ignore this email.</p>`,
    ),
  });
}

/** Marks the token's user as verified. Returns false for a bad, expired or outdated link. */
export async function confirmEmailToken(token: string): Promise<boolean> {
  const userId = tokenUserId(token);
  const user = userId ? await prisma.user.findFirst({ where: { id: userId, deletedAt: null } }) : null;
  if (!user || !verifyToken("verify", token, user.email)) return false;
  if (!user.emailVerifiedAt) {
    await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
  }
  return true;
}
