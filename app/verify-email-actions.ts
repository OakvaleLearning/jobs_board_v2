"use server";

import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { sendVerificationEmail } from "@/lib/email-verification";

/** Re-sends the confirmation email, at most 3 times an hour. */
export async function resendVerificationEmail(): Promise<{ ok: boolean; message: string }> {
  const session = await requireUser();
  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user) return { ok: false, message: "Account not found." };
  if (user.emailVerifiedAt) return { ok: true, message: "Your email is already confirmed." };

  const recent = await prisma.auditLog.count({
    where: { userId: user.id, action: "user.verification_email_sent", createdAt: { gte: new Date(Date.now() - 60 * 60_000) } },
  });
  if (recent >= 3) return { ok: false, message: "We've sent a few already. Please check your inbox and spam folder, or try again later." };

  await sendVerificationEmail(user);
  await audit({ userId: user.id, action: "user.verification_email_sent", entityType: "User", entityId: user.id });
  return { ok: true, message: `We've sent a new link to ${user.email}.` };
}
