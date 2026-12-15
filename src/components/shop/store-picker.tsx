/** Sélecteur de boutique par slug ou ID : simple formulaire GET, sans JS. */
export function StorePicker({ current }: { current?: string }) {
  return (
    <form action="/" method="get" className="flex items-center gap-2">
      <label htmlFor="store" className="sr-only">Boutique (slug ou ID)</label>
      <input
        id="store"
        name="store"
        defaultValue={current}
        placeholder="slug ou ID de boutique"
        className="w-52 rounded-md border border-input bg-card px-3 py-1.5 font-mono text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
      />
      <button type="submit" className="rounded-md bg-accent px-3 py-1.5 font-heading text-xs font-semibold text-accent-foreground hover:bg-primary">
        Ouvrir
      </button>
    </form>
  );
}
