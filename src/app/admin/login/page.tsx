import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { isAdminSession } from "@/lib/admin-auth";

export default async function AdminLoginPage() {
  if (await isAdminSession()) redirect("/admin");
  return (
    <div className="mx-auto max-w-sm rounded-lg border-2 border-accent bg-card p-6">
      <p className="font-mono text-xs uppercase tracking-widest text-secondary">Accès restreint</p>
      <h1 className="mb-5 font-heading text-2xl font-bold text-accent">Connexion admin</h1>
      <LoginForm />
    </div>
  );
}
