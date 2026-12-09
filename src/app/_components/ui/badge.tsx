import type { HTMLAttributes } from "react";
import { cx, toneDot, toneSurface, type Tone } from "./tone";

// A compact status label. The dot is decorative; the text carries the state.
export function Badge({
  tone = "neutral",
  pulse = false,
  as: Tag = "span",
  className,
  children,
  ...props
}: HTMLAttributes<HTMLElement> & {
  tone?: Tone;
  pulse?: boolean;
  as?: "span" | "p";
}) {
  return (
    <Tag
      className={cx(
        "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full whitespace-nowrap px-2.5 py-0.5 text-xs font-semibold",
        toneSurface[tone],
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cx(
          "size-1.5 shrink-0 rounded-full",
          toneDot[tone],
          pulse && "signal-pulse",
        )}
      />
      {children}
    </Tag>
  );
}
