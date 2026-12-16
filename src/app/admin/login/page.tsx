import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/actions";
import { Frame } from "@/components/frame";
import { Panel } from "@/components/ui/kit";
import { isAdminSession } from "@/lib/admin-auth";

export default async function AdminLoginPage() {
  if (await isAdminSession()) redirect("/admin");
  return (
    <Frame eyebrow="Accès restreint" title="Administration">
      <div className="grid items-start gap-8 md:grid-cols-2">
        <div className="space-y-2 text-sm text-dim">
          <p>Commandes, livraisons, catalogue, codes et intégrations de votre boutique.</p>
          <p>Le secret d'administration est défini dans votre fichier <code>.env</code>.</p>
        </div>
        <Panel title="Connexion">
          <div className="p-4">
            <LoginForm />
          </div>
        </Panel>
      </div>
    </Frame>
  );
}
