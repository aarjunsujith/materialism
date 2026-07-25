import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;

  return {
    metadataBase: new URL(origin),
    title: {
      default: "Dot to Dot — Object Index",
      template: "%s — Dot to Dot",
    },
    description: "A living spatial index of designed objects.",
    openGraph: {
      title: "Dot to Dot — Object Index",
      description: "A living spatial index of designed objects.",
      type: "website",
      images: [{ url: `${origin}/og.png`, width: 1746, height: 914, alt: "Dot to Dot Object Index" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Dot to Dot — Object Index",
      description: "A living spatial index of designed objects.",
      images: [`${origin}/og.png`],
    },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body>
    </html>
  );
}
