"use server";

/**
 * Déverrouillage d'une publication protégée.
 *
 * Le mot de passe est vérifié contre l'empreinte bcrypt en base, puis un jeton
 * signé est déposé en cookie. Aucun état en mémoire : plusieurs instances
 * serverless peuvent servir le même lecteur sans se coordonner.
 */

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { basePrisma } from "@/lib/db/prisma";
import { checkPublicationPassword } from "@/lib/publication/password-gate";
import {
  ACCESS_COOKIE,
  ACCESS_TTL_SECONDS,
  issueAccessToken,
} from "@/lib/publication/access-token";

const formSchema = z.object({
  publicId: z.string().min(6).max(64),
  password: z.string().min(1).max(200),
});

export async function unlockPublication(formData: FormData): Promise<void> {
  const parsed = formSchema.safeParse({
    publicId: formData.get("publicId"),
    password: formData.get("password"),
  });

  // Un identifiant malformé ne mérite pas un message distinct : on renvoie le
  // lecteur au formulaire, sans lui apprendre si la publication existe.
  if (!parsed.success) redirect("/");

  const { publicId, password } = parsed.data;

  const outcome = await checkPublicationPassword(basePrisma, publicId, password, false);
  if (outcome.status !== "granted") {
    redirect(`/v/${publicId}?erreur=mot-de-passe`);
  }

  const publication = await basePrisma.publication.findUnique({
    where: { publicId },
    select: { passwordHash: true },
  });
  if (!publication?.passwordHash) redirect(`/v/${publicId}?erreur=mot-de-passe`);

  const store = await cookies();
  store.set(ACCESS_COOKIE, issueAccessToken(publicId, publication.passwordHash), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ACCESS_TTL_SECONDS,
  });

  redirect(`/v/${publicId}`);
}
