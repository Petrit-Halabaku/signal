import Link from "next/link";

// A segmented set of links between views of one page. Each view is a URL, so
// the control is navigation (aria-current), not an ARIA tab widget.
export function TabNav({
  label,
  items,
}: {
  label: string;
  items: { href: string; label: string; current: boolean }[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex w-fit max-w-full flex-wrap gap-1 rounded-signal border border-border bg-surface-sunken p-1">
        {items.map(({ href, label: text, current }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className="flex min-h-9 items-center rounded-signal-sm px-3 text-sm font-medium whitespace-nowrap text-muted transition-colors duration-(--signal-duration-fast) hover:text-foreground aria-[current=page]:bg-surface aria-[current=page]:text-foreground aria-[current=page]:shadow-raised aria-[current=page]:ring-1 aria-[current=page]:ring-border"
            >
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
