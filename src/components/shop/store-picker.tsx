import { ArrowRight, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Sélecteur de boutique par slug ou ID : simple formulaire GET, sans JS. */
export function StorePicker({ current }: { current?: string }) {
  return (
    <form action="/" method="get" className="flex items-center gap-2">
      <label htmlFor="store" className="sr-only">Boutique (slug ou ID)</label>
      <div className="relative">
        <Store className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden />
        <Input id="store" name="store" defaultValue={current} placeholder="Changer de boutique" className="h-9 w-48 pl-9 font-mono text-xs sm:w-56" />
      </div>
      <Button type="submit" size="icon" variant="outline" aria-label="Ouvrir la boutique"><ArrowRight /></Button>
    </form>
  );
}
