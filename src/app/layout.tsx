import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { themeStorageKey } from "./_components/ui/theme";
import "./globals.css";

// Applies a saved theme before first paint so a chosen theme never flashes.
const themeScript = `try{var t=localStorage.getItem(${JSON.stringify(themeStorageKey)});if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export const metadata: Metadata = {
  title: "SIGNAL",
  description:
    "Social listening workspace that finds public posts about life events and drafts reviewable conversation openers for life-insurance outreach.",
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
