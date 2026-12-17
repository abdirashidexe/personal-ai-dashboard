import type { Metadata } from "next";
import { Suspense } from "react";
import { Fraunces, Jost, Space_Mono } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Backdrop } from "@/components/retro/Backdrop";
import { BASE_PATH } from "@/lib/basePath";

const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["SOFT", "WONK", "opsz"],
  variable: "--font-fraunces",
});

const jost = Jost({
  subsets: ["latin"],
  variable: "--font-jost",
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-mono",
});

export const metadata: Metadata = {
  title: "aporia",
  description: "aporia — your personal command centre",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`h-full ${fraunces.variable} ${jost.variable} ${spaceMono.variable}`}
    >
      <head>
        {/* Theme init: runs synchronously before first paint to prevent flash. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src={`${BASE_PATH}/theme-init.js`} />
        {/*
          Restrictive CSP: allow fetch only to self and loopback Ollama origins.
          No default-src or script-src: static export requires inline scripts.
        */}
        <meta
          httpEquiv="Content-Security-Policy"
          content={[
            "connect-src 'self'",
            "http://127.0.0.1:*",
            "http://localhost:*",
            "http://[::1]:*",
            "https://127.0.0.1:*",
            "https://localhost:*",
            "https://[::1]:*",
            "; object-src 'none'",
            "; base-uri 'self'",
          ].join(" ")}
        />
      </head>
      <body className="min-h-full">
        <Backdrop />
        {/*
          Suspense wraps all pages so they defer to client-side rendering.
          This app is local-first with no server state, so static prerendering
          is not needed and would break `new Date()` calls.
        */}
        <Suspense>
          <Nav />
        </Suspense>
        <main className="mx-auto max-w-3xl px-5 py-9 sm:px-6 sm:py-12">
          <Suspense>{children}</Suspense>
        </main>
      </body>
    </html>
  );
}
