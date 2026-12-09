"use client";

import { useLinkStatus } from "next/link";
import { ArrowRightIcon, Spinner } from "./icons";

// Inline feedback for a Link whose destination renders on the server. It
// appears only if navigation takes longer than a moment, so fast transitions
// stay quiet. Decorative: the page announces itself when it arrives.
export function PendingHint({ arrow = false }: { arrow?: boolean }) {
  const { pending } = useLinkStatus();
  if (pending)
    return (
      <span aria-hidden="true" className="signal-pending inline-flex">
        <Spinner className="size-4" />
      </span>
    );
  return arrow ? <ArrowRightIcon className="size-4" /> : null;
}
