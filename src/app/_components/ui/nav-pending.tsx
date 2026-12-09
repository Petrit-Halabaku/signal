"use client";

import { useLinkStatus } from "next/link";
import { useEffect } from "react";
import { Spinner } from "./icons";

// Inside a sidebar Link: while its navigation is pending, marks <html> with
// the destination so the matching skeleton replaces the current page, and
// shows a small spinner on the link itself.
export function NavPending({ href }: { href: string }) {
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (!pending) return;
    const root = document.documentElement;
    root.dataset.pendingNav = href;
    return () => {
      if (root.dataset.pendingNav === href) delete root.dataset.pendingNav;
    };
  }, [pending, href]);
  return pending ? (
    <span aria-hidden="true" className="signal-pending inline-flex">
      <Spinner className="size-4" />
    </span>
  ) : null;
}
