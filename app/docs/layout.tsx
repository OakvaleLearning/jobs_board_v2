import { getSessionUser, roleHome } from "@/lib/session";
import { docsForRole, roleDocLabel } from "@/lib/docs/access";
import DocsShell, { type DocNavItem } from "@/components/docs/DocsShell";

export default async function DocsLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const role = user?.role ?? null;
  const items: DocNavItem[] = docsForRole(role).map((doc) => ({
    slug: doc.slug,
    title: doc.title,
    description: doc.description,
    icon: doc.icon,
    category: doc.category,
  }));

  return (
    <DocsShell
      items={items}
      roleLabel={roleDocLabel(role)}
      backHref={user ? roleHome(user.role) : "/"}
      backLabel={user ? "Back to dashboard" : "Back to home"}
    >
      {children}
    </DocsShell>
  );
}
