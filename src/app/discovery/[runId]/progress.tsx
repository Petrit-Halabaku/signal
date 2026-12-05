"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function RefreshWhileRunning({
  leaseExpiresAt,
}: {
  leaseExpiresAt: string;
}) {
  const router = useRouter();
  useEffect(() => {
    const interval = window.setInterval(() => router.refresh(), 2_000);
    const stop = window.setTimeout(
      () => {
        window.clearInterval(interval);
        router.refresh();
      },
      Math.max(0, Date.parse(leaseExpiresAt) - Date.now()) + 250,
    );
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(stop);
    };
  }, [router, leaseExpiresAt]);
  return null;
}
