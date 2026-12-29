import { z } from "zod";

export const APPAREILS = ["ordinateur", "telephone"] as const;
export const CONTENUS = ["essentiel", "complet", "entreprise"] as const;
export const COULEURS = ["pastel", "foret", "nuit", "terracotta"] as const;
export type Appareil = (typeof APPAREILS)[number];
export type Contenu = (typeof CONTENUS)[number];
export type Couleur = (typeof COULEURS)[number];

export const LIBELLE_APPAREIL: Record<Appareil, string> = { ordinateur: "Ordinateur", telephone: "Téléphone" };
export const LIBELLE_CONTENU: Record<Contenu, string> = { essentiel: "Essentiel", complet: "Complet", entreprise: "Entreprise" };
export const LIBELLE_COULEUR: Record<Couleur, string> = { pastel: "Pastel", foret: "Vert forêt", nuit: "Bleu nuit", terracotta: "Terracotta" };

export const MAX_PAQUET = 4_000_000; // Vercel refuse les corps de plus de 4,5 Mo
export const MAX_APERCUS = 12;

export const estAppareil = (v: unknown): v is Appareil => typeof v === "string" && (APPAREILS as readonly string[]).includes(v);
export const estContenu = (v: unknown): v is Contenu => typeof v === "string" && (CONTENUS as readonly string[]).includes(v);
export const estCouleur = (v: unknown): v is Couleur => typeof v === "string" && (COULEURS as readonly string[]).includes(v);

export const SchemaModele = z.object({
  titre: z.string().trim().min(3, "Titre trop court").max(80),
  description: z.string().trim().max(4000).default(""),
  appareil: z.enum(APPAREILS),
  contenu: z.enum(CONTENUS),
  couleur: z.enum(COULEURS),
  prixFcfa: z.number().int().min(500).max(200_000),
  publie: z.boolean().default(false),
});
export type SaisieModele = z.infer<typeof SchemaModele>;
export const SchemaModif = SchemaModele.partial();

/** Adresse lisible : « Budget pastel ordinateur » → « budget-pastel-ordinateur ». */
export function slugifier(titre: string): string {
  const s = titre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return s || "modele";
}

export type RoleModele = "demo" | "vierge" | "guide" | "apercu";

export interface FichierClasse {
  readonly role: RoleModele;
  readonly ordre: number;
  readonly legende: string;
  readonly type: string;
}

const IMAGES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Reconnaît un fichier du paquet d'après son nom :
 *   demo.xlsx · vierge.xlsx · guide.pdf · apercu-01-Synthese.png (le chiffre donne l'ordre, le reste la légende).
 * Tout autre fichier est ignoré, ainsi que les dossiers cachés des systèmes (__MACOSX, .DS_Store).
 */
export function classerFichier(chemin: string): FichierClasse | null {
  if (/(^|\/)(__MACOSX|\.[^/]*)(\/|$)/.test(chemin)) return null;
  const nom = (chemin.split("/").pop() ?? "").trim();
  const bas = nom.toLowerCase();
  if (bas === "demo.xlsx") return { role: "demo", ordre: 0, legende: "", type: XLSX };
  if (bas === "vierge.xlsx") return { role: "vierge", ordre: 0, legende: "", type: XLSX };
  if (bas === "guide.pdf") return { role: "guide", ordre: 0, legende: "", type: "application/pdf" };
  const m = /^apercu[-_ ]*(\d{1,3})[-_ ]*(.*)\.(png|jpe?g|webp)$/i.exec(nom);
  if (m) {
    const legende = (m[2] ?? "").replace(/[-_]+/g, " ").trim();
    return { role: "apercu", ordre: Number(m[1]), legende: legende || `Page ${Number(m[1])}`, type: IMAGES[(m[3] ?? "png").toLowerCase()] ?? "image/png" };
  }
  return null;
}

export interface BilanPaquet {
  readonly demo: boolean;
  readonly vierge: boolean;
  readonly guide: boolean;
  readonly apercus: number;
  readonly ignores: readonly string[];
}

/** Un modèle ne peut être publié que s'il a de quoi être livré et montré. */
export function pretAPublier(f: { demo: boolean; vierge: boolean; guide: boolean; apercus: number }): string[] {
  const manques: string[] = [];
  if (!f.demo) manques.push("le fichier démo (demo.xlsx)");
  if (!f.vierge) manques.push("le fichier vierge (vierge.xlsx)");
  if (!f.guide) manques.push("le guide (guide.pdf)");
  if (f.apercus < 1) manques.push("au moins une image d'aperçu (apercu-01-….png)");
  return manques;
}

export function nomTelechargement(titre: string, role: RoleModele, boutique?: string): string {
  const base = slugifier(titre);
  const b = boutique ? `-${slugifier(boutique)}` : "";
  return role === "demo" ? `${base}-demo.xlsx` : role === "vierge" ? `${base}${b}.xlsx` : role === "guide" ? `${base}-guide.pdf` : base;
}
