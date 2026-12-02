/**
 * Patron Commande — toute mutation du document passe par un objet réversible.
 *
 * Pourquoi pas un historique de snapshots ? Sur un document de 12 pages à
 * 200 objets, un snapshot pèse plusieurs mégaoctets ; 50 undo consommeraient
 * autant de mémoire que le document entier. Une commande ne stocke que ce
 * qu'elle change.
 *
 * Contrat : `apply` est idempotent dans l'état attendu, `revert` restaure
 * exactement l'état antérieur. Un test qui casse ce contrat est un bug, pas
 * un test trop strict.
 */

export interface Command {
  readonly id: string;
  /** Libellé affiché dans l'historique ("Déplacer un bloc de texte"). */
  readonly label: string;
  /** Horodatage de création, base de la fusion des frappes clavier. */
  readonly timestamp: number;
  /**
   * Deux commandes de même clé consécutives et rapprochées peuvent fusionner
   * en une seule entrée d'historique : taper 40 caractères ne doit pas produire
   * 40 undo.
   */
  readonly coalesceKey?: string;
  apply(): void;
  revert(): void;
  /**
   * Retourne une commande qui représente l'état cumulé de `this` puis `next`,
   * ou `null` si la fusion est impossible. La commande fusionnée ne doit
   * PAS réappliquer les effets déjà en place : elle n'est là que pour le
   * `revert` et la nouvelle valeur de `apply`.
   */
  mergeWith?(next: Command): Command | null;
}

/** Fabrique utilitaire : commande symétrique à partir de deux closures. */
export function createCommand(params: {
  id: string;
  label: string;
  timestamp?: number;
  coalesceKey?: string;
  apply: () => void;
  revert: () => void;
  mergeWith?: (next: Command) => Command | null;
}): Command {
  return {
    id: params.id,
    label: params.label,
    timestamp: params.timestamp ?? Date.now(),
    coalesceKey: params.coalesceKey,
    apply: params.apply,
    revert: params.revert,
    mergeWith: params.mergeWith,
  };
}

/** Injecte un id unique sans dépendre de `crypto` (utilisable côté worker). */
let sequence = 0;
export function nextCommandId(prefix = "cmd"): string {
  sequence += 1;
  return `${prefix}_${sequence.toString(36)}`;
}
