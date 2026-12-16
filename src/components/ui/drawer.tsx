"use client";

import * as D from "@radix-ui/react-dialog";
import { btn } from "./kit";

/** Panneau latéral pour le détail et l'édition. */
export function Drawer({ trigger, title, children, variant = "quiet", size = "sm" }: {
  trigger: React.ReactNode;
  title: string;
  children: React.ReactNode;
  variant?: "solid" | "quiet";
  size?: "sm" | "md";
}) {
  return (
    <D.Root>
      <D.Trigger className={btn(variant, size)}>{trigger}</D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/70" />
        <D.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-line bg-panel text-left">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3">
            <D.Title className="min-w-0 break-words font-heading text-base font-bold">{title}</D.Title>
            <D.Close className={btn("quiet", "sm")}>Fermer</D.Close>
          </header>
          <D.Description className="sr-only">{title}</D.Description>
          <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
