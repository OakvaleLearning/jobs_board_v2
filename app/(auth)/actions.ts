"use server";

import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signIn } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { notifyAdmins } from "@/lib/notifications";
import { signupSchema, loginSchema } from "@/lib/validation/auth";
import { zodFieldErrors, formValues, type FormState } from "@/lib/forms";
import { roleHome, safeNextPath, pathAllowedFor } from "@/lib/session";
import { detectRegion } from "@/lib/region";
import { sendVerificationEmail } from "@/lib/email-verification";

export async function signupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = {
    role: formData.get("role"),
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
    referralSource: formData.get("referralSource") || undefined,
    referrerName: formData.get("referrerName") || undefined,
  };

  const values = formValues(formData);
  delete values.password;

  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, fieldErrors: zodFieldErrors(parsed.error), values };
  }
  const data = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) {
    return { ok: false, fieldErrors: { email: "An account with this email already exists." }, values };
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  // The employer's region (plans, currency, payment gateway) comes from the
  // country they sign up from — never asked, never shown.
  const { region } = await detectRegion();

  const user = await prisma.user.create({
    data: {
      email: data.email,
      passwordHash,
      role: data.role,
      name: data.name,
      phone: data.phone,
      referralSource: data.referralSource,
      referrerName: data.referralSource === "PERSONAL_REFERRAL" ? data.referrerName : null,
      // Workers get a draft profile immediately so onboarding can auto-save.
      workerProfile: data.role === "WORKER" ? { create: {} } : undefined,
      // Region is detected, not chosen. Billing itself is set up later from
      // the dashboard. `kind` is provisional: onboarding asks individual vs
      // organization.
      employerProfile:
        data.role === "EMPLOYER"
          ? {
              create: {
                kind: "INDIVIDUAL",
                accountType: region.accountType,
                currency: region.currency,
                countryCode: region.countryCode,
                country: region.countryCode === "NG" ? "Nigeria" : null,
              },
            }
          : undefined,
    },
  });

  await audit({
    userId: user.id,
    action: "user.signup",
    entityType: "User",
    entityId: user.id,
    meta: { role: data.role, ...(data.role === "EMPLOYER" ? { region: region.countryCode } : {}) },
  });

  // Confirms they own the address. Sending can't block signup if the mail service is down.
  try {
    await sendVerificationEmail(user);
    await audit({ userId: user.id, action: "user.verification_email_sent", entityType: "User", entityId: user.id });
  } catch (err) {
    console.error("verification email failed", err);
  }

  if (data.role === "WORKER") {
    await notifyAdmins({
      type: "worker.signup",
      title: "New worker registration",
      body: `${data.name} has started registration.`,
      link: "/admin/workers",
    });
  }

  // Sign the user in, then send them to the right first screen.
  await signIn("credentials", {
    email: data.email,
    password: data.password,
    redirect: false,
  });

  redirect(data.role === "WORKER" ? "/worker/profile" : "/employer/onboarding");
}

/** Failed logins allowed per email inside the lockout window. */
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 15;

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ok: false, fieldErrors: zodFieldErrors(parsed.error), values };
  }
  const email = parsed.data.email;

  // Brute-force guard: recent failures for this email are counted from the audit log.
  const since = new Date(Date.now() - LOCKOUT_MINUTES * 60_000);
  const recentFailures = await prisma.auditLog.count({
    where: { action: "user.login_failed", entityType: "LoginAttempt", entityId: email, createdAt: { gte: since } },
  });
  if (recentFailures >= MAX_FAILED_LOGINS) {
    return {
      ok: false,
      message: `Too many failed attempts. Please wait ${LOCKOUT_MINUTES} minutes, or reset your password.`,
      values,
    };
  }

  try {
    await signIn("credentials", { email, password: parsed.data.password, redirect: false });
  } catch (err) {
    if (err instanceof AuthError) {
      await audit({ action: "user.login_failed", entityType: "LoginAttempt", entityId: email });
      return { ok: false, message: "Incorrect email or password.", values };
    }
    throw err;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  await audit({ userId: user?.id, action: "user.login", entityType: "User", entityId: user?.id });
  if (!user) redirect("/");

  const next = safeNextPath(formData.get("next"));
  redirect(next && pathAllowedFor(user.role, next) ? next : roleHome(user.role));
}
