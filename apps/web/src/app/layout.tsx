import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  metadataBase: new URL("https://jsleak-hunter-web.vercel.app"),
  title: "JSLeak Hunter — JS Attack-Surface & Secret-Exposure Analyzer",
  description:
    "Analyze JavaScript bundles with a tree-sitter AST, extract API routes, and export redacted security reports.",
  icons: {
    icon: "/logo-transparent.png",
    apple: "/logo-dark.png",
  },
  openGraph: {
    title: "JSLeak Hunter",
    description:
      "Analyze JavaScript bundles with a tree-sitter AST, extract API routes, and export redacted security reports.",
    images: ["/logo-dark.png"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} dark`} suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
