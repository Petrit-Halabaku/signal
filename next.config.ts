import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Reuse a visited workspace page for 30 seconds on back, forward and
    // repeat navigation. Every mutation is a server action that revalidates
    // its paths or changes cookies, which clears this cache, and polling
    // uses router.refresh, which bypasses it.
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
