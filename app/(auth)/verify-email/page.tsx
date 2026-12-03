import Typography from "@mui/material/Typography";
import Alert from "@mui/material/Alert";
import { confirmEmailToken } from "@/lib/email-verification";
import { getSessionUser, roleHome } from "@/lib/session";
import LinkButton from "@/components/LinkButton";

export const metadata = { title: "Confirm your email | Oakvale Jobs" };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const ok = token ? await confirmEmailToken(token) : false;
  const user = await getSessionUser();
  const next = user ? roleHome(user.role) : "/login";

  return (
    <>
      <Typography variant="h4" gutterBottom>
        {ok ? "Email confirmed" : "Link not valid"}
      </Typography>
      <Alert severity={ok ? "success" : "error"} sx={{ my: 3 }}>
        {ok
          ? "Thanks, your email address is confirmed."
          : "This confirmation link is invalid or has expired. Log in and use “Resend email” to get a new one."}
      </Alert>
      <LinkButton href={next} variant="contained">
        {user ? "Go to my dashboard" : "Log in"}
      </LinkButton>
    </>
  );
}
