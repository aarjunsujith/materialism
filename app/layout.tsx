import type { Metadata } from "next";
import { Geist, Geist_Mono, Special_Gothic } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import { AuthProvider } from "./auth-provider";
import { clerkConfigured } from "./lib/config";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const specialGothic = Special_Gothic({
  variable: "--font-special-gothic",
  subsets: ["latin"],
  weight: "variable",
});

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;

  return {
    metadataBase: new URL(origin),
    title: {
      default: "Materialism",
      template: "%s — Materialism",
    },
    description: "Materialism is a living spatial index of designed objects.",
    openGraph: {
      title: "Materialism",
      description: "A living spatial index of designed objects.",
      type: "website",
    },
    twitter: {
      card: "summary",
      title: "Materialism",
      description: "A living spatial index of designed objects.",
    },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} ${specialGothic.variable}`}>
        <AuthProvider enabled={clerkConfigured}>{children}</AuthProvider>
      </body>
    </html>
  );
}
