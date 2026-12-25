import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

import { AppShell } from "@/components/AppShell";
import { SureScoreProvider } from "@/lib/store/SureScoreProvider";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SureScore — Credit Score Action Planner",
  description:
    "Clear, ranked steps to improve your credit habits using the numbers you share. Illustrative estimate, not an official CIBIL score or a lending decision.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased">
        <SureScoreProvider>
          <AppShell>{children}</AppShell>
        </SureScoreProvider>
      </body>
    </html>
  );
}
