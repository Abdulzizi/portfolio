import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const bricolage = localFont({
  src: "./fonts/bricolage-grotesque-latin.woff2",
  weight: "200 800",
  display: "swap",
  variable: "--font-bricolage",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-geist-mono",
});

const description =
  "Independent software developer building web, mobile, and data science products. Based in Jakarta.";

export const metadata: Metadata = {
  metadataBase: new URL("https://ajazizi.dev"),
  title: {
    template: "%s | A. J. Azizi",
    default: "A. J. Azizi | Solo Developer",
  },
  description,
  openGraph: {
    title: "A. J. Azizi | Solo Developer",
    description,
    siteName: "A. J. Azizi",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "A. J. Azizi | Solo Developer",
    description,
  },
};

export const viewport: Viewport = {
  themeColor: "#f1ecdf",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${bricolage.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
