"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

export default function ErrorBoundary({ reset }: { reset: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold">
        This page couldn’t load
      </h1>
      <p role="alert">Try again or return to Search History.</p>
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
