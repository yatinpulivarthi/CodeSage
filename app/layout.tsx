import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CodeSage — Understand code, clearly",
  description: "A thoughtful workspace for exploring and improving code.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
