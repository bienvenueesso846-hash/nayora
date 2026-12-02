import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "NAYORA — L'atelier documentaire des marques exigeantes",
    template: "%s · NAYORA",
  },
  description:
    "Transformez vos documents bruts en cahiers feuilletables premium : mise en page automatique, graphiques, QR codes et analytics de lecture.",
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "NAYORA",
    title: "NAYORA — L'atelier documentaire des marques exigeantes",
    description:
      "Du PDF brut au cahier feuilletable. Éditeur canvas, IA de synthèse, export print.",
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
