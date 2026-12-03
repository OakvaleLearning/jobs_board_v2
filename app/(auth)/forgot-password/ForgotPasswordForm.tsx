"use client";

import { useActionState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Alert from "@mui/material/Alert";
import Link from "next/link";
import MuiLink from "@mui/material/Link";
import { requestPasswordReset } from "../password-actions";
import { initialFormState } from "@/lib/forms";
import SubmitButton from "@/components/SubmitButton";
import { PageTransition } from "@/components/motion";

export default function ForgotPasswordForm() {
  const [state, formAction] = useActionState(requestPasswordReset, initialFormState);

  return (
    <PageTransition>
      <Typography variant="h4" gutterBottom>
        Forgot your password?
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 4 }}>
        Enter the email you signed up with and we&apos;ll send you a link to choose a new one.
      </Typography>

      {state.ok ? (
        <Alert severity="success">{state.message}</Alert>
      ) : (
        <Box component="form" action={formAction}>
          <Stack spacing={2.5}>
            <TextField
              name="email"
              type="email"
              label="Email address"
              autoComplete="email"
              required
              slotProps={{ inputLabel: { shrink: true } }}
              error={!!state.fieldErrors?.email}
              helperText={state.fieldErrors?.email}
            />
            <SubmitButton size="large" fullWidth>
              Send reset link
            </SubmitButton>
          </Stack>
        </Box>
      )}

      <Typography sx={{ mt: 3 }} color="text.secondary">
        Remembered it?{" "}
        <MuiLink component={Link} href="/login" sx={{ fontWeight: 600 }}>
          Back to log in
        </MuiLink>
      </Typography>
    </PageTransition>
  );
}
