/**
 * Pile d'historique (undo/redo) — indépendante de Fabric et de React.
 *
 * Deux modes d'entrée :
 *  - `execute(cmd)` : la pile applique la commande puis l'archive.
 *  - `record(cmd)`  : la commande a déjà été appliquée par le moteur de rendu
 *    (Fabric a déplacé l'objet avant qu'on ne le sache) ; on l'archive
 *    seulement. C'est ce mode qu'utilise `object:modified`.
 *
 * Sans cette distinction, chaque glisser-déposer appliquerait la mutation deux
 * fois et la position finale serait fausse de la moitié du déplacement.
 */

import type { Command } from "@/modules/editor/domain/commands";

export interface CommandStackOptions {
  /** Profondeur maximale. 100 entrées ≈ 40 s de travail, mémoire négligeable. */
  readonly limit?: number;
  /** Fenêtre de fusion des frappes clavier, en millisecondes. */
  readonly coalesceWindowMs?: number;
  readonly now?: () => number;
}

export interface CommandStackState {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoDepth: number;
  readonly redoDepth: number;
  readonly labels: readonly string[];
}

type Listener = (state: CommandStackState) => void;

export class CommandStack {
  private readonly limit: number;
  private readonly coalesceWindowMs: number;
  private readonly now: () => number;

  private readonly undoStack: Command[] = [];
  private readonly redoStack: Command[] = [];
  private readonly listeners = new Set<Listener>();
  private notifying = false;

  constructor(options: CommandStackOptions = {}) {
    this.limit = Math.max(1, options.limit ?? 100);
    this.coalesceWindowMs = Math.max(0, options.coalesceWindowMs ?? 600);
    this.now = options.now ?? (() => Date.now());
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  get depth(): number {
    return this.undoStack.length;
  }

  getState(): CommandStackState {
    return {
      canUndo: this.canUndo,
      canRedo: this.canRedo,
      undoDepth: this.undoStack.length,
      redoDepth: this.redoStack.length,
      labels: this.undoStack.map((command) => command.label),
    };
  }

  /** Applique une commande et l'archive. */
  execute(command: Command): void {
    command.apply();
    this.record(command);
  }

  /** Archive une commande déjà appliquée (événement natif du moteur). */
  record(command: Command): void {
    const previous = this.undoStack.at(-1);

    if (previous && this.canCoalesce(previous, command)) {
      const merged = previous.mergeWith?.(command) ?? null;
      if (merged) {
        this.undoStack[this.undoStack.length - 1] = merged;
        this.redoStack.length = 0;
        this.notify();
        return;
      }
    }

    this.undoStack.push(command);
    if (this.undoStack.length > this.limit) {
      this.undoStack.shift();
    }
    // Toute nouvelle action invalide la branche "refaire" : comportement
    // attendu par l'utilisateur, et évite les états incohérents.
    this.redoStack.length = 0;
    this.notify();
  }

  undo(): Command | null {
    const command = this.undoStack.pop();
    if (!command) return null;
    command.revert();
    this.redoStack.push(command);
    this.notify();
    return command;
  }

  redo(): Command | null {
    const command = this.redoStack.pop();
    if (!command) return null;
    command.apply();
    this.undoStack.push(command);
    this.notify();
    return command;
  }

  /**
   * Regroupe plusieurs opérations atomiques (ex. alignement de 6 objets) en
   * une seule entrée d'historique. Renvoie le nombre de commandes fusionnées.
   *
   * Implémentation : les commandes sont exécutées normalement, puis la pile
   * est compactée en une commande composite qui rejoue les `revert` dans
   * l'ordre inverse et les `apply` dans l'ordre direct.
   */
  executeAsGroup(label: string, commands: readonly Command[]): Command | null {
    if (commands.length === 0) return null;
    if (commands.length === 1) {
      this.execute(commands[0]!);
      return commands[0]!;
    }

    const group: Command = {
      id: `group_${commands.map((c) => c.id).join("_")}`,
      label,
      timestamp: this.now(),
      apply: () => {
        for (const command of commands) command.apply();
      },
      revert: () => {
        for (let i = commands.length - 1; i >= 0; i -= 1) commands[i]!.revert();
      },
    };

    this.execute(group);
    return group;
  }

  clear(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.notify();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private canCoalesce(previous: Command, next: Command): boolean {
    if (!previous.coalesceKey || !next.coalesceKey) return false;
    if (previous.coalesceKey !== next.coalesceKey) return false;
    return Math.abs(next.timestamp - previous.timestamp) <= this.coalesceWindowMs;
  }

  private notify(): void {
    // Une commande peut, dans son `apply`, déclencher un événement qui rappelle
    // `record` : on évite alors une récursion infinie de notifications.
    if (this.notifying) return;
    this.notifying = true;
    try {
      const state = this.getState();
      for (const listener of this.listeners) listener(state);
    } finally {
      this.notifying = false;
    }
  }
}
