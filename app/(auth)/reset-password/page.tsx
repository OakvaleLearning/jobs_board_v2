import { isResetTokenValid } from "../password-actions";
import ResetPasswordForm from "./ResetPasswordForm";

export const metadata = { title: "Choose a new password | Oakvale Jobs" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const valid = token ? await isResetTokenValid(token) : false;
  return <ResetPasswordForm token={token} valid={valid} />;
}
