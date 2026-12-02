import Link from "next/link";

const engines = [
  {
    index: "01",
    title: "L'atelier",
    body: "Un canvas professionnel : pages multiples, guides magnétiques, typographie fine, brand kit verrouillé. Pas de template à déformer — un document à composer.",
  },
  {
    index: "02",
    title: "Le lecteur",
    body: "Feuilletage réaliste, mode livre ou mobile. Vidéos, WhatsApp, QR codes intégrés à la page. Et derrière chaque page lue, une mesure.",
  },
  {
    index: "03",
    title: "Le studio IA",
    body: "Un rapport de 80 pages entre, un cahier de 6 pages sort. Synthèse structurée, graphiques générés, mise en page au millimètre.",
  },
];

const plans = [
  {
    name: "Atelier",
    price: "29",
    unit: "/ mois",
    features: ["1 marque", "10 projets actifs", "Export PDF web", "Analytics 30 jours"],
  },
  {
    name: "Studio",
    price: "89",
    unit: "/ mois",
    features: [
      "3 marques",
      "Projets illimités",
      "Export print 300 DPI",
      "IA documentaire 50 crédits",
      "Analytics illimités",
    ],
    highlighted: true,
  },
  {
    name: "Maison",
    price: "Sur devis",
    unit: "",
    features: ["Marques illimitées", "Domaine personnalisé", "SSO & rôles avancés", "Accompagnement éditorial"],
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-paper-50">
      <header className="sticky top-0 z-40 border-b border-ink-900/10 bg-paper-50/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="font-display text-[1.35rem] font-bold tracking-tight text-ink-950">
              NAYORA
            </span>
            <span className="hidden font-mono text-[0.6rem] uppercase tracking-[0.2em] text-ink-500 sm:block">
              atelier documentaire
            </span>
          </Link>
          <nav className="flex items-center gap-6">
            <Link href="#moteurs" className="hidden text-body text-ink-600 hover:text-ink-950 sm:block">
              Moteurs
            </Link>
            <Link href="#tarifs" className="hidden text-body text-ink-600 hover:text-ink-950 sm:block">
              Tarifs
            </Link>
            <Link href="/connexion" className="text-body text-ink-600 hover:text-ink-950">
              Connexion
            </Link>
            <Link href="/inscription" className="nayora-button">
              Ouvrir l'atelier
            </Link>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden bg-ink-950 text-paper-50">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #FCFAF6 1px, transparent 1px), linear-gradient(to bottom, #FCFAF6 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
        <div className="relative mx-auto grid max-w-6xl gap-16 px-6 py-24 lg:grid-cols-[1.15fr_0.85fr] lg:py-32">
          <div>
            <p className="nayora-label text-brass-400">Édition · Synthèse · Diffusion</p>
            <h1 className="mt-6 font-display text-[2.75rem] font-bold leading-[1.05] tracking-tight text-balance sm:text-[3.75rem]">
              Vos documents méritent
              <br />
              mieux qu'un PDF.
            </h1>
            <p className="mt-7 max-w-xl text-lead text-paper-200/80 text-pretty">
              NAYORA transforme un rapport, un menu ou une plaquette en cahier feuilletable :
              mise en page composée, chiffres mis en scène, lecture mesurée. Le document reste
              la source de vérité ; le rendu n'est qu'une projection.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Link href="/inscription" className="nayora-button-brass px-5 py-2.5">
                Composer mon premier cahier
              </Link>
              <Link
                href="/connexion"
                className="inline-flex items-center gap-2 rounded border border-paper-50/20 px-5 py-2.5 text-body text-paper-100 transition-colors hover:border-paper-50/40"
              >
                J'ai déjà un atelier
              </Link>
            </div>
            <dl className="mt-14 grid max-w-lg grid-cols-3 gap-6 border-t border-paper-50/10 pt-6">
              {[
                ["4 à 10", "pages générées"],
                ["300 DPI", "export print"],
                ["< 3 s", "feuilletage perçu"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="font-display text-title text-brass-300">{value}</dt>
                  <dd className="mt-1 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-paper-200/60">
                    {label}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Maquette de cahier : deux pages, composition réelle, pas une capture. */}
          <div className="relative hidden items-center justify-center lg:flex">
            <div className="absolute -inset-6 rounded-[2rem] bg-brass-500/10 blur-2xl" />
            <div className="relative flex rotate-[-1.5deg] gap-1 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.8)]">
              <article className="h-[420px] w-[300px] bg-paper-100 p-8">
                <p className="font-mono text-[0.55rem] uppercase tracking-[0.18em] text-ink-500">
                  Maison Truffaut
                </p>
                <h2 className="mt-6 font-display text-[1.7rem] font-bold leading-tight text-ink-950">
                  Le goût du temps
                  <br />
                  bien investi.
                </h2>
                <div className="mt-4 h-px w-10 bg-brass-600" />
                <p className="mt-6 text-[0.7rem] leading-relaxed text-ink-600">
                  Rapport d'activité 2026 — synthèse exécutive, indicateurs et perspectives.
                </p>
                <div className="mt-10 space-y-4">
                  {[68, 44, 82].map((width, index) => (
                    <div key={index}>
                      <div className="h-1.5 w-full bg-ink-900/5" />
                      <div className="mt-1 h-1.5 bg-brass-500" style={{ width: `${width}%` }} />
                    </div>
                  ))}
                </div>
                <p className="absolute bottom-6 font-mono text-[0.55rem] uppercase tracking-[0.16em] text-ink-500">
                  N° 01 — Couverture
                </p>
              </article>
              <article className="h-[420px] w-[300px] bg-white p-8">
                <p className="font-mono text-[0.55rem] uppercase tracking-[0.18em] text-ink-500">
                  Indicateurs
                </p>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  {[
                    ["+18 %", "marge brute"],
                    ["2,4 M€", "chiffre d'affaires"],
                    ["41 j", "délai moyen"],
                    ["92 %", "rétention"],
                  ].map(([value, label]) => (
                    <div key={label} className="bg-paper-100 p-3">
                      <p className="font-display text-[1.1rem] font-bold text-ink-950">{value}</p>
                      <p className="mt-1 text-[0.55rem] uppercase tracking-wide text-ink-500">
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-6 space-y-2">
                  {[92, 74, 58, 40].map((width, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <span className="w-8 text-[0.5rem] text-ink-500">0{index + 1}</span>
                      <div className="h-2 bg-brass-500" style={{ width: `${width}%` }} />
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      <section id="moteurs" className="mx-auto max-w-6xl px-6 py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="max-w-xl font-display text-[2rem] font-bold leading-tight text-ink-950 text-balance">
            Trois moteurs, une seule chaîne de fabrication.
          </h2>
          <p className="max-w-sm text-body text-ink-600 text-pretty">
            La plupart des outils s'arrêtent au visuel. NAYORA va jusqu'à la lecture mesurée et à
            l'impression.
          </p>
        </div>
        <div className="mt-14 grid gap-px overflow-hidden rounded-lg border border-ink-900/10 bg-ink-900/10 md:grid-cols-3">
          {engines.map((engine) => (
            <article key={engine.index} className="bg-paper-50 p-8 transition-colors hover:bg-white">
              <span className="font-mono text-micro tracking-[0.16em] text-brass-600">
                {engine.index}
              </span>
              <h3 className="mt-6 font-display text-title font-bold text-ink-950">{engine.title}</h3>
              <p className="mt-3 text-body leading-relaxed text-ink-600">{engine.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-ink-900/10 bg-paper-100">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-2">
          <div>
            <p className="nayora-label">Le détail qui change tout</p>
            <h2 className="mt-5 font-display text-[1.9rem] font-bold leading-tight text-ink-950 text-balance">
              Un lien publié ne bouge plus.
            </h2>
            <p className="mt-5 max-w-md text-body leading-relaxed text-ink-600">
              Chaque publication épingle une version immuable du document. Vous continuez à
              travailler ; vos clients continuent de lire exactement ce que vous leur avez envoyé.
              Les corrections se diffusent quand vous le décidez.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              ["Versioning immuable", "Chaque envoi est reproductible, à la page près."],
              ["Analytics de lecture", "Temps par page, taux d'achèvement, clics CTA."],
              ["QR dynamique", "Un QR imprimé reste valable même si l'URL change."],
              ["Multi-tenant strict", "Isolation par organisation, roles et audit."],
            ].map(([title, body]) => (
              <li key={title} className="nayora-card p-5">
                <p className="text-body font-semibold text-ink-950">{title}</p>
                <p className="mt-2 text-caption leading-relaxed text-ink-600">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="tarifs" className="mx-auto max-w-6xl px-6 py-24">
        <div className="text-center">
          <p className="nayora-label">Tarifs</p>
          <h2 className="mt-4 font-display text-[2rem] font-bold text-ink-950">
            Un atelier, pas un abonnement de plus.
          </h2>
        </div>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {plans.map((plan) => (
            <article
              key={plan.name}
              className={
                plan.highlighted
                  ? "relative rounded-lg bg-ink-950 p-8 text-paper-50 shadow-canvas"
                  : "nayora-card p-8"
              }
            >
              {plan.highlighted ? (
                <span className="absolute right-6 top-6 rounded-full bg-brass-500 px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.12em] text-ink-950">
                  Recommandé
                </span>
              ) : null}
              <h3 className={plan.highlighted ? "font-display text-title text-paper-50" : "font-display text-title text-ink-950"}>
                {plan.name}
              </h3>
              <p className="mt-4 flex items-baseline gap-1">
                <span className={plan.highlighted ? "font-display text-[2rem] font-bold text-brass-300" : "font-display text-[2rem] font-bold text-ink-950"}>
                  {plan.price === "Sur devis" ? plan.price : `${plan.price} €`}
                </span>
                <span className="text-caption text-ink-500">{plan.unit}</span>
              </p>
              <ul className="mt-7 space-y-3">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className={
                      plan.highlighted
                        ? "flex gap-2 text-body text-paper-200/85"
                        : "flex gap-2 text-body text-ink-600"
                    }
                  >
                    <span className="text-brass-500">—</span>
                    {feature}
                  </li>
                ))}
              </ul>
              <Link
                href="/inscription"
                className={plan.highlighted ? "nayora-button-brass mt-8 w-full" : "nayora-button-ghost mt-8 w-full"}
              >
                Commencer
              </Link>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t border-ink-900/10 bg-paper-100">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-display text-title font-bold text-ink-950">NAYORA</p>
          <p className="text-caption text-ink-500">
            © {new Date().getFullYear()} NAYORA — Atelier documentaire. Tous droits réservés.
          </p>
          <div className="flex gap-5 text-caption text-ink-500">
            <Link href="/connexion" className="hover:text-ink-900">
              Connexion
            </Link>
            <Link href="/inscription" className="hover:text-ink-900">
              Créer un compte
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
