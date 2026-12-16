import { AppearanceForm } from "@/components/admin/appearance-form";
import { StoreSetup } from "@/components/admin/forms";
import { PageTitle } from "@/components/ui/kit";
import { getAdminStore } from "@/lib/admin-api";
import { requireAdminPage } from "@/lib/admin-auth";

export default async function AdminAppearancePage() {
  await requireAdminPage();
  const store = await getAdminStore();
  if (!store) return <StoreSetup />;
  const { accentColor, logoUrl, bannerUrl, headline, tagline, customCss, slug } = store;
  return (
    <>
      <PageTitle title="Apparence" sub="Personnalisez la page de votre boutique." />
      <AppearanceForm slug={slug} initial={{ accentColor, logoUrl, bannerUrl, headline, tagline, customCss }} />
    </>
  );
}
