import type { ReactNode } from "react";
import { AlertIcon, InfoIcon, ShieldIcon } from "./icons";
import { cx, toneText, type Tone } from "./tone";

const icons = { info: InfoIcon, alert: AlertIcon, shield: ShieldIcon };

// An inline, non-interrupting note. The id lands on the text itself so that a
// control can reference exactly that text with aria-describedby.
export function Notice({
  id,
  tone = "neutral",
  icon = "info",
  className,
  children,
}: {
  id?: string;
  tone?: Tone;
  icon?: keyof typeof icons;
  className?: string;
  children: ReactNode;
}) {
  const Icon = icons[icon];
  return (
    <div
      className={cx(
        "flex gap-3 rounded-signal-sm border border-border bg-surface-sunken px-3.5 py-3 text-sm",
        className,
      )}
    >
      <Icon className={cx("mt-px size-4 shrink-0", toneText[tone])} />
      <p id={id} className="text-muted">
        {children}
      </p>
    </div>
  );
}
