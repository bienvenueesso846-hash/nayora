import { describe, expect, it, vi } from "vitest";
import { CommandStack } from "@/modules/editor/domain/command-stack";
import { createCommand, type Command } from "@/modules/editor/domain/commands";

interface Doc {
  text: string;
  x: number;
}

/** Commande de test : remplace intégralement une propriété. */
function setProp<K extends keyof Doc>(
  doc: Doc,
  key: K,
  value: Doc[K],
  options: { coalesceKey?: string; timestamp?: number; label?: string } = {},
): Command {
  const before = doc[key];
  return createCommand({
    id: `set_${key}_${String(value)}`,
    label: options.label ?? `Modifier ${String(key)}`,
    timestamp: options.timestamp,
    coalesceKey: options.coalesceKey,
    apply: () => {
      doc[key] = value;
    },
    revert: () => {
      doc[key] = before;
    },
  });
}

describe("exécution et annulation", () => {
  it("applique la commande immédiatement", () => {
    const doc: Doc = { text: "", x: 0 };
    const stack = new CommandStack();
    stack.execute(setProp(doc, "x", 10));
    expect(doc.x).toBe(10);
    expect(stack.canUndo).toBe(true);
    expect(stack.canRedo).toBe(false);
  });

  it("annule puis rétablit à l'identique", () => {
    const doc: Doc = { text: "", x: 0 };
    const stack = new CommandStack();
    stack.execute(setProp(doc, "x", 10));
    stack.execute(setProp(doc, "x", 25));

    stack.undo();
    expect(doc.x).toBe(10);
    stack.undo();
    expect(doc.x).toBe(0);
    stack.redo();
    stack.redo();
    expect(doc.x).toBe(25);
  });

  it("ne fait rien quand il n'y a plus rien à annuler", () => {
    const stack = new CommandStack();
    expect(stack.undo()).toBeNull();
    expect(stack.redo()).toBeNull();
    expect(stack.canUndo).toBe(false);
  });

  it("invalide la branche redo dès qu'une nouvelle action arrive", () => {
    const doc: Doc = { text: "", x: 0 };
    const stack = new CommandStack();
    stack.execute(setProp(doc, "x", 10));
    stack.undo();
    expect(stack.canRedo).toBe(true);

    stack.execute(setProp(doc, "x", 40));
    expect(stack.canRedo).toBe(false);
    expect(doc.x).toBe(40);
  });
});

describe("record() pour les mutations natives du moteur", () => {
  it("n'applique pas une commande déjà appliquée par Fabric", () => {
    const doc: Doc = { text: "", x: 0 };
    const stack = new CommandStack();
    let applications = 0;

    const command = createCommand({
      id: "move",
      label: "Déplacer",
      apply: () => {
        applications += 1;
        doc.x = 99;
      },
      revert: () => {
        doc.x = 0;
      },
    });

    // Fabric a déjà déplacé l'objet : on archive seulement.
    doc.x = 50;
    stack.record(command);

    expect(applications).toBe(0);
    expect(doc.x).toBe(50);
    stack.undo();
    expect(doc.x).toBe(0);
  });
});

/**
 * Commande de saisie : `before` est capturé à la création (comme le ferait un
 * éditeur de texte), `after` est la valeur courante. La fusion conserve le
 * `before` de la première frappe et le `after` de la dernière.
 */
function typing(doc: Doc, before: string, after: string, timestamp: number): Command {
  const make = (from: string, to: string, ts: number): Command => {
    const command: Command = createCommand({
      id: `typing_${ts}_${to}`,
      label: "Saisie",
      timestamp: ts,
      coalesceKey: "text",
      apply: () => {
        doc.text = to;
      },
      revert: () => {
        doc.text = from;
      },
      mergeWith: (next) => make(from, (next as Command & { after?: string }).after ?? to, next.timestamp),
    });
    (command as Command & { after?: string }).after = to;
    return command;
  };
  return make(before, after, timestamp);
}

describe("coalescence des frappes", () => {
  it("fusionne deux frappes rapprochées en une seule entrée", () => {
    const doc: Doc = { text: "", x: 0 };
    const stack = new CommandStack({ coalesceWindowMs: 600 });

    stack.execute(typing(doc, "", "N", 1_000));
    stack.execute(typing(doc, "N", "NA", 1_120));

    expect(doc.text).toBe("NA");
    expect(stack.depth).toBe(1);

    // Un seul undo ramène à l'état d'avant la session de frappe, pas à "N".
    stack.undo();
    expect(doc.text).toBe("");
  });

  it("ne fusionne pas au-delà de la fenêtre", () => {
    const doc: Doc = { text: "", x: 0 };
    const stack = new CommandStack({ coalesceWindowMs: 100 });

    stack.execute(typing(doc, "", "a", 1_000));
    stack.execute(typing(doc, "a", "ab", 5_000));

    expect(stack.depth).toBe(2);
    stack.undo();
    expect(doc.text).toBe("a");
  });

  it("ne fusionne pas deux clés différentes", () => {
    const doc: Doc = { text: "", x: 0 };
    const stack = new CommandStack({ coalesceWindowMs: 10_000 });
    stack.execute(typing(doc, "", "a", 1));
    stack.execute(setProp(doc, "x", 2, { coalesceKey: "position", timestamp: 2 }));
    expect(stack.depth).toBe(2);
  });
});

describe("bornes et groupes", () => {
  it("tronque l'historique à la profondeur maximale", () => {
    const doc: Doc = { text: "", x: 0 };
    const stack = new CommandStack({ limit: 3 });
    for (let i = 1; i <= 6; i += 1) {
      stack.execute(setProp(doc, "x", i, { timestamp: i * 10_000 }));
    }
    expect(stack.depth).toBe(3);
  });

  it("annule un groupe d'un seul coup, dans l'ordre inverse", () => {
    const doc: Doc = { text: "", x: 0 };
    const stack = new CommandStack();
    const a = setProp(doc, "x", 5);
    const b = setProp(doc, "text", "hello");

    stack.executeAsGroup("Aligner 2 objets", [a, b]);
    expect(doc).toEqual({ x: 5, text: "hello" });
    expect(stack.depth).toBe(1);

    stack.undo();
    expect(doc).toEqual({ x: 0, text: "" });
  });

  it("notifie ses abonnés à chaque changement d'état", () => {
    const stack = new CommandStack();
    const doc: Doc = { text: "", x: 0 };
    const listener = vi.fn();
    const unsubscribe = stack.subscribe(listener);

    expect(listener).toHaveBeenCalledTimes(1); // état initial
    stack.execute(setProp(doc, "x", 1));
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    stack.undo();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("vide l'historique sans toucher au document", () => {
    const doc: Doc = { text: "", x: 0 };
    const stack = new CommandStack();
    stack.execute(setProp(doc, "x", 7));
    stack.clear();
    expect(stack.canUndo).toBe(false);
    expect(stack.canRedo).toBe(false);
    expect(doc.x).toBe(7);
  });
});
