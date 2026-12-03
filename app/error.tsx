"use client";

import { useEffect } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import LinkButton from "@/components/LinkButton";
import Logo from "@/components/Logo";

/**
 * Catches anything a page or Server Action throws (for example a dropped
 * database connection) and offers a retry instead of a blank crash screen.
 */
export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Box
      sx={{
        minHeight: "70vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        p: 3,
        gap: 2,
      }}
    >
      <Logo size={28} />
      <Typography variant="h4" sx={{ mt: 2 }}>
        Something went wrong
      </Typography>
      <Typography color="text.secondary" sx={{ maxWidth: 460 }}>
        We couldn&apos;t finish that just now. This is usually a brief connection problem, so please try again. Anything
        you already saved is safe.
      </Typography>
      <Stack direction="row" spacing={1.5}>
        <Button variant="contained" onClick={() => unstable_retry()}>
          Try again
        </Button>
        <LinkButton href="/" variant="outlined">
          Back to home
        </LinkButton>
      </Stack>
      {error.digest && (
        <Typography variant="caption" color="text.disabled">
          Reference: {error.digest}
        </Typography>
      )}
    </Box>
  );
}
