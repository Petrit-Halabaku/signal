"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { AlertIcon } from "./_components/ui/icons";

export default function ErrorBoundary({ reset }: { reset: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-5 p-6">
      <AlertIcon className="size-6 text-critical" />
      <h1
        ref={heading}
        tabIndex={-1}
        className="text-2xl font-semibold tracking-[-0.02em]"
      >
        This page couldn’t load
      </h1>
      <p role="alert" className="text-muted">
        Try again or return to Search History.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="signal-button" onClick={reset}>
          Try again
        </button>
        <Link href="/history" className="signal-link">
          Open Search History
        </Link>
      </div>
    </main>
  );
}
