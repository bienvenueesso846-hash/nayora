import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { getSessionUser } from "@/lib/auth/session";
import { suiteSure } from "@/lib/auth/suite";

export const metadata = { title: "Connexion" };
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  credentials: "Adresse ou mot de passe incorrect.",
  session: "Votre session a expiré. Reconnectez-vous.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { error?: string; next?: string };
}) {
  // Le client revient là où il voulait aller (une commande, un produit) ; sinon au catalogue.
  const suite = suiteSure(searchParams.next, "/commander");
  const query = suite === "/commander" ? "" : `?next=${encodeURIComponent(suite)}`;
  const user = await getSessionUser();
  if (user) redirect(suite);

  async function authenticate(formData: FormData) {
    "use server";
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    try {
      await signIn("credentials", { email, password, redirectTo: suite });
    } catch (error) {
      if (error instanceof AuthError) {
        redirect(`/connexion?error=credentials${query ? `&next=${encodeURIComponent(suite)}` : ""}`);
      }
      throw error;
    }
  }

  const message = searchParams.error ? ERRORS[searchParams.error] : null;

  return (
    <div>
      <p className="nayora-label">Bon retour</p>
      <h1 className="mt-3 font-display text-[1.9rem] font-bold leading-tight text-ink-950">
        Ouvrir l'atelier
      </h1>
      <p className="mt-2 text-body text-ink-600">
        Vos projets, vos marques et vos publications vous attendent.
      </p>

      {message ? (
        <p
          role="alert"
          className="mt-6 rounded border border-signal-danger/25 bg-signal-danger/5 px-3 py-2 text-caption text-signal-danger"
        >
          {message}
        </p>
      ) : null}

      <form action={authenticate} className="mt-8 space-y-4">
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
            autoComplete="current-password"
            required
            minLength={8}
            placeholder="••••••••••"
            className="nayora-input mt-2"
          />
        </div>
        <button type="submit" className="nayora-button w-full py-2.5">
          Entrer
        </button>
      </form>

      <p className="mt-6 text-caption text-ink-600">
        Pas encore d'atelier ?{" "}
        <Link href={`/inscription${query}`} className="font-medium text-ink-950 underline decoration-brass-500 decoration-2 underline-offset-4">
          Créer un compte
        </Link>
      </p>
    </div>
  );
}
