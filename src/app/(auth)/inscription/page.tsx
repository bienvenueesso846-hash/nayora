import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { getSessionUser } from "@/lib/auth/session";
import { suiteSure } from "@/lib/auth/suite";
import { registerUser } from "@/modules/identity/application/register";

export const metadata = { title: "Créer un compte" };
export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: { error?: string; name?: string; email?: string; org?: string; next?: string };
}) {
  // Le client revient là où il voulait aller (une commande, un produit) ; sinon au catalogue.
  const suite = suiteSure(searchParams.next, "/commander");
  const query = suite === "/commander" ? "" : `?next=${encodeURIComponent(suite)}`;
  const current = await getSessionUser();
  // Déjà connecté : on le dit, au lieu de sauter sans explication vers la création.
  if (current) {
    async function changerDeCompte() {
      "use server";
      await signOut({ redirectTo: `/inscription${query}` });
    }
    return (
      <div>
        <h1 className="font-display text-[1.9rem] font-bold leading-tight text-ink-950">Vous êtes déjà connecté</h1>
        <p className="mt-3 text-body text-ink-600">Compte ouvert sur cet appareil : <strong>{current.email}</strong></p>
        <Link href={suite} className="nayora-button mt-8 block w-full py-2.5 text-center">
          Continuer vers le catalogue
        </Link>
        <form action={changerDeCompte} className="mt-4">
          <button type="submit" className="w-full py-2.5 text-caption font-medium text-ink-950 underline">
            Se déconnecter et créer un autre compte
          </button>
        </form>
      </div>
    );
  }

  async function createAccount(formData: FormData) {
    "use server";

    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const organizationName = String(formData.get("organizationName") ?? "").trim();

    const result = await registerUser({ name, email, password, organizationName });
    if (!result.ok) {
      const params = new URLSearchParams({
        error: result.error,
        name,
        email,
        org: organizationName,
        ...(query ? { next: suite } : {}),
      });
      redirect(`/inscription?${params.toString()}`);
    }

    await signIn("credentials", { email, password, redirectTo: suite });
  }

  const messages: Record<string, string> = {
    email_taken: "Un compte existe déjà avec cette adresse. Connectez-vous plutôt.",
    invalid: "Vérifiez les champs : mot de passe de 10 caractères minimum, avec lettre et chiffre.",
    unknown: "La création a échoué. Réessayez dans un instant.",
  };

  return (
    <div>
      <p className="nayora-label">Première pose</p>
      <h1 className="mt-3 font-display text-[1.9rem] font-bold leading-tight text-ink-950">
        Ouvrir votre atelier
      </h1>
      <p className="mt-2 text-body text-ink-600">
        Mot de passe : 10 caractères minimum, avec lettres et chiffres.
      </p>

      {searchParams.error ? (
        <p
          role="alert"
          className="mt-6 rounded border border-signal-danger/25 bg-signal-danger/5 px-3 py-2 text-caption text-signal-danger"
        >
          {messages[searchParams.error] ?? "Une erreur est survenue."}
        </p>
      ) : null}

      <form action={createAccount} className="mt-8 space-y-4">
        <div>
          <label htmlFor="name" className="nayora-label">
            Votre nom
          </label>
          <input
            id="name"
            name="name"
            required
            minLength={2}
            defaultValue={searchParams.name ?? ""}
            placeholder="Camille Roussel"
            className="nayora-input mt-2"
          />
        </div>
        <div>
          <label htmlFor="organizationName" className="nayora-label">
            Nom de l'atelier / de la marque
          </label>
          <input
            id="organizationName"
            name="organizationName"
            required
            minLength={2}
            defaultValue={searchParams.org ?? ""}
            placeholder="Maison Truffaut"
            className="nayora-input mt-2"
          />
        </div>
        <div>
          <label htmlFor="email" className="nayora-label">
            Adresse e-mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={searchParams.email ?? ""}
            placeholder="vous@maison.fr"
            className="nayora-input mt-2"
          />
        </div>
        <div>
          <label htmlFor="password" className="nayora-label">
            Mot de passe
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            placeholder="10 caractères, 1 chiffre minimum"
            className="nayora-input mt-2"
          />
        </div>
        <button type="submit" className="nayora-button w-full py-2.5">
          Créer mon atelier
        </button>
      </form>

      <p className="mt-6 text-caption text-ink-600">
        Déjà client ?{" "}
        <Link
          href={`/connexion${query}`}
          className="font-medium text-ink-950 underline decoration-brass-500 decoration-2 underline-offset-4"
        >
          Se connecter
        </Link>
      </p>
    </div>
  );
}
