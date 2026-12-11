import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "DesignAI Studio — AI-Powered Graphic Design Platform",
  description:
    "Create posters, YouTube thumbnails, banners, and social media graphics with an integrated AI Copilot inside your Fabric.js design editor.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#070b14] text-slate-100">
        {children}
        <Toaster theme="dark" position="bottom-right" richColors />
      </body>
    </html>
  );
}
