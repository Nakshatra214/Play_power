import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Airbnb | Vacation Rentals, Cabins, Beach Houses & More",
    template: "%s | Airbnb",
  },
  description: "Find vacation rentals, cabins, beach houses, unique homes and experiences around the world — all made possible by hosts on Airbnb.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://playpower-airbnb.vercel.app"),
  openGraph: {
    title: "Airbnb | Vacation Rentals & Stays",
    description: "Find vacation rentals, cabins, beach houses, unique homes and experiences around the world.",
    type: "website",
    locale: "en_US",
    siteName: "Airbnb",
  },
  twitter: {
    card: "summary_large_image",
    title: "Airbnb | Vacation Rentals & Stays",
    description: "Find vacation rentals, cabins, beach houses, unique homes and experiences around the world.",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-icon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased scroll-smooth" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-white text-[#222222]" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
