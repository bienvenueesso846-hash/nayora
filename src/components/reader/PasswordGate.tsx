import { unlockPublication } from "@/app/v/[publicId]/actions";

/**
 * Écran de déverrouillage. Aucune donnée du cahier n'est envoyée au navigateur
 * avant validation : le rendu du flipbook n'a tout simplement pas lieu.
 *
 * Formulaire HTML natif plutôt qu'un composant client : il fonctionne sans
 * JavaScript, et un lecteur qui arrive par QR code sur un téléphone capricieux
 * doit pouvoir entrer son mot de passe quand même.
 */
export function PasswordGate({
  publicId,
  title,
  failed,
}: {
  publicId: string;
  title: string;
  failed: boolean;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-950 px-6">
      <div className="w-full max-w-sm">
        <p className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-brass-400">
          Cahier protégé
        </p>
        <h1 className="mt-3 font-display text-2xl text-paper-50">{title}</h1>
        <p className="mt-2 text-caption leading-relaxed text-paper-200/60">
          Ce document est protégé par un mot de passe. Saisissez-le pour accéder au feuilletage.
        </p>

        <form action={unlockPublication} className="mt-6 space-y-3">
          <input type="hidden" name="publicId" value={publicId} />
          <label className="block text-[0.7rem] text-paper-200/60" htmlFor="password">
            Mot de passe
            <input
              id="password"
              name="password"
              type="password"
              required
              autoFocus
              autoComplete="current-password"
              aria-invalid={failed}
              aria-describedby={failed ? "password-error" : undefined}
              className="mt-1 w-full rounded border border-white/15 bg-ink-900 px-3 py-2 text-body text-paper-100 outline-none focus:border-brass-500/60"
            />
          </label>

          {failed ? (
            <p id="password-error" role="alert" className="text-[0.7rem] text-signal-danger">
              Mot de passe incorrect.
            </p>
          ) : null}

          <button
            type="submit"
            className="w-full rounded bg-brass-500 px-4 py-2 text-body font-medium text-ink-950 transition-colors hover:bg-brass-400"
          >
            Ouvrir le cahier
          </button>
        </form>
      </div>
    </main>
  );
}
