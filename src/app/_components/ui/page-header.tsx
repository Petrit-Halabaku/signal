import type { ReactNode } from "react";

// Every workspace page opens with the same header: an optional technical
// eyebrow, the page's single h1, an optional description and actions.
export function PageHeader({
  eyebrow,
  title,
  description,
  children,
  titleClassName = "",
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  titleClassName?: string;
}) {
  return (
    <header className="grid gap-2.5 pb-2">
      {eyebrow && <div className="signal-eyebrow">{eyebrow}</div>}
      <h1
        className={`text-[2rem] leading-[1.1] font-semibold tracking-[-0.03em] sm:text-[2.5rem] ${titleClassName}`}
      >
        {title}
      </h1>
      {description && (
        <div className="max-w-[60ch] text-[1.0625rem] text-muted">
          {description}
        </div>
      )}
      {children}
    </header>
  );
}

// A heading for a region within a page, with an optional count or note.
export function SectionTitle({
  id,
  children,
  aside,
  level = 2,
  tabIndex,
}: {
  id?: string;
  children: ReactNode;
  aside?: ReactNode;
  level?: 2 | 3;
  tabIndex?: number;
}) {
  const Heading = `h${level}` as const;
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <Heading
        id={id}
        tabIndex={tabIndex}
        className={
          level === 2
            ? "text-base font-semibold tracking-[-0.01em]"
            : "text-sm font-semibold"
        }
      >
        {children}
      </Heading>
      {aside}
    </div>
  );
}
