import Link from "next/link";
import { Brand } from "./ui/kit";

/** Gabarit des pages à colonne unique : suivi, retours de paiement, connexion. */
export function Frame({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md space-y-5 px-4 py-10">
      <Link href="/" className="inline-block"><Brand /></Link>
      <div>
        <h1 className="break-words text-2xl font-bold">{title}</h1>
        {sub && <p className="mt-1 text-sm text-dim">{sub}</p>}
      </div>
      {children}
    </main>
  );
}
