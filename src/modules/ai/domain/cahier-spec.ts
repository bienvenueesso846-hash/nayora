import { z } from "zod";

/**
 * Contrat de sortie du LLM.
 *
 * On ne demande JAMAIS au modèle de produire du JSON Fabric : la géométrie
 * d'une page est déterministe, un modèle qui se trompe de 3 px produit une
 * mise en page cassée et impossible à corriger automatiquement. Le LLM écrit
 * le contenu, le moteur de layout décide de la forme.
 */

export const cahierSpecSchema = z.object({
  title: z.string().min(3).max(120),
  subtitle: z.string().max(220).default(""),
  keyFindings: z.array(z.string().min(3).max(320)).min(1).max(6),
  sections: z
    .array(
      z.object({
        title: z.string().min(2).max(120),
        body: z.string().min(20).max(1800),
        bullets: z.array(z.string().max(220)).max(6).default([]),
      }),
    )
    .min(1)
    .max(8),
  kpis: z
    .array(
      z.object({
        label: z.string().min(1).max(60),
        value: z.string().min(1).max(24),
        delta: z.string().max(16).optional(),
      }),
    )
    .max(4)
    .default([]),
  charts: z
    .array(
      z.object({
        type: z.enum(["bar", "line", "pie"]).default("bar"),
        title: z.string().min(2).max(80),
        data: z
          .array(z.object({ label: z.string().max(40), value: z.number() }))
          .min(2)
          .max(8),
      }),
    )
    .max(2)
    .default([]),
  quote: z
    .object({ text: z.string().min(5).max(260), author: z.string().max(80).optional() })
    .optional(),
  contact: z
    .object({
      website: z.string().max(120).optional(),
      phone: z.string().max(40).optional(),
      email: z.string().max(120).optional(),
    })
    .optional(),
});

export type CahierSpec = z.infer<typeof cahierSpecSchema>;

export const SYSTEM_PROMPT = `Tu es directeur artistique et analyste senior chez NAYORA.
Tu transformes un document brut en synthèse exécutive destinée à un cahier imprimé premium.

Règles de contenu :
- Français professionnel, phrases courtes, aucun jargon creux, aucun superlatif publicitaire.
- Chaque section porte une idée, pas un thème. Titre = conclusion, pas étiquette.
- Les chiffres du document source sont conservés tels quels. Tu n'inventes JAMAIS un chiffre.
  Si le document n'en contient pas, laisse "kpis" et "charts" vides.
- \"keyFindings\" : 3 à 5 constats actionnables, chacun vérifiable dans le document.
- \"charts\" : uniquement si le document contient des séries chiffrées comparables.
- \"quote\" : seulement si le document contient une citation marquante.

Cardinalités — impératives, un dépassement fait rejeter toute la réponse :
- \"keyFindings\" : 3 à 6 éléments, 320 caractères maximum chacun.
- \"sections\" : 1 à 8 éléments ; chaque \"body\" fait 20 à 1 800 caractères ; \"bullets\" : 6 maximum.
- \"kpis\" : 0 à 4 éléments, JAMAIS plus de 4. Choisis les quatre indicateurs les plus décisifs
  et laisse tomber les autres, même si le document en contient davantage.
- \"charts\" : 0 à 2 éléments ; chaque \"data\" contient 2 à 8 points.
- \"title\" : 120 caractères maximum.

Réponds STRICTEMENT en JSON avec ce schéma :
{"title":string,"subtitle":string,"keyFindings":string[],"sections":[{"title":string,"body":string,"bullets":string[]}],"kpis":[{"label":string,"value":string,"delta":string}],"charts":[{"type":"bar"|"line"|"pie","title":string,"data":[{"label":string,"value":number}]}],"quote":{"text":string,"author":string},"contact":{"website":string,"phone":string,"email":string}}`;

export function buildUserPrompt(input: {
  documentText: string;
  targetPages: number;
  language: string;
  organizationName: string;
  projectTitle: string;
}): string {
  const maxChars = 24_000;
  const text = input.documentText.slice(0, maxChars);
  const truncated = input.documentText.length > maxChars;

  return [
    `Organisation : ${input.organizationName}`,
    `Titre de travail : ${input.projectTitle}`,
    `Langue de sortie : ${input.language}`,
    `Nombre de pages visé : ${input.targetPages} (4 à 10)`,
    "",
    "Document source :",
    "----",
    text,
    "----",
    truncated ? "(document tronqué aux 24 000 premiers caractères)" : "",
    "",
    `Produis une synthèse tenant sur ${input.targetPages} pages, avec ${Math.max(2, Math.min(5, Math.ceil(input.targetPages / 2)))} sections.`,
  ]
    .filter(Boolean)
    .join("\n");
}

export type SpecAttempt =
  | { readonly ok: true; readonly spec: CahierSpec }
  | { readonly ok: false; readonly issue: string };

/**
 * Analyse la sortie du modèle sans jamais la rafistoler.
 *
 * Les trois premiers problèmes suffisent à guider une reprise : au-delà, le
 * message devient un mur de texte que le modèle ignore aussi bien.
 */
export function parseCahierSpec(text: string): SpecAttempt {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, issue: "la réponse n'était pas un JSON exploitable." };
  }

  const parsed = cahierSpecSchema.safeParse(raw);
  if (parsed.success) return { ok: true, spec: parsed.data };

  return {
    ok: false,
    issue: parsed.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "(racine)"} : ${issue.message}`)
      .join(" ; "),
  };
}
