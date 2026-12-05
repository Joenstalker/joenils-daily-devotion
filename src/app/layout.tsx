import type { Metadata } from "next";
import "sweetalert2/dist/sweetalert2.min.css";
import { NotificationProvider } from "@/components/notification-provider";
import { CookieBanner } from "@/components/cookie-banner";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000"),
  title: {
    default: "Joenil’s Daily Devotion",
    template: "%s · Joenil’s Daily Devotion",
  },
  description: "A quiet space for God’s Word, reflections, and daily growth.",
  openGraph: {
    type: "website",
    siteName: "Joenil’s Daily Devotion",
    title: "Joenil’s Daily Devotion",
    description: "A quiet space for God’s Word, reflections, and daily growth.",
    images: [{ url: "/images/home-misty-lake.webp", width: 1200, height: 630, alt: "Joenil’s Daily Devotion" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Joenil’s Daily Devotion",
    description: "A quiet space for God’s Word, reflections, and daily growth.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{const t=localStorage.getItem('jdd-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch{}",
          }}
        />
        {children}
        <NotificationProvider />
        <CookieBanner />
      </body>
    </html>
  );
}
