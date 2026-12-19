"use client";

import { useState, type FormEvent } from "react";
import { CSS } from "./styles";

interface Entree {
  readonly question: string;
  readonly reponse: string;
}

/** Aide du site : le FAQ est affiché tel quel (gratuit) ; la question libre passe par l'assistant. */
export function AideChat({ faq }: { faq: readonly Entree[] }) {
  const [question, setQuestion] = useState("");
  const [reponse, setReponse] = useState<{ texte: string; suggestions: string[] } | null>(null);
  const [occupe, setOccupe] = useState(false);

  async function poser(e: FormEvent) {
    e.preventDefault();
    if (question.trim().length < 2) return;
    setOccupe(true);
    try {
      const res = await fetch("/api/assistant/aide", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question }) });
      const j = (await res.json().catch(() => null)) as { reponse?: string; message?: string; suggestions?: string[] } | null;
      setReponse({ texte: j?.reponse ?? j?.message ?? "L'assistant est momentanément indisponible.", suggestions: j?.suggestions ?? [] });
    } catch {
      setReponse({ texte: "Connexion impossible, réessayez.", suggestions: [] });
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {faq.map((f) => (
        <details key={f.question} className="carte" style={{ marginTop: 8 }}>
          <summary><b>{f.question}</b></summary>
          <p style={{ marginTop: 8 }}>{f.reponse}</p>
        </details>
      ))}
      <form onSubmit={poser} style={{ marginTop: 20 }}>
        <label htmlFor="aide-q">Une autre question ?</label>
        <input id="aide-q" type="text" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} placeholder="Écrivez votre question" />
        <div className="actions"><button type="submit" className="btn fantome" disabled={occupe}>{occupe ? "…" : "Demander"}</button></div>
      </form>
      {reponse ? (
        <div className="avis" role="status" aria-live="polite">
          <p>{reponse.texte}</p>
          {reponse.suggestions.length ? <ul>{reponse.suggestions.map((s) => <li key={s}>{s}</li>)}</ul> : null}
        </div>
      ) : null}
    </div>
  );
}
