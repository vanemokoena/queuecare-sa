import type { Metadata, Viewport } from "next";
import "@fontsource-variable/lexend";
import "@fontsource-variable/work-sans";
import "./globals.css";
import { ToastProvider } from "@/components/ui";

export const metadata: Metadata = {
  title: "QueueCare SA",
  description: "Clinic appointments and live queue management.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-ZA">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
