import { requireOrg } from "@/lib/auth/session";
import { resolveLlm } from "@/lib/ai/provider";
import { AiStudioForm } from "@/components/ai/AiStudioForm";

export const metadata = { title: "Studio IA" };
export const dynamic = "force-dynamic";

export default async function AiStudioPage({ params }: { params: { orgSlug: string } }) {
  const ctx = await requireOrg(params.orgSlug);
  const llm = resolveLlm();

  return (
    <main className="mx-auto max-w-3xl px-8 py-10">
      <p className="nayora-label">Studio IA</p>
      <h1 className="mt-2 font-display text-[2rem] font-bold leading-tight text-ink-950">
        Un document entre. Un cahier sort.
      </h1>
      <p className="mt-2 max-w-xl text-body text-ink-600 text-pretty">
        La synthèse est structurée par un modèle, la mise en page est calculée par NAYORA.
        Vous récupérez un document éditable — pas une image plate.
      </p>

      {!llm ? (
        <div className="mt-6 rounded border border-signal-warning/30 bg-signal-warning/5 px-4 py-3">
          <p className="text-caption font-medium text-signal-warning">Moteur IA non configuré</p>
          <p className="mt-1 text-caption text-ink-600">
            Ajoutez <code className="font-mono text-[0.7rem]">GROQ_API_KEY</code> à vos variables
            d'environnement (Vercel ou <code className="font-mono text-[0.7rem]">.env.local</code>)
            pour activer la génération.
          </p>
        </div>
      ) : (
        <p className="mt-6 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-ink-500">
          Moteur : {llm.provider} · {llm.model}
        </p>
      )}

      <div className="mt-8 rounded-lg border border-ink-900/10 bg-white p-6">
        <AiStudioForm orgSlug={ctx.organization.slug} />
      </div>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          ["1. Extraction", "Le texte est lu dans le PDF, page par page. Les tableaux restent lisibles."],
          ["2. Synthèse", "Constats, sections, indicateurs. Aucun chiffre inventé : le modèle n'a pas le droit."],
          ["3. Composition", "Couverture, synthèse, indicateurs, sections, contact — au millimètre."],
        ].map(([title, body]) => (
          <article key={title} className="rounded border border-ink-900/10 bg-paper-100/50 p-4">
            <p className="text-caption font-semibold text-ink-950">{title}</p>
            <p className="mt-1.5 text-[0.72rem] leading-relaxed text-ink-600">{body}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
