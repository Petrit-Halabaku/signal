import type { ReactNode } from "react";

// Shown wherever a list has nothing to display. The text says why.
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-signal border border-dashed border-control-border/60 px-5 py-8 text-center text-muted">
      {children}
    </div>
  );
}
