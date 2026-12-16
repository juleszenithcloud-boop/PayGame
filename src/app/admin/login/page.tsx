import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/actions";
import { Frame } from "@/components/frame";
import { isAdminSession } from "@/lib/admin-auth";

export default async function AdminLoginPage() {
  if (await isAdminSession()) redirect("/admin");
  return (
    <Frame title="Connexion admin" sub="Secret défini dans votre fichier .env.">
      <LoginForm />
    </Frame>
  );
}
