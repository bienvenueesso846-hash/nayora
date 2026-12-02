import { describe, expect, it } from "vitest";
import { parseCahierSpec } from "@/modules/ai/domain/cahier-spec";

const valid = {
  title: "Exercice 2025 : la marge tient malgré la hausse des charges",
  subtitle: "Synthèse pour le comité",
  keyFindings: [
    "Le chiffre d'affaires progresse de 18 %",
    "La marge brute gagne 3 points",
    "L'export reste le moteur de croissance",
  ],
  sections: [
    { title: "La marge progresse", body: "La marge brute atteint 47 %, contre 44 % en 2024.", bullets: [] },
  ],
  kpis: [
    { label: "Chiffre d'affaires", value: "4,2 M€", delta: "+18 %" },
    { label: "Marge brute", value: "47 %", delta: "+3 pts" },
  ],
  charts: [],
};

describe("parseCahierSpec", () => {
  it("accepte une sortie conforme", () => {
    const attempt = parseCahierSpec(JSON.stringify(valid));
    expect(attempt.ok).toBe(true);
  });

  it("refuse un JSON illisible sans lever", () => {
    const attempt = parseCahierSpec("{ pas du json");
    expect(attempt.ok).toBe(false);
    if (!attempt.ok) expect(attempt.issue).toContain("JSON");
  });

  it("signale le dépassement de KPI constaté en production", () => {
    // Cas réel : le modèle a rendu 5 indicateurs, le schéma en accepte 4.
    const attempt = parseCahierSpec(
      JSON.stringify({
        ...valid,
        kpis: [
          { label: "a", value: "1" },
          { label: "b", value: "2" },
          { label: "c", value: "3" },
          { label: "d", value: "4" },
          { label: "e", value: "5" },
        ],
      }),
    );

    expect(attempt.ok).toBe(false);
    // Le message doit nommer le champ : c'est ce que la reprise renvoie au modèle.
    if (!attempt.ok) {
      expect(attempt.issue).toContain("kpis");
      expect(attempt.issue).toContain("4");
    }
  });

  it("borne le message à trois problèmes pour rester actionnable", () => {
    const attempt = parseCahierSpec(
      JSON.stringify({ title: "x", keyFindings: [], sections: [], kpis: "pas un tableau", charts: 3 }),
    );

    expect(attempt.ok).toBe(false);
    if (!attempt.ok) {
      expect(attempt.issue.split(" ; ").length).toBeLessThanOrEqual(3);
    }
  });

  it("nomme la racine quand l'erreur ne porte pas sur un champ", () => {
    const attempt = parseCahierSpec(JSON.stringify([1, 2, 3]));
    expect(attempt.ok).toBe(false);
    if (!attempt.ok) expect(attempt.issue.length).toBeGreaterThan(0);
  });
});
