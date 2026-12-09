import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldIcon, SignalMark } from "./ui/icons";
import { ThemeSwitcher } from "./ui/theme-switcher";

const principles = [
  "Public, attributed sources only",
  "Policy checks before any draft",
  "A person reviews every message",
  "Nothing is sent automatically",
];

// Shared frame for the signed-out pages: a brand panel on wide screens and a
// single focused column for the form.
export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside
        aria-label="About SIGNAL"
        className="hidden bg-chrome p-12 text-on-chrome lg:flex lg:flex-col lg:justify-between"
      >
        <div className="flex items-center gap-2.5 text-lg font-semibold tracking-[0.04em]">
          <SignalMark className="size-6" />
          SIGNAL
        </div>
        <div className="grid max-w-md gap-6">
          <p className="text-3xl leading-tight font-semibold tracking-[-0.02em]">
            Listen first. Reply with care.
          </p>
          <ul className="grid gap-3 text-sm text-on-chrome-muted">
            {principles.map((principle) => (
              <li key={principle} className="flex items-center gap-3">
                <ShieldIcon className="size-4 shrink-0 text-chrome-accent" />
                {principle}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-on-chrome-muted">
          Synthetic workspace · Local operators only
        </p>
      </aside>
      <main className="signal-enter mx-auto grid min-h-dvh w-full max-w-md content-center gap-8 px-5 py-10">
        <Link
          href="/"
          className="flex w-fit items-center gap-2.5 text-lg font-semibold tracking-[0.04em] lg:hidden"
        >
          <SignalMark className="size-6" />
          SIGNAL
        </Link>
        <div className="grid gap-2">
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
          <p className="text-sm text-muted">{description}</p>
        </div>
        {children}
        {footer && <p className="text-sm text-muted">{footer}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/privacy" className="signal-link w-fit text-sm">
            Privacy and terms
          </Link>
          <ThemeSwitcher />
        </div>
      </main>
    </div>
  );
}
