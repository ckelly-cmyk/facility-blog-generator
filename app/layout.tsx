import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Facility Blog Generator (internal demo) — Senior Justice",
  description:
    "Internal demo: finds low-rated nursing homes in a county, researches inspection history and legal/media coverage, and drafts a reviewable blog post per facility.",
  // Deliberate: this app has no login gate (by design, for this demo), so
  // keep it out of search indexes until a human has reviewed and approved
  // any given draft. This is a free safety default, not an access control.
  robots: { index: false, follow: false, nocache: true },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
