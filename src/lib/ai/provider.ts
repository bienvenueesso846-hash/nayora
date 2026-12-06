/**
 * Abstraction fournisseur LLM.
 *
 * Groq, OpenAI et Qwen exposent tous l'API « chat completions » compatible
 * OpenAI : un seul client `fetch` suffit, sans SDK ni dépendance transitive.
 * Le choix se fait par variable d'environnement, jamais dans le code métier —
 * un client ne doit pas changer de fournisseur pour des raisons de prix.
 *
 * Groq est le défaut : latence très faible sur les modèles Llama, ce qui rend
 * la génération d'un cahier supportable en interactif (~5 s pour 6 pages).
 */

export type LlmProviderId = "groq" | "openai" | "qwen";

export interface LlmConfig {
  readonly provider: LlmProviderId;
  readonly apiKey: string;
  readonly baseUrl: string;
  readonly model: string;
}

interface ProviderPreset {
  readonly baseUrl: string;
  readonly model: string;
  readonly apiKeyEnv: string;
  readonly modelEnv: string;
}

const PRESETS: Record<LlmProviderId, ProviderPreset> = {
  groq: {
    baseUrl: "https://api.groq.com/openai/v1",
    // `llama-3.3-70b-versatile` a disparu du catalogue Groq : sur un compte
    // réel, l'appel renvoie 404 « model does not exist ». Le modèle a été
    // constaté disponible sur une clé de production, d'où ce défaut.
    model: "openai/gpt-oss-120b",
    apiKeyEnv: "GROQ_API_KEY",
    modelEnv: "GROQ_MODEL",
  },
  openai: {
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    apiKeyEnv: "OPENAI_API_KEY",
    modelEnv: "OPENAI_MODEL_REASONING",
  },
  qwen: {
    baseUrl: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    model: "qwen-max",
    apiKeyEnv: "QWEN_API_KEY",
    modelEnv: "QWEN_MODEL",
  },
};

export function resolveLlm(): LlmConfig | null {
  const requested = (process.env.AI_DEFAULT_PROVIDER ?? "groq") as LlmProviderId;
  const order: LlmProviderId[] = [requested, "groq", "openai", "qwen"].filter(
    (id, index, list) => list.indexOf(id) === index && id in PRESETS,
  ) as LlmProviderId[];

  for (const id of order) {
    const preset = PRESETS[id];
    const apiKey = process.env[preset.apiKeyEnv];
    if (apiKey) {
      return {
        provider: id,
        apiKey,
        baseUrl: process.env.AI_BASE_URL ?? preset.baseUrl,
        model: process.env[preset.modelEnv] ?? preset.model,
      };
    }
  }
  return null;
}

export interface LlmUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export interface LlmResult {
  readonly text: string;
  readonly usage: LlmUsage;
  readonly model: string;
}

export class LlmNotConfiguredError extends Error {
  constructor() {
    super(
      "Aucune clé IA configurée. Renseignez GROQ_API_KEY (recommandé), OPENAI_API_KEY ou QWEN_API_KEY.",
    );
    this.name = "LlmNotConfiguredError";
  }
}

export class LlmRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "LlmRequestError";
  }
}

/**
 * Appel JSON strict.
 *
 * `response_format: json_object` est supporté par Groq et OpenAI ; Qwen
 * l'accepte aussi en mode compatible. On valide ensuite avec Zod côté appelant :
 * un LLM qui « promet » du JSON reste un LLM qui peut en mal produire.
 */
export async function generateJson(
  system: string,
  user: string,
  options: { temperature?: number; maxTokens?: number; signal?: AbortSignal } = {},
): Promise<LlmResult> {
  const config = resolveLlm();
  if (!config) throw new LlmNotConfiguredError();

  const appeler = (apiKey: string) => fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    signal: options.signal,
    body: JSON.stringify({
      model: config.model,
      temperature: options.temperature ?? 0.4,
      max_tokens: options.maxTokens ?? 4096,
      // gpt-oss « réfléchit » avant de répondre et ces jetons comptent dans la limite : un
      // raisonnement court laisse la place au JSON complet.
      ...(config.model.includes("gpt-oss") ? { reasoning_effort: "low" } : {}),
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  let response = await appeler(config.apiKey);
  const secours = config.provider === "groq" ? process.env.GROQ_API_KEY_2 : undefined;
  if (response.status === 429 && secours) response = await appeler(secours);

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new LlmRequestError(
      `Le fournisseur IA a répondu ${response.status}. ${detail.slice(0, 300)}`,
      response.status,
    );
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
    model?: string;
  };

  const text = payload.choices?.[0]?.message?.content;
  if (!text) throw new LlmRequestError("Réponse IA vide.", 502);

  return {
    text,
    model: payload.model ?? config.model,
    usage: {
      inputTokens: payload.usage?.prompt_tokens ?? 0,
      outputTokens: payload.usage?.completion_tokens ?? 0,
    },
  };
}

/** Tarifs publics approximatifs, en USD par million de tokens. */
const PRICING: Record<string, { input: number; output: number }> = {
  "llama-3.3-70b-versatile": { input: 0.59, output: 0.79 },
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "qwen-max": { input: 1.6, output: 6.4 },
};

export function estimateCostUsd(model: string, usage: LlmUsage): number {
  const rate = PRICING[model] ?? { input: 0.6, output: 0.9 };
  return (usage.inputTokens / 1_000_000) * rate.input + (usage.outputTokens / 1_000_000) * rate.output;
}
