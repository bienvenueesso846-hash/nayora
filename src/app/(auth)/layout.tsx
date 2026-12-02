import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink-950 p-12 text-paper-50 lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #FCFAF6 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <Link href="/" className="relative font-display text-title font-bold tracking-tight">
          NAYORA
        </Link>

        <div className="relative max-w-md">
          <p className="font-mono text-micro uppercase tracking-[0.18em] text-brass-400">
            Atelier documentaire
          </p>
          <h2 className="mt-5 font-display text-[2.1rem] font-bold leading-[1.12] text-balance">
            Un document ne devient pas un cahier par hasard.
          </h2>
          <p className="mt-5 text-body leading-relaxed text-paper-200/75">
            Composition, synthèse, diffusion, mesure. Les quatre étapes dans un seul atelier —
            et une version figée à chaque envoi.
          </p>
          <div className="mt-10 flex gap-8 border-t border-paper-50/15 pt-6">
            {[
              ["300 DPI", "export print"],
              ["4–10", "pages IA"],
              ["multi-tenant", "isolation"],
            ].map(([value, label]) => (
              <div key={label}>
                <p className="font-mono text-body text-brass-300">{value}</p>
                <p className="mt-1 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-paper-200/50">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative font-mono text-[0.6rem] uppercase tracking-[0.14em] text-paper-200/40">
          © {new Date().getFullYear()} NAYORA
        </p>
      </aside>

      <main className="flex items-center justify-center bg-paper-50 px-6 py-16">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
