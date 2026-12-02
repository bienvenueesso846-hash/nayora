/**
 * Frontières de modules — appliquées par la machine, pas par la revue de code.
 *
 * Règle : le domaine ne connaît ni React, ni Next, ni Prisma, ni le réseau.
 * Sans cette contrainte, au bout de six mois le "domaine" importe `prisma`
 * et le projet redevient un monolithe en couches où tout dépend de tout.
 */
module.exports = {
  root: true,
  extends: ["next/core-web-vitals"],
  plugins: ["boundaries"],
  settings: {
    "boundaries/elements": [
      { type: "app", pattern: "src/app/**" },
      { type: "presentation", pattern: "src/components/**" },
      { type: "module-domain", pattern: "src/modules/*/domain/**", capture: ["module"] },
      { type: "module-application", pattern: "src/modules/*/application/**", capture: ["module"] },
      { type: "module-infrastructure", pattern: "src/modules/*/infrastructure/**", capture: ["module"] },
      { type: "module-presentation", pattern: "src/modules/*/presentation/**", capture: ["module"] },
      { type: "shared-lib", pattern: "src/lib/**" },
      { type: "shared-config", pattern: "src/config/**" },
    ],
  },
  rules: {
    // Le contenu est en français : l'apostrophe typographique est du texte,
    // pas une entité HTML à échapper dans chaque paragraphe.
    "react/no-unescaped-entities": "off",
    // Les QR codes et les pages du lecteur doivent rester des <img> : Next/Image
    // réencoderait une image déjà optimisée et casserait le rendu canvas.
    "@next/next/no-img-element": "off",
    "@next/next/no-page-custom-font": "off",
    "boundaries/element-types": [
      "error",
      {
        default: "allow",
        rules: [
          // Le domaine est le noyau : il n'importe que du domaine.
          {
            from: "module-domain",
            allow: ["module-domain", "shared-config"],
          },
          // L'application orchestre le domaine, jamais l'infrastructure.
          {
            from: "module-application",
            allow: ["module-domain", "module-application", "shared-lib", "shared-config"],
          },
          // Un module ne parle aux autres modules que par leur domaine/application.
          {
            from: "module-*",
            disallow: ["app", "presentation"],
          },
        ],
      },
    ],
    "boundaries/no-unknown": "off",
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["../../*"],
            message:
              "Import relatif profond interdit. Utilisez l'alias @/ pour rendre les frontières visibles.",
          },
        ],
      },
    ],
    "@typescript-eslint/consistent-type-imports": "off",
  },
  ignorePatterns: ["node_modules", ".next", "dist", "coverage"],
};
