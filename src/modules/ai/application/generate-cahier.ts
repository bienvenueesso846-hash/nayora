/**
 * Pipeline « document → cahier ».
 *
 * Trois étapes, chacune avec une sortie vérifiable :
 *   1. appel LLM (JSON strict) ;
 *   2. validation Zod du contenu — un modèle qui hallucine un champ est rejeté,
 *      jamais « réparé » silencieusement ;
 *   3. mise en page déterministe, sans modèle.
 *
 * Le coût est tracé avant l'écriture : si le job dépasse le plafond configuré,
 * on refuse plutôt que de découvrir la facture en fin de mois.
 */

import { Prisma } from "@prisma/client";
import { asTenant, type OrgContext } from "@/lib/auth/session";
import { slugify } from "@/lib/utils";
import { estimateCostUsd, generateJson, resolveLlm } from "@/lib/ai/provider";
import {
  SYSTEM_PROMPT,
  buildUserPrompt,
  parseCahierSpec,
} from "@/modules/ai/domain/cahier-spec";
import { buildCahierPages } from "@/modules/ai/domain/cahier-layout";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("Aucune clé IA configurée (GROQ_API_KEY, OPENAI_API_KEY ou QWEN_API_KEY).");
    this.name = "AiNotConfiguredError";
  }
}

export class AiBudgetExceededError extends Error {
  constructor(readonly costUsd: number, readonly limitUsd: number) {
    super(`Coût estimé ${costUsd.toFixed(3)} $ au-delà du plafond ${limitUsd} $.`);
    this.name = "AiBudgetExceededError";
  }
}

export interface GenerateCahierInput {
  readonly title: string;
  readonly text: string;
  readonly targetPages: number;
  readonly language?: string;
  readonly documentName?: string;
}

export interface GenerateCahierResult {
  readonly projectId: string;
  readonly pageCount: number;
  readonly provider: string;
  readonly model: string;
  readonly costUsd: number;
}

export async function generateCahier(
  ctx: OrgContext,
  input: GenerateCahierInput,
): Promise<GenerateCahierResult> {
  const config = resolveLlm();
  if (!config) throw new AiNotConfiguredError();

  const text = input.text.trim();
  if (text.length < 200) {
    throw new Error("Le document est trop court pour produire une synthèse utile (200 caractères minimum).");
  }

  const targetPages = Math.min(10, Math.max(4, input.targetPages));
  const language = input.language ?? "fr";

  const userPrompt = buildUserPrompt({
    documentText: text,
    targetPages,
    language,
    organizationName: ctx.organization.name,
    projectTitle: input.title,
  });

  const llm = await generateJson(SYSTEM_PROMPT, userPrompt, {
    temperature: 0.3,
    maxTokens: 4096,
  });

  let costUsd = estimateCostUsd(llm.model, llm.usage);
  // Consommation cumulée : une reprise consomme deux appels, et le job doit
  // porter le total. Sinon `costUsd` inclut la reprise alors que les tokens
  // n'en comptent qu'un — un écart qui rend le coût par token absurde.
  let usage = llm.usage;
  let model = llm.model;
  const limit = Number(process.env.AI_MAX_COST_USD_PER_JOB ?? 0.75);

  let attempt = parseCahierSpec(llm.text);

  // Une seule reprise, et seulement si le budget le permet.
  //
  // Constaté en production : le modèle rend parfois 5 KPI là où le schéma en
  // accepte 4. Renvoyer l'erreur telle quelle à l'utilisateur serait inutile —
  // il n'a aucun moyen de corriger la sortie d'un modèle. On lui renvoie donc
  // l'écart exact, une fois, puis on revalide. Jamais de troncature muette :
  // si la seconde réponse échoue aussi, l'appel échoue.
  if (!attempt.ok && costUsd <= limit) {
    const retry = await generateJson(
      SYSTEM_PROMPT,
      `${userPrompt}\n\n---\nTa réponse précédente a été refusée par la validation :\n${attempt.issue}\nRenvoie le JSON complet corrigé, sans commentaire ni texte autour.`,
      { temperature: 0.1, maxTokens: 4096 },
    );
    costUsd += estimateCostUsd(retry.model, retry.usage);
    usage = {
      inputTokens: usage.inputTokens + retry.usage.inputTokens,
      outputTokens: usage.outputTokens + retry.usage.outputTokens,
    };
    model = retry.model;
    attempt = parseCahierSpec(retry.text);
  }

  if (costUsd > limit) throw new AiBudgetExceededError(costUsd, limit);
  if (!attempt.ok) {
    throw new Error(`Contenu IA invalide après reprise : ${attempt.issue}`);
  }

  const spec = attempt.spec;
  const pages = buildCahierPages(spec, {
    brand: ctx.organization.name,
    targetPages,
  });

  const { projectId, pageCount } = await asTenant(ctx, async (db) => {
    // Même transaction : le pool de production n'a qu'une connexion.
    const slug = await uniqueSlug(db, ctx.organization.id, input.title);

    const project = await db.project.create({
      data: {
        organizationId: ctx.organization.id,
        createdById: ctx.user.id,
        title: input.title.slice(0, 120),
        slug,
        type: targetPages >= 6 ? "MAGAZINE" : "REPORT",
        status: "DRAFT",
        language,
        settings: {
          preset: "A4",
          dpi: 300,
          bleedMm: 3,
          safeMm: 5,
          generatedBy: "ai",
          provider: model,
        },
        pages: {
          create: pages.map((page) => ({
            position: page.position,
            name: page.name,
            role: page.role,
            widthPx: 2480,
            heightPx: 3508,
            dpi: 300,
            bleedMm: 3,
            safeMm: 5,
            canvasJson: page.canvasJson as unknown as Prisma.InputJsonValue,
            backgroundColor: page.canvasJson.background,
          })),
        },
      },
      select: { id: true, pageCount: true },
    });

    await db.aiJob.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: project.id,
        requestedById: ctx.user.id,
        type: "LAYOUT_GENERATION",
        status: "SUCCEEDED",
        provider: config.provider === "groq" ? "GROQ" : config.provider === "openai" ? "OPENAI" : "QWEN",
        progress: 100,
        input: {
          title: input.title,
          documentName: input.documentName ?? null,
          characters: text.length,
          targetPages,
        },
        output: { projectId: project.id, pages: pages.length },
        tokenInput: usage.inputTokens,
        tokenOutput: usage.outputTokens,
        costUsd,
        startedAt: new Date(),
        completedAt: new Date(),
      },
    });

    return { projectId: project.id, pageCount: project.pageCount };
  });

  return {
    projectId,
    pageCount,
    provider: config.provider,
    model,
    costUsd,
  };
}

async function uniqueSlug(
  db: Prisma.TransactionClient,
  organizationId: string,
  title: string,
): Promise<string> {
  const base = slugify(title);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const taken = await db.project.findFirst({
      where: { organizationId, slug: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}
