"use client";

import { useState, useTransition } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import { resendVerificationEmail } from "@/app/verify-email-actions";

/** Reminder shown in the dashboards until the user confirms their email address. */
export default function EmailVerifyBanner({ email }: { email: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  return (
    <Alert
      severity={result && !result.ok ? "error" : "warning"}
      sx={{ mb: 3 }}
      action={
        <Button
          color="inherit"
          size="small"
          disabled={pending}
          onClick={() => startTransition(async () => setResult(await resendVerificationEmail()))}
        >
          {pending ? "Sending…" : "Resend email"}
        </Button>
      }
    >
      {result?.message ?? `Please confirm your email address. We sent a link to ${email}.`}
    </Alert>
  );
}
