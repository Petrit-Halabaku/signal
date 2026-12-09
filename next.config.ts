import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The dev server only trusts localhost by default; SIGNAL is opened at
  // 127.0.0.1, so without this its scripts and HMR are refused and the page
  // never hydrates (buttons such as the theme switcher do nothing).
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    // Reuse a visited workspace page for 30 seconds on back, forward and
    // repeat navigation. Every mutation is a server action that revalidates
    // its paths or changes cookies, which clears this cache, and polling
    // uses router.refresh, which bypasses it.
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
