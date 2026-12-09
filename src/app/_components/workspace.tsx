import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { getOperator } from "../../server/auth/session";
import { blueskyEnabled } from "../../server/providers/bluesky";
import { signOut } from "../sign-in/actions";
import { NavPending } from "./ui/nav-pending";
import { ThemeSwitcher } from "./ui/theme-switcher";
import { NavigationSkeletons } from "./workspace-skeleton";
import {
  HistoryIcon,
  InboxIcon,
  SearchIcon,
  ShieldIcon,
  SignalMark,
  SignOutIcon,
  SlidersIcon,
} from "./ui/icons";

const links: readonly {
  href: "/discovery" | "/review" | "/history" | "/settings";
  label: string;
  icon: ComponentType<{ className?: string }>;
}[] = [
  { href: "/discovery", label: "Discovery", icon: SearchIcon },
  { href: "/review", label: "Review", icon: InboxIcon },
  { href: "/history", label: "Search History", icon: HistoryIcon },
  { href: "/settings", label: "Settings", icon: SlidersIcon },
];

export type WorkspaceHref = (typeof links)[number]["href"];

export async function Workspace({
  current,
  children,
}: {
  current: WorkspaceHref;
  children: ReactNode;
}) {
  // Cached per request: the page has already verified this session.
  const session = await getOperator();
  const operator =
    session.status === "ready"
      ? (session.actor.name ?? session.actor.email)
      : null;
  return (
    <WorkspaceFrame
      current={current}
      footer={
        <>
          {operator && (
            <div className="grid min-w-0 gap-1 px-2">
              <span className="text-xs text-on-chrome-muted">Signed in as</span>
              <span className="truncate text-sm font-medium" title={operator}>
                {operator}
              </span>
            </div>
          )}
          <div className="grid gap-1 px-2">
            <span className="text-xs text-on-chrome-muted">Environment</span>
            <span className="flex items-center gap-2 text-sm font-medium whitespace-nowrap">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-chrome-caution"
              />
              {blueskyEnabled() ? "Synthetic + Bluesky" : "Synthetic Data"}
            </span>
          </div>
          <div className="px-2 lg:w-full">
            <ThemeSwitcher chrome />
          </div>
          <Link
            href="/privacy"
            className="flex min-h-10 items-center gap-3 rounded-signal-sm px-3 py-2 text-sm text-on-chrome-muted transition-colors duration-(--signal-duration-fast) hover:bg-chrome-raised hover:text-on-chrome lg:w-full"
          >
            <ShieldIcon className="size-4.5 shrink-0" />
            Privacy and terms
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="flex min-h-10 items-center gap-3 rounded-signal-sm px-3 py-2 text-sm text-on-chrome-muted transition-colors duration-(--signal-duration-fast) hover:bg-chrome-raised hover:text-on-chrome lg:w-full"
            >
              <SignOutIcon className="size-4.5 shrink-0" />
              Sign out
            </button>
          </form>
        </>
      }
    >
      {children}
    </WorkspaceFrame>
  );
}

// The sidebar and main region without any data reads, so a route's loading
// state can show the same frame instantly while the page renders.
export function WorkspaceFrame({
  current,
  footer,
  children,
}: {
  current: WorkspaceHref;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#main-content"
        className="sr-only z-20 focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:rounded-signal-sm focus:bg-surface focus:px-4 focus:py-3 focus:font-medium focus:shadow-raised"
      >
        Skip to content
      </a>
      {/* The header fills the grid row; its content sticks while the page scrolls. */}
      <header className="border-b border-white/10 bg-chrome text-on-chrome lg:border-r lg:border-b-0 [&_:focus-visible]:outline-chrome-accent">
        <div className="flex flex-col gap-4 px-4 py-4 lg:sticky lg:top-0 lg:h-dvh lg:gap-8 lg:overflow-y-auto lg:py-6">
          <Link
            href="/"
            className="flex w-fit items-center gap-2.5 rounded-signal-sm px-2 py-1 text-lg font-semibold tracking-[0.04em]"
          >
            <SignalMark className="size-6 text-on-chrome" />
            SIGNAL
          </Link>
          <nav aria-label="Workspace">
            <ul className="flex flex-wrap gap-1 lg:flex-col">
              {links.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={current === href ? "page" : undefined}
                    className="relative flex min-h-10 items-center gap-3 rounded-signal-sm px-3 py-2 text-sm font-medium text-on-chrome-muted transition-colors duration-(--signal-duration-fast) hover:bg-chrome-raised hover:text-on-chrome aria-[current=page]:bg-chrome-raised aria-[current=page]:text-on-chrome lg:before:absolute lg:before:inset-y-2 lg:before:-left-4 lg:before:w-0.5 lg:before:rounded-r-full lg:before:bg-transparent lg:aria-[current=page]:before:bg-chrome-accent"
                  >
                    <Icon className="size-4.5 shrink-0" />
                    {label}
                    <span className="ml-auto">
                      <NavPending href={href} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 lg:mt-auto lg:flex-col lg:items-stretch">
            {footer}
          </div>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="signal-enter mx-auto w-full min-w-0 max-w-6xl space-y-8 px-5 py-8 outline-none sm:px-8 lg:px-12 lg:py-12"
      >
        {children}
        <NavigationSkeletons />
      </main>
    </div>
  );
}
