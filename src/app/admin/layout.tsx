import type { Metadata } from "next";
import { AdminSidebar, SectionTabs } from "@/components/admin/sidebar";
import { getAdminStore } from "@/lib/admin-api";
import { isAdminSession } from "@/lib/admin-auth";

export const metadata: Metadata = { title: "PayGame · Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdminSession())) return <>{children}</>;
  const store = await getAdminStore();
  return (
    <div className="min-h-screen">
      <AdminSidebar store={store ? { name: store.name, slug: store.slug } : null} />
      <main className="px-4 py-6 sm:px-6 lg:ml-56 lg:px-8 lg:py-7">
        <div className="mx-auto w-full max-w-[1600px] space-y-6">
          <SectionTabs />
          {children}
        </div>
      </main>
    </div>
  );
}
