"use client";

import { useActionState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import Link from "next/link";
import MuiLink from "@mui/material/Link";
import { resetPassword } from "../password-actions";
import { initialFormState } from "@/lib/forms";
import SubmitButton from "@/components/SubmitButton";
import PasswordField from "@/components/PasswordField";
import { PageTransition } from "@/components/motion";

export default function ResetPasswordForm({ token, valid }: { token: string; valid: boolean }) {
  const [state, formAction] = useActionState(resetPassword, initialFormState);

  return (
    <PageTransition>
      <Typography variant="h4" gutterBottom>
        Choose a new password
      </Typography>

      {!valid ? (
        <>
          <Alert severity="error" sx={{ my: 3 }}>
            This reset link is invalid or has expired.
          </Alert>
          <MuiLink component={Link} href="/forgot-password" sx={{ fontWeight: 600 }}>
            Request a new link
          </MuiLink>
        </>
      ) : (
        <Box component="form" action={formAction} sx={{ mt: 3 }}>
          <input type="hidden" name="token" value={token} />
          <Stack spacing={2.5}>
            {state.message && <Alert severity="error">{state.message}</Alert>}
            <PasswordField
              name="password"
              label="New password"
              autoComplete="new-password"
              required
              error={!!state.fieldErrors?.password}
              helperText={state.fieldErrors?.password || "At least 8 characters, with a letter and a number."}
            />
            <PasswordField
              name="confirmPassword"
              label="Confirm new password"
              autoComplete="new-password"
              required
              error={!!state.fieldErrors?.confirmPassword}
              helperText={state.fieldErrors?.confirmPassword}
            />
            <SubmitButton size="large" fullWidth>
              Save new password
            </SubmitButton>
          </Stack>
        </Box>
      )}
    </PageTransition>
  );
}
