import type { Metadata } from "next";
import { TopBar } from "@/components/admin/top-bar";
import { getAdminStore } from "@/lib/admin-api";
import { isAdminSession } from "@/lib/admin-auth";

export const metadata: Metadata = { title: "PayGame · Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdminSession())) return <>{children}</>;
  const store = await getAdminStore();
  return (
    <>
      <TopBar store={store ? { name: store.name, slug: store.slug } : null} />
      <main className="mx-auto max-w-6xl space-y-5 px-4 pb-16 pt-6">{children}</main>
    </>
  );
}
