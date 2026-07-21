import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Quote Forge",
  description: "AI-assisted quotations and invoices for South African businesses."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-ZA">
      <body>
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
