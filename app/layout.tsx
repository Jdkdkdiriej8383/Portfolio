import type { Metadata } from "next";
import "./globals.css";
import SiteNav from "@/components/SiteNav";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: `${site.name} — портфолио`,
  description: site.about,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body>
        <SiteNav />
        {children}
      </body>
    </html>
  );
}
