import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MediLink | Medicine, within reach",
  description:
    "Find verified medicine availability and compare nearby pharmacies with MediLink.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
