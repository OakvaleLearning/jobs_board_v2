import { redirect } from "next/navigation";
import { getSessionUser, roleHome, safeNextPath } from "@/lib/session";
import LoginForm from "./LoginForm";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getSessionUser();
  if (user) redirect(roleHome(user.role));
  const params = await searchParams;
  const next = safeNextPath(params.next) ?? "";
  const reset = params.reset === "1";
  return <LoginForm next={next} reset={reset} />;
}
