import { redirect } from "next/navigation";
import { basePrisma } from "@/lib/db/prisma";
import { getSessionUser, listOrganizationsForUser } from "@/lib/auth/session";
import { registerOrgForUser } from "@/modules/identity/application/register-org";

export const metadata = { title: "Votre atelier" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/connexion");

  const memberships = await listOrganizationsForUser(user.id);
  const first = memberships[0];
  if (first) redirect(`/${first.organization.slug}`);

  const profile = await basePrisma.user.findUnique({
    where: { id: user.id },
    select: { name: true, email: true },
  });

  async function create(formData: FormData) {
    "use server";
    const current = await getSessionUser();
    if (!current) redirect("/connexion");
    const name = String(formData.get("name") ?? "").trim();
    const slug = await registerOrgForUser(current.id, name);
    redirect(`/${slug}`);
  }

  return (
    <main className="grid min-h-screen place-items-center bg-paper-50 px-6">
      <div className="w-full max-w-md">
        <p className="nayora-label">Dernière étape</p>
        <h1 className="mt-3 font-display text-[2rem] font-bold leading-tight text-ink-950">
          Nommez votre atelier.
        </h1>
        <p className="mt-2 text-body text-ink-600">
          {profile?.name ?? profile?.email}, votre espace sera accessible à l'adresse
          nayora.app/<span className="font-mono">votre-atelier</span>.
        </p>

        <form action={create} className="mt-8 space-y-4">
          <div>
            <label htmlFor="name" className="nayora-label">
              Nom de l'atelier
            </label>
            <input
              id="name"
              name="name"
              required
              minLength={2}
              placeholder="Maison Truffaut"
              className="nayora-input mt-2"
            />
          </div>
          <button type="submit" className="nayora-button w-full py-2.5">
            Ouvrir mon atelier
          </button>
        </form>
      </div>
    </main>
  );
}
