import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "NAYORA — Vos créations digitales, fabriquées sur commande",
    template: "%s · NAYORA",
  },
  description:
    "Commandez affiches, flyers, pages de vente et documents : vous décrivez votre besoin, vous payez, puis vous téléchargez votre création fabriquée à la main.",
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "NAYORA",
    title: "NAYORA — Vos créations digitales, fabriquées sur commande",
    description:
      "Choisissez un produit, décrivez votre besoin, payez, téléchargez.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0C0E13",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@600;700&family=JetBrains+Mono:wght@400;500&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
