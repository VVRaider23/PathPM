import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "PathPM — Your PM Career Navigator",
  description:
    "AI-powered career navigation for aspiring Product Managers in India. Find your PM sub-role, get a personalised roadmap, and know when you're ready to apply.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className="font-sans antialiased bg-white text-gray-900">{children}</body>
      </html>
    </ClerkProvider>
  );
}
