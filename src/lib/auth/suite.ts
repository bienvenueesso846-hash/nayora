/** Page où renvoyer le client après connexion : un chemin du site seulement, jamais une adresse extérieure. */
export function suiteSure(next: string | undefined, defaut: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || /[\u0000-\u001f]/.test(next)) return defaut;
  return next.slice(0, 300);
}
