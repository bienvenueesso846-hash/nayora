"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const ERRORS: Record<string, string> = {
  ai_not_configured:
    "Aucune clé IA active. Ajoutez GROQ_API_KEY dans les variables d'environnement, puis redéployez.",
  budget_exceeded: "Le coût estimé dépasse le plafond configuré pour un seul document.",
  pdf_unreadable: "Ce PDF ne contient pas de texte exploitable (document scanné ?).",
  unsupported_document: "Formats acceptés : PDF avec texte, TXT, MD, CSV.",
  file_too_large: "Fichier trop volumineux (20 Mo maximum).",
  generation_failed: "La génération a échoué. Réessayez avec un document plus court.",
  forbidden: "Votre rôle ne permet pas de générer un cahier.",
};

export function AiStudioForm({ orgSlug }: { orgSlug: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<string>("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("orgSlug", orgSlug);

    setPending(true);
    setError(null);
    setStep("Lecture du document…");

    try {
      const timer = setTimeout(() => setStep("Structuration de la synthèse…"), 2_500);
      const response = await fetch("/api/ai/analyze", { method: "POST", body: form });
      clearTimeout(timer);

      const data = (await response.json()) as {
        projectId?: string;
        error?: string;
        message?: string;
      };

      if (!response.ok || !data.projectId) {
        setError(ERRORS[data.error ?? ""] ?? data.message ?? "Génération impossible.");
        setPending(false);
        setStep("");
        return;
      }

      setStep("Composition des pages…");
      router.push(`/${orgSlug}/projets/${data.projectId}/editeur`);
    } catch {
      setError("Connexion interrompue. Vérifiez votre réseau.");
      setPending(false);
      setStep("");
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-5">
      {error ? (
        <p
          role="alert"
          className="rounded border border-signal-danger/25 bg-signal-danger/5 px-3 py-2 text-caption text-signal-danger"
        >
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-[1.6fr_0.4fr]">
        <div>
          <label htmlFor="title" className="nayora-label">
            Titre du cahier
          </label>
          <input
            id="title"
            name="title"
            required
            minLength={3}
            placeholder="Rapport d'activité 2026 — Maison Truffaut"
            className="nayora-input mt-2"
          />
        </div>
        <div>
          <label htmlFor="targetPages" className="nayora-label">
            Pages
          </label>
          <select id="targetPages" name="targetPages" defaultValue="6" className="nayora-input mt-2">
            {[4, 6, 8, 10].map((count) => (
              <option key={count} value={count}>
                {count} pages
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="file" className="nayora-label">
          Document source (PDF, TXT, MD, CSV — 20 Mo max)
        </label>
        <input
          id="file"
          name="file"
          type="file"
          accept=".pdf,.txt,.md,.csv,application/pdf,text/plain,text/markdown,text/csv"
          className="mt-2 block w-full cursor-pointer rounded border border-ink-900/15 bg-white px-3 py-2 text-caption text-ink-600 file:mr-3 file:rounded file:border-0 file:bg-ink-950 file:px-3 file:py-1.5 file:text-caption file:text-paper-50"
        />
      </div>

      <div>
        <label htmlFor="text" className="nayora-label">
          …ou collez le contenu
        </label>
        <textarea
          id="text"
          name="text"
          rows={9}
          placeholder="Collez ici le texte du rapport, de la note ou du menu. 200 caractères minimum."
          className="nayora-input mt-2 resize-y font-mono text-[0.78rem] leading-relaxed"
        />
      </div>

      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className="nayora-button-brass px-5 py-2.5">
          {pending ? "Génération…" : "Générer le cahier"}
        </button>
        {pending ? (
          <span className="font-mono text-[0.62rem] uppercase tracking-[0.12em] text-ink-500">
            {step}
          </span>
        ) : (
          <span className="text-caption text-ink-500">
            Coût typique : moins de 0,01 $ par cahier.
          </span>
        )}
      </div>
    </form>
  );
}
