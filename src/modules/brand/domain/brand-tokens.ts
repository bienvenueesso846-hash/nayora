/**
 * Conversion du brand kit stocké en jetons utilisables par l'éditeur.
 *
 * `BrandKit.colors` et `BrandKit.fonts` sont des colonnes `Json` : leur contenu
 * n'est pas typé par la base, et rien n'empêche d'y trouver autre chose que ce
 * qu'on y a mis (import manuel, ancienne version, dette technique). On valide
 * donc à la lecture plutôt que de faire confiance — un `hex` invalide envoyé à
 * `<input type="color">` casserait le panneau sans message.
 *
 * Aucune dépendance à Next, React ou Prisma : module de domaine pur, testable.
 */

import { z } from "zod";

const colorSchema = z.object({
  name: z.string().optional(),
  hex: z
    .string()
    .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, "couleur hexadécimale attendue"),
  role: z.enum(["primary", "accent", "neutral"]).optional(),
});

const fontSchema = z.object({
  family: z.string().min(1),
  weights: z.array(z.number().int().min(100).max(900)).optional(),
  role: z.enum(["display", "body"]).optional(),
  fallback: z.string().optional(),
});

export interface BrandTokens {
  /** Couleurs proposées comme pastilles dans le panneau. */
  readonly palette: readonly string[];
  /** Familles disponibles dans la liste déroulante. */
  readonly fonts: readonly string[];
  readonly displayFont: string;
  readonly bodyFont: string;
}

/**
 * Repli volontairement neutre : sans brand kit, l'éditeur doit rester utilisable.
 * Les valeurs correspondent à l'identité déjà codée dans l'interface.
 */
export const DEFAULT_BRAND: BrandTokens = {
  palette: ["#C6A15B", "#0C0E13", "#F5F1E8", "#7C776C"],
  fonts: ["Inter", "Georgia", "Helvetica"],
  displayFont: "Georgia",
  bodyFont: "Inter",
};

const MAX_PALETTE = 8;
const MAX_FONTS = 6;

/**
 * Valide élément par élément, jamais le tableau entier.
 *
 * `z.array(...).safeParse` échoue dès qu'un seul élément est invalide : une
 * couleur mal saisie effacerait alors toute la palette de la marque. On garde
 * ce qui est valide et on ignore le reste.
 */
function validItems<T>(schema: z.ZodType<T>, input: unknown): T[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((item) => {
    const parsed = schema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

export function toBrandTokens(colors: unknown, fonts: unknown): BrandTokens {
  const palette = [
    ...new Set(validItems(colorSchema, colors).map((color) => color.hex.toUpperCase())),
  ].slice(0, MAX_PALETTE);

  const declaredFonts = validItems(fontSchema, fonts);
  const families = [...new Set(declaredFonts.map((font) => font.family))].slice(0, MAX_FONTS);

  const display = declaredFonts.find((font) => font.role === "display")?.family;
  const body = declaredFonts.find((font) => font.role === "body")?.family;

  return {
    palette: palette.length > 0 ? palette : DEFAULT_BRAND.palette,
    fonts: families.length > 0 ? families : DEFAULT_BRAND.fonts,
    displayFont: display ?? families[0] ?? DEFAULT_BRAND.displayFont,
    bodyFont: body ?? families[0] ?? DEFAULT_BRAND.bodyFont,
  };
}
