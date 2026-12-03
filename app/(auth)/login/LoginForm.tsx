"use client";

import { useActionState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Alert from "@mui/material/Alert";
import Link from "next/link";
import MuiLink from "@mui/material/Link";
import { loginAction } from "../actions";
import { initialFormState, keepValue } from "@/lib/forms";
import SubmitButton from "@/components/SubmitButton";
import PasswordField from "@/components/PasswordField";
import { PageTransition } from "@/components/motion";

export default function LoginForm({ next, reset }: { next: string; reset: boolean }) {
  const [state, formAction] = useActionState(loginAction, initialFormState);

  return (
    <PageTransition>
      <Typography variant="h4" gutterBottom>
        Welcome back
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 4 }}>
        Log in to your Oakvale Jobs account.
      </Typography>

      <Box component="form" action={formAction}>
        <input type="hidden" name="next" value={next} />
        <Stack spacing={2.5}>
          {reset && !state.message && (
            <Alert severity="success">Your password has been reset. Log in with your new password.</Alert>
          )}
          {next && !state.message && !reset && <Alert severity="info">Log in to continue.</Alert>}
          {state.message && <Alert severity="error">{state.message}</Alert>}
          <TextField
            name="email"
            type="email"
            label="Email address"
            autoComplete="email"
            required
            defaultValue={keepValue(state.values, "email")}
            // Keep the label above the field so browser autofill never overlaps it.
            slotProps={{ inputLabel: { shrink: true } }}
            error={!!state.fieldErrors?.email}
            helperText={state.fieldErrors?.email}
          />
          <PasswordField
            name="password"
            label="Password"
            autoComplete="current-password"
            required
            slotProps={{ inputLabel: { shrink: true } }}
            error={!!state.fieldErrors?.password}
            helperText={state.fieldErrors?.password}
          />
          <Box sx={{ textAlign: "right", mt: -1 }}>
            <MuiLink component={Link} href="/forgot-password" variant="body2" sx={{ fontWeight: 600 }}>
              Forgot password?
            </MuiLink>
          </Box>
          <SubmitButton size="large" fullWidth>
            Log in
          </SubmitButton>
        </Stack>
      </Box>

      <Typography sx={{ mt: 3 }} color="text.secondary">
        New to Oakvale Jobs?{" "}
        <MuiLink component={Link} href="/signup" sx={{ fontWeight: 600 }}>
          Create an account
        </MuiLink>
      </Typography>
    </PageTransition>
  );
}
