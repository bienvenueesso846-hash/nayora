/**
 * Modèles d'email. Fonctions pures : entrée typée, sortie `{ subject, html, text }`.
 *
 * Chaque message existe en HTML **et** en texte brut. Un email d'invitation qui
 * n'arrive qu'en HTML finit en spam chez la moitié des messageries d'entreprise,
 * et un client texte ne verra jamais le lien.
 *
 * Les valeurs interpolées sont échappées : un nom d'organisation contenant
 * `<script>` ne doit pas s'exécuter dans la boîte du destinataire.
 */

export interface EmailContent {
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(heading: string, body: string, cta: { label: string; url: string }): string {
  return `<!doctype html>
<html lang="fr"><body style="margin:0;background:#0C0E13;font-family:Georgia,serif;color:#F5F1E8">
  <div style="max-width:560px;margin:0 auto;padding:40px 24px">
    <p style="font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:#C6A15B;margin:0 0 18px">NAYORA</p>
    <h1 style="font-size:24px;line-height:1.3;margin:0 0 18px">${escapeHtml(heading)}</h1>
    <div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#D9D3C7">${body}</div>
    <p style="margin:28px 0 0">
      <a href="${escapeHtml(cta.url)}" style="display:inline-block;background:#C6A15B;color:#171008;padding:12px 22px;border-radius:4px;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-size:15px">${escapeHtml(cta.label)}</a>
    </p>
    <p style="margin:32px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#7C776C">
      Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.
    </p>
  </div>
</body></html>`;
}

export function invitationEmail(input: {
  organizationName: string;
  inviterName: string;
  role: string;
  acceptUrl: string;
  expiresInDays: number;
}): EmailContent {
  const org = escapeHtml(input.organizationName);
  const inviter = escapeHtml(input.inviterName);
  const role = escapeHtml(input.role);

  return {
    subject: `${input.inviterName} vous invite à rejoindre ${input.organizationName} sur NAYORA`,
    html: layout(
      `Rejoignez ${input.organizationName}`,
      `<p style="margin:0 0 14px"><strong>${inviter}</strong> vous invite à collaborer sur NAYORA avec le rôle <strong>${role}</strong>.</p>
       <p style="margin:0">Vous pourrez composer des cahiers feuilletables, les publier et suivre leur lecture. Ce lien expire dans ${input.expiresInDays} jours.</p>`,
      { label: "Accepter l'invitation", url: input.acceptUrl },
    ),
    text: `${input.inviterName} vous invite à rejoindre ${input.organizationName} sur NAYORA (rôle : ${input.role}).

Accepter l'invitation : ${input.acceptUrl}

Ce lien expire dans ${input.expiresInDays} jours. Si vous n'êtes pas concerné, ignorez ce message.`,
  };
}

export function passwordResetEmail(input: {
  name: string;
  resetUrl: string;
  expiresInMinutes: number;
}): EmailContent {
  const name = escapeHtml(input.name || "bonjour");

  return {
    subject: "Réinitialisation de votre mot de passe NAYORA",
    html: layout(
      "Nouveau mot de passe",
      `<p style="margin:0 0 14px">${name}, vous avez demandé à réinitialiser votre mot de passe.</p>
       <p style="margin:0">Le lien expire dans ${input.expiresInMinutes} minutes et ne peut servir qu'une fois.</p>`,
      { label: "Choisir un nouveau mot de passe", url: input.resetUrl },
    ),
    text: `${input.name || "Bonjour"}, vous avez demandé à réinitialiser votre mot de passe NAYORA.

Choisir un nouveau mot de passe : ${input.resetUrl}

Ce lien expire dans ${input.expiresInMinutes} minutes et ne peut servir qu'une fois.`,
  };
}

export function welcomeEmail(input: { name: string; organizationName: string; appUrl: string }): EmailContent {
  return {
    subject: `Bienvenue sur NAYORA, ${input.name}`,
    html: layout(
      "Votre atelier est ouvert",
      `<p style="margin:0 0 14px">L'organisation <strong>${escapeHtml(input.organizationName)}</strong> est créée.</p>
       <p style="margin:0">Importez un document, laissez l'IA proposer une mise en page, puis publiez un cahier feuilletable.</p>`,
      { label: "Ouvrir mon atelier", url: input.appUrl },
    ),
    text: `Bienvenue sur NAYORA.

L'organisation ${input.organizationName} est créée.

Ouvrir mon atelier : ${input.appUrl}`,
  };
}
