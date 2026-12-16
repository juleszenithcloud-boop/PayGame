import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { LoginForm } from "@/components/admin/login-form";
import { StatusPage } from "@/components/status-page";
import { Card } from "@/components/ui/card";
import { isAdminSession } from "@/lib/admin-auth";

export default async function AdminLoginPage() {
  if (await isAdminSession()) redirect("/admin");
  return (
    <StatusPage icon={LockKeyhole} eyebrow="Accès restreint" title="Connexion admin" description="Saisissez le secret d'administration défini dans votre .env.">
      <Card className="p-6">
        <LoginForm />
      </Card>
    </StatusPage>
  );
}
