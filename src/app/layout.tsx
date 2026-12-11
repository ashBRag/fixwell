import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next } from "next/font/google";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

// Atkinson Hyperlegible was drawn for low-vision readers: clear, distinct
// letterforms suit customers reading times and codes on a phone in a hurry.
const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-atkinson",
});

// Used only for the booking reference, which people read aloud to staff.
const atkinsonMono = Atkinson_Hyperlegible_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-atkinson-mono",
});

export const metadata: Metadata = {
  title: { default: "Book a device diagnosis — Fixwell", template: "%s — Fixwell" },
  description: "See open times, book a phone or laptop diagnosis, and manage your booking.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f8f6f1",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en-IN" className={`${atkinson.variable} ${atkinsonMono.variable}`}>
      <body className="min-h-dvh antialiased">
        <a
          href="#main"
          className="bg-ink text-paper sr-only z-50 rounded-md px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
