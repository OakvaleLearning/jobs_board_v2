import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Role } from "@/generated/prisma/client";

export async function getSessionUser() {
  const session = await auth();
  return session?.user ?? null;
}

/**
 * Only same-site relative paths are allowed as a post-login destination, so a
 * crafted ?next= can't bounce users to another site.
 */
export function safeNextPath(next: unknown): string | null {
  if (typeof next !== "string") return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

/** Redirects to /login (remembering where the visitor was going) if there is no session. */
export async function requireUser() {
  const user = await getSessionUser();
  if (!user) {
    const from = safeNextPath((await headers()).get("x-pathname"));
    redirect(from ? `/login?next=${encodeURIComponent(from)}` : "/login");
  }
  return user;
}

/** True when `path` belongs to the area the role can open. */
export function pathAllowedFor(role: Role, path: string): boolean {
  const area = path.split(/[/?#]/)[1] ?? "";
  if (area === "account" || area === "docs") return true;
  if (area === "agent") return role === "AGENT" || role === "ADMIN";
  return roleHome(role) === `/${area}`;
}

/** Redirects to /login if unauthenticated, or the role's home if the role mismatches. */
export async function requireRole(...roles: Role[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    redirect(roleHome(user.role));
  }
  return user;
}

/** Agent workspace guard — agents and admins may operate here. */
export async function requireAgent() {
  return requireRole("AGENT", "ADMIN");
}

export function roleHome(role: Role): string {
  switch (role) {
    case "WORKER":
      return "/worker";
    case "EMPLOYER":
      return "/employer";
    case "AGENT":
      return "/agent";
    case "ADMIN":
      return "/admin";
    default:
      return "/";
  }
}

/** Loads the full DB user record for the current session (or null). */
export async function getCurrentDbUser() {
  const user = await getSessionUser();
  if (!user?.id) return null;
  return prisma.user.findFirst({ where: { id: user.id, deletedAt: null } });
}
