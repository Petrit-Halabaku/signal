"use client";

import { useEffect } from "react";
import { loadMotion } from "./motion";

// Smooth scrolling and the home page animations. Everything here is an
// enhancement: the server-rendered page is complete and readable without it,
// and nothing runs when the visitor prefers reduced motion. Elements are only
// hidden for an entrance when they start below the fold, so nothing that is
// already on screen flickers after hydration.
export function HomeMotion() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: no-preference)");
    if (!media.matches) return;
    let cancelled = false;
    let teardown = () => {};

    loadMotion().then(({ gsap, ScrollTrigger, Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({ anchors: true, lerp: 0.12 });
      lenis.on("scroll", ScrollTrigger.update);
      const tick = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);

      let refresh = () => {};
      const context = gsap.context(() => {
        // Hero: a scan line walks the incoming posts and each verdict lands.
        const feed = document.querySelector<HTMLElement>("[data-feed]");
        const scan = feed?.querySelector<HTMLElement>("[data-feed-scan]");
        const rows = gsap.utils.toArray<HTMLElement>("[data-feed-row]");
        const verdicts = gsap.utils.toArray<HTMLElement>("[data-feed-verdict]");
        if (feed && scan && rows.length) {
          const loop = gsap.timeline({
            repeat: -1,
            delay: 1.4,
            defaults: { ease: "power2.out" },
          });
          loop
            .to(rows, { opacity: 0.35, duration: 0.4 })
            .to(verdicts, { opacity: 0, y: 4, duration: 0.3 }, "<")
            .set(scan, { opacity: 1 });
          rows.forEach((row, index) => {
            loop
              .to(scan, {
                y: () => row.offsetTop,
                height: () => row.offsetHeight,
                duration: 0.5,
                ease: "power2.inOut",
              })
              .to(row, { opacity: 1, duration: 0.3 }, "-=0.15")
              .to(verdicts[index], { opacity: 1, y: 0, duration: 0.35 }, "<")
              .to({}, { duration: 0.45 });
          });
          loop
            .to(scan, { opacity: 0, duration: 0.4 })
            .to({}, { duration: 2.4 });
          // Only animate while the hero is on screen.
          ScrollTrigger.create({
            trigger: feed,
            start: "top bottom",
            end: "bottom top",
            onToggle: (self) => (self.isActive ? loop.play() : loop.pause()),
          });
          refresh = () => loop.invalidate();
          ScrollTrigger.addEventListener("refreshInit", refresh);
        }

        // Radiating rings from the brand mark. Hidden by default in CSS.
        gsap.utils.toArray<SVGElement>("[data-ring]").forEach((ring, index) => {
          gsap.fromTo(
            ring,
            { scale: 0.2, opacity: 0.55, transformOrigin: "50% 50%" },
            {
              scale: 1,
              opacity: 0,
              duration: 4.2,
              ease: "power1.out",
              repeat: -1,
              delay: index * 1.4,
            },
          );
        });

        // Sections below the fold rise into place as they arrive.
        const fold = window.innerHeight;
        const below = gsap.utils
          .toArray<HTMLElement>("[data-reveal]")
          .filter((element) => element.getBoundingClientRect().top > fold);
        gsap.set(below, { opacity: 0, y: 28 });
        ScrollTrigger.batch(below, {
          start: "top 88%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              opacity: 1,
              y: 0,
              duration: 0.8,
              stagger: 0.08,
              ease: "power3.out",
            }),
        });

        // The workflow rail fills with scroll and each step lights up.
        const rail = document.querySelector<HTMLElement>("[data-rail-fill]");
        if (rail)
          gsap.fromTo(
            rail,
            { scaleY: 0 },
            {
              scaleY: 1,
              ease: "none",
              transformOrigin: "50% 0%",
              scrollTrigger: {
                trigger: "[data-rail]",
                start: "top 70%",
                end: "bottom 60%",
                scrub: true,
              },
            },
          );
        gsap.utils.toArray<HTMLElement>("[data-step]").forEach((step) => {
          gsap.fromTo(
            step,
            { opacity: 0.3 },
            {
              opacity: 1,
              ease: "none",
              scrollTrigger: {
                trigger: step,
                start: "top 80%",
                end: "top 55%",
                scrub: true,
              },
            },
          );
        });
      });

      teardown = () => {
        ScrollTrigger.removeEventListener("refreshInit", refresh);
        context.revert();
        gsap.ticker.remove(tick);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
      };
    });

    // A visitor who switches on reduced motion mid-visit gets a still page.
    const stop = () => {
      if (!media.matches) teardown();
    };
    media.addEventListener("change", stop);
    return () => {
      cancelled = true;
      media.removeEventListener("change", stop);
      teardown();
    };
  }, []);

  return null;
}
