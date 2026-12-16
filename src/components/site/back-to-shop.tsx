"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "paygame:shop";

/** La boutique visitée est retenue dans l'onglet : on y revient après un paiement externe. */
export function RememberShop({ slug }: { slug: string }) {
  useEffect(() => sessionStorage.setItem(KEY, slug), [slug]);
  return null;
}

export function BackToShop({ className, children = "Retour à la boutique" }: { className?: string; children?: React.ReactNode }) {
  const [href, setHref] = useState("/");
  useEffect(() => {
    const slug = sessionStorage.getItem(KEY);
    if (slug) setHref(`/?store=${encodeURIComponent(slug)}`);
  }, []);
  return <Link href={href} className={className}>{children}</Link>;
}
