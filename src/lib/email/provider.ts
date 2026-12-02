/**
 * Transport email.
 *
 * Deux fournisseurs, un seul contrat. `resend` passe par `fetch` — inutile
 * d'ajouter le SDK pour trois appels REST. `console` sert au développement :
 * il n'envoie rien, il journalise. Aucun mode « silencieux » : si la
 * configuration manque en production, on lève au premier envoi plutôt que de
 * laisser croire qu'un email est parti.
 */

import { z } from "zod";

export interface EmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  /** Répondre à un vrai humain, pas à `noreply@`. */
  readonly replyTo?: string;
}

export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<void>;
}

export class EmailConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailConfigurationError";
  }
}

export class EmailDeliveryError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "EmailDeliveryError";
    this.status = status;
  }
}

const recipientSchema = z.string().email();
const apiKeySchema = z.string().min(8);

class ResendProvider implements EmailProvider {
  readonly name = "resend";

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    if (!recipientSchema.safeParse(message.to).success) {
      throw new EmailConfigurationError(`Destinataire invalide : ${message.to}`);
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new EmailDeliveryError(
        `Resend a répondu ${response.status} : ${detail.slice(0, 200) || "sans détail"}`,
        response.status,
      );
    }
  }
}

class ConsoleProvider implements EmailProvider {
  readonly name = "console";

  async send(message: EmailMessage): Promise<void> {
    // Volontairement bavard : en développement, on doit voir qu'un email aurait
    // dû partir — et pour qui.
    console.info(
      `[email:console] → ${message.to} · « ${message.subject} » · ${message.text.length} caractères`,
    );
  }
}

/**
 * Résolution à l'appel, pas à l'import : un module importé pendant le build ne
 * doit pas exiger les secrets de production.
 */
export function resolveEmailProvider(env: NodeJS.ProcessEnv = process.env): EmailProvider {
  const driver = env.EMAIL_DRIVER ?? (env.RESEND_API_KEY ? "resend" : "console");

  if (driver === "console") return new ConsoleProvider();

  if (driver === "resend") {
    const parsed = apiKeySchema.safeParse(env.RESEND_API_KEY);
    const from = env.EMAIL_FROM;
    if (!parsed.success || !from) {
      throw new EmailConfigurationError(
        "EMAIL_DRIVER=resend exige RESEND_API_KEY et EMAIL_FROM.",
      );
    }
    return new ResendProvider(parsed.data, from);
  }

  throw new EmailConfigurationError(`EMAIL_DRIVER inconnu : ${driver}`);
}

let cached: EmailProvider | null = null;

export function emailProvider(): EmailProvider {
  if (!cached) cached = resolveEmailProvider();
  return cached;
}
