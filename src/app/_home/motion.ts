// Motion for the public home page only. GSAP, ScrollTrigger and Lenis load as
// separate chunks after hydration, and only when the visitor has not asked
// for reduced motion. Workspace pages never import this module.

export function motionAllowed() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: no-preference)").matches
  );
}

async function load() {
  const [{ gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
    import("gsap"),
    import("gsap/ScrollTrigger"),
    import("lenis"),
  ]);
  gsap.registerPlugin(ScrollTrigger);
  return { gsap, ScrollTrigger, Lenis };
}

let loading: ReturnType<typeof load> | null = null;

export function loadMotion() {
  loading ??= load();
  return loading;
}
