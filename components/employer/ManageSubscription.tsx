"use client";

import { useState, useTransition } from "react";
import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogActions from "@mui/material/DialogActions";
import { useRouter } from "next/navigation";
import { cancelAutoRenew, openBillingPortal } from "@/app/employer/plan-actions";

/** Auto-renew controls for a gateway-managed subscription. */
export default function ManageSubscription({
  autoRenew,
  hasCardOnFile,
  periodEndLabel,
}: {
  autoRenew: boolean;
  hasCardOnFile: boolean;
  periodEndLabel: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!autoRenew && !hasCardOnFile) return null;

  return (
    <Stack spacing={1.5} sx={{ mt: 2 }}>
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
        {hasCardOnFile && (
          <Button
            size="small"
            variant="outlined"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const res = await openBillingPortal();
                if (res.url) window.location.href = res.url;
                else setError(res.error ?? "Could not open billing.");
              })
            }
          >
            Update card &amp; receipts
          </Button>
        )}
        {autoRenew && (
          <Button size="small" color="inherit" disabled={pending} onClick={() => setConfirm(true)}>
            Cancel auto-renewal
          </Button>
        )}
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}

      <Dialog open={confirm} onClose={() => setConfirm(false)}>
        <DialogTitle>Cancel auto-renewal?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Your plan stays active until {periodEndLabel} and won&apos;t be charged again. You can
            subscribe again at any time.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(false)}>Keep my plan</Button>
          <Button
            color="error"
            variant="contained"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const res = await cancelAutoRenew();
                setConfirm(false);
                if (res.error) setError(res.error);
                else router.refresh();
              })
            }
          >
            Cancel auto-renewal
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
