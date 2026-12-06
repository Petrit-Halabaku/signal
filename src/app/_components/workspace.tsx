import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "../sign-in/actions";

const links = [
  { href: "/discovery", label: "Discovery" },
  { href: "/review", label: "Review" },
  { href: "/history", label: "Search History" },
  { href: "/settings", label: "Settings" },
] as const;

export function Workspace({
  current,
  children,
}: {
  current: (typeof links)[number]["href"];
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
      <a
        href="#main-content"
        className="sr-only z-10 focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:rounded-md focus:bg-surface focus:p-3"
      >
        Skip to content
      </a>
      <header className="grid gap-4 bg-[var(--palette-brand-black)] px-5 py-4 text-white lg:content-start lg:gap-7 lg:px-5 lg:py-8 [&_:focus-visible]:outline-[#ff7770]">
        <Link href="/" className="w-fit text-xl font-bold tracking-tight">
          SIGNAL
        </Link>
        <nav aria-label="Workspace" className="flex flex-wrap gap-2 lg:grid">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={current === href ? "page" : undefined}
              className="rounded-md px-3 py-2 hover:bg-white/10 aria-[current=page]:bg-white/15 aria-[current=page]:font-semibold"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 lg:items-start lg:flex-col">
          <span className="whitespace-nowrap text-sm text-neutral-300">
            Synthetic Data
          </span>
          <form action={signOut}>
            <button
              type="submit"
              className="rounded-sm text-sm underline underline-offset-4 hover:text-neutral-300"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full min-w-0 max-w-6xl space-y-7 px-5 py-8 sm:px-8 lg:px-10 lg:py-10"
      >
        {children}
      </main>
    </div>
  );
}
