/**
 * Bandes latérales floues déjà présentes dans la photo du client (captures de réseaux sociaux, images
 * « portrait mis en paysage ») : elles ne font pas partie du produit et rendent le visuel amateur.
 * Détection : une couture verticale nette sur presque toute la hauteur, avec à l'extérieur une zone
 * quasi sans détail. Sans couture nette, on ne recadre rien : un fond uni naturel n'est jamais pris pour une bande.
 */
import type { Grille } from "./perception";

export interface ZoneUtile { x0: number; x1: number; detectees: boolean }

export function zoneUtile(g: Grille): ZoneUtile {
  const { w, h, rgba } = g;
  const L = (x: number, y: number) => { const i = (y * w + x) * 4; return 0.299 * rgba[i]! + 0.587 * rgba[i + 1]! + 0.114 * rgba[i + 2]!; };
  // Énergie horizontale moyenne par colonne et part de lignes où la colonne forme un saut net.
  const e: number[] = [], saut: number[] = [];
  for (let x = 1; x < w - 1; x++) {
    let s = 0, n = 0;
    for (let y = 0; y < h; y++) { const d = Math.abs(L(x + 1, y) - L(x - 1, y)); s += d; if (d > 14) n++; }
    e[x] = s / h; saut[x] = n / h;
  }
  const inter = e.slice(Math.floor(w * 0.3), Math.ceil(w * 0.7)).filter((v) => v !== undefined).sort((a, b) => a - b);
  const m = inter[Math.floor(inter.length / 2)] ?? 0;
  if (m < 2) return { x0: 0, x1: 1, detectees: false };
  const bord = (cote: "g" | "d"): number | null => {
    const mini = Math.round(w * 0.05), maxi = Math.round(w * 0.3);
    for (let k = mini; k <= maxi; k++) {
      const x = cote === "g" ? k : w - 1 - k;
      if (!e[x] || (saut[x] ?? 0) < 0.7) continue;
      // Extérieur de la couture : quasi sans détail sur toute sa largeur (hors la couture elle-même).
      const ext = cote === "g" ? Array.from({ length: x - 1 }, (_, i) => e[i + 1] ?? 0) : Array.from({ length: w - 2 - (x + 1) }, (_, i) => e[x + 2 + i] ?? 0);
      if (ext.length >= mini - 1 && ext.every((v) => v < m * 0.45)) return x;
    }
    return null;
  };
  const a = bord("g"), b = bord("d");
  if (a === null && b === null) return { x0: 0, x1: 1, detectees: false };
  return { x0: a === null ? 0 : (a + 1) / w, x1: b === null ? 1 : b / w, detectees: true };
}
