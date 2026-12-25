import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JSLeak Hunter — JavaScript Attack-Surface & Secret-Exposure Analyzer",
  description:
    "Analyze JavaScript bundles with an AST, extract attack-surface routes, and export redacted security reports.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
