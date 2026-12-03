import { getSessionUser } from "@/lib/session";
import { docsForRole, roleDocLabel } from "@/lib/docs/access";
import DocsIndex from "@/components/docs/DocsIndex";
import type { DocNavItem } from "@/components/docs/DocsShell";

export default async function DocsHome() {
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
    <DocsIndex
      items={items}
      roleLabel={roleDocLabel(role)}
      welcomeName={user?.name?.split(" ")[0] ?? ""}
    />
  );
}
