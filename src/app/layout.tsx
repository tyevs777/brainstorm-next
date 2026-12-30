import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BrainStorm 🧠",
  description: "Visual brainstorming — build idea maps with AI-guided questions",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
