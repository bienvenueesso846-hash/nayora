import type { Config } from "tailwindcss";

/**
 * Design tokens NAYORA.
 *
 * Direction : atelier de fabrication, pas tableur. Fond papier chaud, encre
 * profonde, un seul accent métallique (laiton). L'accent ne sert jamais à
 * décorer : uniquement l'action primaire, la sélection active et la mesure.
 *
 * Toute couleur existe en variante écran et en approximation CMJN documentée
 * dans `src/config/formats.ts` — le print et le web ne partagent pas le gamut.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#08090C",
          900: "#0C0E13",
          800: "#141821",
          700: "#1D2230",
          600: "#2A3142",
          500: "#3D4659",
        },
        paper: {
          50: "#FCFAF6",
          100: "#F6F1E8",
          200: "#EDE5D7",
          300: "#DED2BE",
        },
        brass: {
          300: "#E4CFA4",
          400: "#D4B683",
          500: "#C6A15B",
          600: "#A9853F",
          700: "#86672C",
        },
        signal: {
          success: "#2F7D5D",
          warning: "#B47A24",
          danger: "#A63A32",
          info: "#2D5F8B",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        // Échelle typographique resserrée : 6 tailles, pas 12.
        micro: ["0.6875rem", { lineHeight: "1rem", letterSpacing: "0.06em" }],
        caption: ["0.75rem", { lineHeight: "1.125rem" }],
        body: ["0.875rem", { lineHeight: "1.5rem" }],
        lead: ["1rem", { lineHeight: "1.625rem" }],
        title: ["1.375rem", { lineHeight: "1.75rem", letterSpacing: "-0.01em" }],
        display: ["2.25rem", { lineHeight: "2.5rem", letterSpacing: "-0.02em" }],
      },
      boxShadow: {
        panel: "0 1px 0 0 rgba(255,255,255,0.04) inset, 0 8px 24px -12px rgba(8,9,12,0.5)",
        canvas: "0 24px 64px -24px rgba(8,9,12,0.55)",
        popover: "0 12px 32px -8px rgba(8,9,12,0.35), 0 0 0 1px rgba(8,9,12,0.06)",
      },
      borderRadius: {
        sm: "4px",
        DEFAULT: "6px",
        md: "8px",
        lg: "12px",
        xl: "18px",
      },
      transitionTimingFunction: {
        // Sortie rapide, entrée lente : sensation "posé" d'un outil pro.
        editor: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "fade-up": "fade-up 220ms cubic-bezier(0.2, 0.8, 0.2, 1) both",
        shimmer: "shimmer 1.6s infinite",
      },
    },
  },
  plugins: [],
};

export default config;
