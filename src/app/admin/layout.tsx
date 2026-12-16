import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/shell";
import { getAdminStore } from "@/lib/admin-api";
import { isAdminSession } from "@/lib/admin-auth";

export const metadata: Metadata = { title: "PayGame · Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdminSession())) return <>{children}</>;
  const store = await getAdminStore();
  return (
    <AdminShell store={store ? { name: store.name, slug: store.slug } : null}>{children}</AdminShell>
  );
}
