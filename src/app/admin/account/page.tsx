import { AccountForm } from "@/components/admin/account-form";
import { StoreSetup } from "@/components/admin/forms";
import { PageTitle } from "@/components/ui/kit";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";
import { db } from "@/lib/db";

export default async function AdminAccountPage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;
  const owner = await db.user.findUniqueOrThrow({ where: { id: store.ownerId }, select: { email: true } });
  return (
    <>
      <PageTitle title="Compte" sub="Vos identifiants de connexion." />
      <AccountForm email={owner.email} />
    </>
  );
}
