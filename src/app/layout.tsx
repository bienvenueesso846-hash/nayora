import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: {
    default: "NAYORA · Modèles de gestion pour petits commerces",
    template: "%s · NAYORA",
  },
  description:
    "Modèles Excel et Google Sheets prêts à l'emploi : ventes, stock, crédits clients, dépenses. Essayez la démo gratuite.",
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "NAYORA",
    title: "NAYORA · Modèles de gestion pour petits commerces",
    description:
      "Sachez en 2 minutes par jour si votre commerce gagne de l'argent.",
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
