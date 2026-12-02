import { beforeAll, describe, expect, it } from "vitest";
import {
  AccessTokenError,
  fingerprint,
  issueAccessToken,
  readAccessToken,
} from "@/lib/publication/access-token";
import {
  EmailConfigurationError,
  resolveEmailProvider,
} from "@/lib/email/provider";
import { invitationEmail, passwordResetEmail } from "@/lib/email/templates";

const HASH = "$2b$12$abcdefghijklmnopqrstuv";

beforeAll(() => {
  process.env.AUTH_SECRET = "x".repeat(48);
});

describe("jeton d'accès aux publications protégées", () => {
  it("accepte un jeton qu'il vient d'émettre", () => {
    const token = issueAccessToken("pub_1", HASH);
    const claim = readAccessToken(token, "pub_1", HASH);
    expect(claim?.publicationId).toBe("pub_1");
  });

  it("refuse un jeton réutilisé sur une autre publication", () => {
    // Sans cette vérification, débloquer un cahier débloquerait tous les autres.
    const token = issueAccessToken("pub_1", HASH);
    expect(readAccessToken(token, "pub_2", HASH)).toBeNull();
  });

  it("invalide les accès quand le mot de passe change", () => {
    const token = issueAccessToken("pub_1", HASH);
    const rotated = "$2b$12$zzzzzzzzzzzzzzzzzzzzzz";
    expect(readAccessToken(token, "pub_1", rotated)).toBeNull();
  });

  it("refuse une signature altérée", () => {
    const token = issueAccessToken("pub_1", HASH);
    const [payload] = token.split(".");
    expect(readAccessToken(`${payload}.forged`, "pub_1", HASH)).toBeNull();
  });

  it("refuse un jeton absent ou vide", () => {
    expect(readAccessToken(undefined, "pub_1", HASH)).toBeNull();
    expect(readAccessToken("", "pub_1", HASH)).toBeNull();
  });

  it("refuse d'émettre sans secret serveur suffisant", () => {
    const saved = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = "trop-court";
    expect(() => issueAccessToken("pub_1", HASH)).toThrow(AccessTokenError);
    process.env.AUTH_SECRET = saved;
  });

  it("produit une empreinte stable et non réversible", () => {
    expect(fingerprint(HASH)).toBe(fingerprint(HASH));
    expect(fingerprint(HASH)).not.toContain(HASH);
  });
});

describe("modèles d'email", () => {
  it("échappe le HTML interpolé", () => {
    const mail = invitationEmail({
      organizationName: '<script>alert(1)</script>',
      inviterName: 'Camille "la" Roussel',
      role: "EDITOR",
      acceptUrl: "https://nayora.app/invitation/abc",
      expiresInDays: 7,
    });

    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.text).toContain("Camille");
  });

  it("fournit toujours une version texte", () => {
    const mail = passwordResetEmail({
      name: "Camille",
      resetUrl: "https://nayora.app/reset/abc",
      expiresInMinutes: 30,
    });
    expect(mail.text).toContain("https://nayora.app/reset/abc");
    expect(mail.html).toContain("https://nayora.app/reset/abc");
  });
});

describe("résolution du transport email", () => {
  it("retombe sur la console sans clé, plutôt que d'échouer au démarrage", () => {
    const provider = resolveEmailProvider({} as unknown as NodeJS.ProcessEnv);
    expect(provider.name).toBe("console");
  });

  it("refuse resend sans expéditeur : mieux vaut échouer que d'envoyer depuis une adresse vide", () => {
    expect(() =>
      resolveEmailProvider({
        EMAIL_DRIVER: "resend",
        RESEND_API_KEY: "re_123456789",
      } as unknown as NodeJS.ProcessEnv),
    ).toThrow(EmailConfigurationError);
  });

  it("accepte resend correctement configuré", () => {
    const provider = resolveEmailProvider({
      EMAIL_DRIVER: "resend",
      RESEND_API_KEY: "re_123456789",
      EMAIL_FROM: "NAYORA <bonjour@nayora.app>",
    } as unknown as NodeJS.ProcessEnv);
    expect(provider.name).toBe("resend");
  });
});
