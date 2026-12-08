import type { ReactNode } from "react";

// Key/value metadata. Values that are identifiers render in monospace.
export function MetaList({
  items,
}: {
  items: { term: string; value: ReactNode; mono?: boolean }[];
}) {
  return (
    <dl className="grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
      {items.map(({ term, value, mono }) => (
        <div key={term} className="contents">
          <dt className="text-muted">{term}</dt>
          <dd
            className={
              mono ? "font-mono text-[0.8125rem] break-all" : "wrap-anywhere"
            }
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
