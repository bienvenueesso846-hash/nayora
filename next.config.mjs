/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // `sharp` et `canvas` sont des binaires natifs : les bundler côté serveur
  // casse le chargement des .node. On les laisse en require natif.
  experimental: {
    serverComponentsExternalPackages: ["sharp", "canvas", "@prisma/client", "unpdf"],
  },

  images: {
    // Aucune image n'est servie depuis un domaine public non maîtrisé :
    // tout passe par le CDN R2 avec transformation à la volée.
    remotePatterns: [
      { protocol: "https", hostname: "cdn.nayora.app" },
      { protocol: "https", hostname: "*.r2.cloudflarestorage.com" },
      { protocol: "https", hostname: "*.nayora-cdn.com" },
    ],
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1600, 1920, 2560],
    imageSizes: [64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // Le lecteur public doit pouvoir être embarqué (PUBLIC_EMBED).
        source: "/v/:publicId*",
        headers: [{ key: "X-Frame-Options", value: "ALLOWALL" }],
      },
    ];
  },
};

export default nextConfig;
