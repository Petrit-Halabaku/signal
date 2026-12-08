import type { ButtonHTMLAttributes } from "react";
import { Spinner } from "./icons";
import { cx } from "./tone";

const variants = {
  primary: "signal-button",
  secondary: "signal-button-secondary",
} as const;

// A native button with SIGNAL styling. While pending, a decorative spinner
// precedes the label; the caller supplies the pending label so the accessible
// name always states what is happening.
export function Button({
  variant = "primary",
  pending = false,
  className,
  children,
  type = "submit",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  pending?: boolean;
}) {
  return (
    <button type={type} className={cx(variants[variant], className)} {...props}>
      {pending && <Spinner />}
      {children}
    </button>
  );
}
