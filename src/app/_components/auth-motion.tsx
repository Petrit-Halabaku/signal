"use client";

import { useEffect } from "react";

// Entrance for the sign-in and registration pages: the statement rises line
// by line, the principles and form follow, and rings pulse from the corner.
// GSAP loads as a separate chunk only when motion is allowed. The pre-paint
// script in the root layout marks <html class="signal-motion"> in that case,
// so the elements start hidden instead of flashing; a CSS fallback reveals
// them if the script never runs.
export function AuthMotion() {
  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches)
      return;
    let cancelled = false;
    let revert = () => {};
    import("gsap").then(({ gsap }) => {
      if (cancelled) return;
      const context = gsap.context(() => {
        const intro = gsap.timeline({ defaults: { ease: "power3.out" } });
        intro
          .fromTo(
            "[data-auth-line]",
            // y resets the pixel offset GSAP reads from the CSS start state.
            { y: 0, yPercent: 110, opacity: 1 },
            {
              y: 0,
              yPercent: 0,
              opacity: 1,
              duration: 0.9,
              stagger: 0.12,
              ease: "power4.out",
            },
          )
          .fromTo(
            "aside [data-auth-reveal]:not([data-auth-line])",
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.6, stagger: 0.06 },
            0.25,
          )
          // The form only moves; it never fades, so it is readable (and
          // passes contrast checks) from the first frame.
          .fromTo(
            "[data-auth-field]",
            { y: 16 },
            { y: 0, duration: 0.6, stagger: 0.06 },
            0.05,
          );
        gsap.utils.toArray<SVGElement>("[data-auth-ring]").forEach((ring, i) =>
          gsap.fromTo(
            ring,
            { scale: 0.15, opacity: 0.5, transformOrigin: "50% 50%" },
            {
              scale: 1,
              opacity: 0,
              duration: 5,
              ease: "power1.out",
              repeat: -1,
              delay: 0.6 + i * 1.25,
            },
          ),
        );
      });
      revert = () => context.revert();
    });
    return () => {
      cancelled = true;
      revert();
    };
  }, []);
  return null;
}
