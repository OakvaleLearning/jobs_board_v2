"use client";

import { useState, useTransition } from "react";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import CircularProgress from "@mui/material/CircularProgress";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import { requestCareUpdate } from "@/app/carelog-actions";

/** Sponsor-side nudge: asks the caregiver for an update in-app and on WhatsApp. */
export default function RequestUpdateButton({ workspaceId }: { workspaceId: string }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  return (
    <Stack spacing={1.5} sx={{ alignItems: "flex-start", mb: 3 }}>
      <Button
        variant="outlined"
        disabled={pending}
        startIcon={pending ? <CircularProgress size={16} /> : <NotificationsActiveRoundedIcon />}
        onClick={() => startTransition(async () => setResult(await requestCareUpdate(workspaceId)))}
      >
        Request an update
      </Button>
      {result && <Alert severity={result.ok ? "success" : "info"}>{result.message}</Alert>}
    </Stack>
  );
}
