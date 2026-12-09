import Link from "next/link";
import type { ReactNode } from "react";
import { AuthMotion } from "./auth-motion";
import { SignalMark } from "./ui/icons";
import { ThemeSwitcher } from "./ui/theme-switcher";

const principles = [
  "Public, attributed sources only",
  "Policy checks before any draft",
  "A person reviews every message",
  "Nothing is sent automatically",
];

// Shared frame for the signed-out pages: a typographic brand panel on wide
// screens and a single focused column for the form. Elements marked
// data-auth-reveal animate in when motion is allowed (AuthMotion); without
// JavaScript or with reduced motion they are simply shown.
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
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <AuthMotion />
      <aside
        aria-label="About SIGNAL"
        className="relative hidden overflow-hidden border-r border-white/10 bg-chrome p-12 text-on-chrome lg:flex lg:flex-col lg:justify-between xl:p-16 [&_:focus-visible]:outline-chrome-accent"
      >
        <svg
          viewBox="0 0 200 200"
          aria-hidden="true"
          focusable="false"
          className="pointer-events-none absolute -bottom-40 -left-40 size-[34rem] text-chrome-accent"
        >
          {[0, 1, 2, 3].map((ring) => (
            <circle
              key={ring}
              data-auth-ring
              cx="100"
              cy="100"
              r="96"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.6"
              opacity="0"
            />
          ))}
        </svg>
        <Link
          href="/"
          data-auth-reveal
          className="relative flex w-fit items-center gap-2.5 rounded-signal-sm text-lg font-semibold tracking-[0.04em]"
        >
          <SignalMark className="size-6" />
          SIGNAL
        </Link>
        <div className="relative grid max-w-xl gap-12">
          <p className="text-[clamp(2.75rem,5vw,4.5rem)] leading-[0.95] font-semibold tracking-[-0.045em]">
            <span className="block overflow-hidden pb-[0.08em]">
              <span data-auth-line data-auth-reveal className="block">
                Listen first.
              </span>
            </span>
            <span className="block overflow-hidden pb-[0.08em]">
              <span
                data-auth-line
                data-auth-reveal
                className="block text-chrome-accent"
              >
                Reply with care.
              </span>
            </span>
          </p>
          <ol className="grid divide-y divide-white/10 border-y border-white/10">
            {principles.map((principle, index) => (
              <li
                key={principle}
                data-auth-item
                data-auth-reveal
                className="flex items-baseline gap-5 py-3.5 text-base"
              >
                <span className="w-5 text-sm text-on-chrome-muted tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {principle}
              </li>
            ))}
          </ol>
        </div>
        <p data-auth-reveal className="relative text-xs text-on-chrome-muted">
          Synthetic workspace · Operator accounts only
        </p>
      </aside>
      <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-8 px-5 py-10">
        <Link
          href="/"
          className="flex w-fit items-center gap-2.5 text-lg font-semibold tracking-[0.04em] lg:hidden"
        >
          <SignalMark className="size-6" />
          SIGNAL
        </Link>
        <div data-auth-field className="grid gap-2">
          <h1 className="text-[2rem] leading-[1.1] font-semibold tracking-[-0.03em]">
            {title}
          </h1>
          <p className="text-muted">{description}</p>
        </div>
        <div data-auth-field>{children}</div>
        {footer && (
          <p data-auth-field className="text-sm text-muted">
            {footer}
          </p>
        )}
        <div
          data-auth-field
          className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5"
        >
          <Link href="/privacy" className="signal-link w-fit text-sm">
            Privacy and terms
          </Link>
          <ThemeSwitcher />
        </div>
      </main>
    </div>
  );
}
