"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { sendEmail, emailLayout } from "@/lib/email";
import { createToken, verifyToken, tokenUserId, appUrl } from "@/lib/tokens";
import { zodFieldErrors, type FormState } from "@/lib/forms";

const RESET_TTL_MINUTES = 60;
const MAX_RESET_REQUESTS_PER_HOUR = 3;

const SENT_MESSAGE =
  "If an account exists for that email, we've sent a link to reset your password. It expires in 1 hour.";

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.string().trim().toLowerCase().email("Enter a valid email address.").safeParse(formData.get("email"));
  if (!parsed.success) {
    return { ok: false, fieldErrors: { email: parsed.error.issues[0].message } };
  }
  const email = parsed.data;

  const recent = await prisma.auditLog.count({
    where: {
      action: "user.password_reset_requested",
      entityType: "PasswordReset",
      entityId: email,
      createdAt: { gte: new Date(Date.now() - 60 * 60_000) },
    },
  });
  await audit({ action: "user.password_reset_requested", entityType: "PasswordReset", entityId: email });

  // Same answer whether or not the account exists, so the form can't be used to probe emails.
  if (recent >= MAX_RESET_REQUESTS_PER_HOUR) return { ok: true, message: SENT_MESSAGE };

  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });
  if (user) {
    const token = createToken("reset", user.id, user.passwordHash, RESET_TTL_MINUTES);
    const link = appUrl(`/reset-password?token=${encodeURIComponent(token)}`);
    await sendEmail({
      to: user.email,
      subject: "Reset your Oakvale Jobs password",
      html: emailLayout(
        "Reset your password",
        `<p>Hi ${user.name.split(" ")[0]},</p>
         <p>We received a request to reset your password. Click the button below to choose a new one. The link expires in 1 hour and can only be used once.</p>
         <p style="margin:24px 0"><a href="${link}" style="background:#1F7A1F;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:700">Choose a new password</a></p>
         <p>If you didn't ask for this, you can ignore this email. Your password won't change.</p>`,
      ),
    });
  }
  return { ok: true, message: SENT_MESSAGE };
}

const resetSchema = z
  .object({
    token: z.string().min(1),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { message: "Passwords do not match.", path: ["confirmPassword"] });

const EXPIRED = "This reset link is invalid or has expired. Request a new one.";

export async function resetPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) };

  const { token, password } = parsed.data;
  const userId = tokenUserId(token);
  const user = userId ? await prisma.user.findFirst({ where: { id: userId, deletedAt: null } }) : null;
  if (!user || !verifyToken("reset", token, user.passwordHash)) return { ok: false, message: EXPIRED };

  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  await audit({ userId: user.id, action: "user.password_reset", entityType: "User", entityId: user.id });
  redirect("/login?reset=1");
}

/** Used by the reset page to show the "expired" state before the user types anything. */
export async function isResetTokenValid(token: string): Promise<boolean> {
  const userId = tokenUserId(token);
  if (!userId) return false;
  const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
  return !!user && verifyToken("reset", token, user.passwordHash);
}
