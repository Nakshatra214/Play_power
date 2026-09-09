import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Glass House — Modern Alpine Sanctuary in Aspen, CO - Airbnb",
  description: "Award-winning architectural triumph in Aspen with panoramic valley views, heated infinity pool, cedar sauna, and gourmet chef kitchen.",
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
    <html lang="en" className="h-full antialiased scroll-smooth">
      <body className="min-h-full flex flex-col bg-white text-[#222222]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
