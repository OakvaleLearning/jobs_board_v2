"use client";

import { useTransition } from "react";
import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import NotesActionButton from "@/components/admin/NotesActionButton";
import {
  updateRelocationInquiry,
  releaseToStandardReview,
} from "@/app/admin/relocation/actions";

/** Desk controls for one relocation inquiry. */
export default function RelocationActions({
  id,
  status,
  hasJob,
}: {
  id: string;
  status: "OPEN" | "CONTACTED" | "CLOSED";
  hasJob: boolean;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
      {status === "OPEN" && (
        <Button
          size="small"
          variant="contained"
          disabled={pending}
          onClick={() => startTransition(async () => void (await updateRelocationInquiry(id, "CONTACTED")))}
        >
          Mark contacted
        </Button>
      )}
      {status !== "CLOSED" && (
        <NotesActionButton
          id={id}
          action={async (inquiryId, notes) => void (await updateRelocationInquiry(inquiryId, "CLOSED", notes))}
          label="Close"
          dialogTitle="Close this inquiry"
          confirmLabel="Close inquiry"
          size="small"
          variant="outlined"
        />
      )}
      {status !== "CLOSED" && hasJob && (
        <NotesActionButton
          id={id}
          action={releaseToStandardReview}
          label="Not relocation — release"
          dialogTitle="Release to standard job review"
          confirmLabel="Release"
          size="small"
          color="inherit"
        />
      )}
    </Stack>
  );
}
