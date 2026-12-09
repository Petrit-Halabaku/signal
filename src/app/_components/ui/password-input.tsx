"use client";

import { useState, type ComponentProps } from "react";

// A password field with a labelled Show/Hide toggle inside its right edge.
// The toggle keeps the field's value and caret; it only swaps the type.
export function PasswordInput({
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        spellCheck={false}
        autoCapitalize="none"
        className={`signal-input pr-18 ${className}`}
      />
      <button
        type="button"
        className="signal-input-adornment"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
