import type { HTMLAttributes } from "react";
import { cx } from "./tone";

type CardTag = "section" | "div" | "li" | "article" | "aside";

// The base surface. Sections keep their own aria-labelledby, so a card never
// adds or removes a landmark on its own.
export function Card({
  as: Tag = "div",
  padded = true,
  className,
  ...props
}: HTMLAttributes<HTMLElement> & { as?: CardTag; padded?: boolean }) {
  return (
    <Tag
      className={cx("signal-card min-w-0", padded && "p-5 sm:p-6", className)}
      {...props}
    />
  );
}
