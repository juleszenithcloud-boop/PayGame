"use client";

import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

const Overlay = () => <D.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />;
const CloseButton = ({ className }: { className?: string }) => (
  <D.Close aria-label="Fermer" className={cn("absolute right-4 top-4 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-accent", className)}>
    <X className="size-4" />
  </D.Close>
);

export function DialogContent({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <D.Portal>
      <Overlay />
      <D.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 text-left shadow-xl">
        <D.Title className="pr-8 font-heading text-lg font-bold text-accent">{title}</D.Title>
        <D.Description className={cn("mt-1 text-sm text-muted-foreground", !description && "sr-only")}>{description ?? title}</D.Description>
        <div className="mt-4">{children}</div>
        <CloseButton />
      </D.Content>
    </D.Portal>
  );
}

/** Panneau latéral (« Sheet »). */
export function SheetContent({ title, children, side = "right", className }: { title: string; children: React.ReactNode; side?: "left" | "right"; className?: string }) {
  return (
    <D.Portal>
      <Overlay />
      <D.Content
        className={cn(
          "fixed inset-y-0 z-50 flex w-[min(34rem,100%)] flex-col overflow-y-auto bg-card text-left shadow-[0_0_60px_-10px_rgb(0_0_0/0.9)] data-[state=open]:animate-in",
          side === "right" ? "right-0 border-l border-border data-[state=open]:slide-in-from-right" : "left-0 data-[state=open]:slide-in-from-left",
          className,
        )}
      >
        <D.Title className="sr-only">{title}</D.Title>
        <D.Description className="sr-only">{title}</D.Description>
        {children}
        <CloseButton />
      </D.Content>
    </D.Portal>
  );
}
