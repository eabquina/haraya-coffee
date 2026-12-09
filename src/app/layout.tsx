import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import { Toaster } from "sonner";

// Every page reads the database at request time; nothing is prerendered at build (no DATABASE_URL there).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Haraya Coffee Co. — Brewed for what's next.", template: "%s · Haraya Coffee Co." },
  description: "Specialty coffee, Filipino merienda and catering from seven Haraya branches. Order ahead for pickup or delivery.",
  metadataBase: new URL(process.env.SITE_URL ?? "https://haraya-coffee-3.bosslabs.sh"),
};

export const viewport: Viewport = { themeColor: "#FFFCF7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-PH" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
