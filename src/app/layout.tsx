import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { themeStorageKey } from "./_components/ui/theme";
import "./globals.css";

// Runs before first paint: applies a saved theme so it never flashes, and
// marks <html> when motion is allowed so entrance animations can start hidden.
const themeScript = `try{var d=document.documentElement,t=localStorage.getItem(${JSON.stringify(themeStorageKey)});if(t==="light"||t==="dark")d.dataset.theme=t;if(matchMedia("(prefers-reduced-motion: no-preference)").matches)d.classList.add("signal-motion")}catch(e){}`;

export const metadata: Metadata = {
  title: "SIGNAL",
  description:
    "Social listening workspace that drafts reviewable replies to public life-insurance questions.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0b" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The script may set data-theme before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
