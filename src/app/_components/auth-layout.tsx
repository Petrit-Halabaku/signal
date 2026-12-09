import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { SignalMark } from "./ui/icons";
import { ThemeSwitcher } from "./ui/theme-switcher";

// Each signed-out page has its own panel: sign-in reminds a returning
// operator what is kept for them, registration explains the workflow.
const panels = {
  "sign-in": {
    lines: ["Welcome back.", "Pick up where you left off."],
    listLabel: "What SIGNAL keeps for you",
    items: [
      "Your searches and drafts, visible only to you",
      "Drafts held until you review them",
      "Nothing sent for you: you post every reply yourself",
      "Live posts deleted after 24 hours",
    ],
  },
  "sign-up": {
    lines: ["Listen first.", "Reply with care."],
    listLabel: "How SIGNAL works",
    items: [
      "Search public, attributed conversations",
      "Policy checks screen every post",
      "A draft is written only for eligible posts",
      "You review it, and you post it yourself",
    ],
  },
} as const;

// Stagger position for the CSS entrance (see globals.css).
const order = (i: number) => ({ "--i": i }) as CSSProperties;

// Shared frame for the signed-out pages: a typographic brand panel on wide
// screens and a single focused column for the form. The entrance is pure CSS,
// so it starts with the first paint; with reduced motion nothing moves.
export function AuthLayout({
  variant,
  title,
  description,
  children,
  footer,
}: {
  variant: keyof typeof panels;
  title: string;
  description: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const panel = panels[variant];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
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
              style={order(ring)}
              cx="100"
              cy="100"
              r="96"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.6"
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
          <p className="text-[clamp(2.75rem,5vw,4.5rem)] leading-[0.95] font-semibold tracking-[-0.045em] text-balance">
            {panel.lines.map((line, index) => (
              <span key={line} className="block overflow-hidden pb-[0.08em]">
                <span
                  data-auth-line
                  style={order(index)}
                  className={`block ${index === 1 ? "text-chrome-accent" : ""}`}
                >
                  {line}
                </span>
              </span>
            ))}
          </p>
          <div className="grid gap-4">
            <p
              data-auth-reveal
              style={order(0)}
              className="text-sm text-on-chrome-muted"
            >
              {panel.listLabel}
            </p>
            <ol className="grid divide-y divide-white/10 border-y border-white/10">
              {panel.items.map((item, index) => (
                <li
                  key={item}
                  data-auth-reveal
                  style={order(index + 1)}
                  className="flex items-baseline gap-5 py-3.5 text-base"
                >
                  <span className="w-5 text-sm text-on-chrome-muted tabular-nums">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {item}
                </li>
              ))}
            </ol>
          </div>
        </div>
        <p
          data-auth-reveal
          style={order(6)}
          className="relative text-xs text-on-chrome-muted"
        >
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
        <div data-auth-field style={order(0)} className="grid gap-2">
          <h1 className="text-[2rem] leading-[1.1] font-semibold tracking-[-0.03em]">
            {title}
          </h1>
          <p className="text-muted">{description}</p>
        </div>
        <div data-auth-field style={order(1)}>
          {children}
        </div>
        {footer && (
          <p data-auth-field style={order(2)} className="text-sm text-muted">
            {footer}
          </p>
        )}
        <div
          data-auth-field
          style={order(3)}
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
